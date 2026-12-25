-- =====================================================================
--  SURVIVE TO THRIVE: Supabase database setup
--  Paste this whole file into  Supabase > SQL Editor > New query > Run.
--  It is safe to run more than once (it re-creates functions/policies).
--
--  SECURITY MODEL (short version)
--   * Every table has Row Level Security (RLS) switched on.
--   * Senders (logged-in users) can only SEE and DELETE their own rows.
--     They cannot write to tables directly: creating/editing a game goes
--     through functions that validate everything and check ownership.
--   * Receivers (friends with a link, NOT logged in) can touch nothing in
--     the tables. They can only call four small "play_*" functions, and
--     each one needs the game's secret link token. A letter is only
--     returned once that level has been completed on that game.
--   * Admins are people whose profiles.role = 'admin'. They get stats and
--     enable/disable switches, never the text of any letter.
--   * Nothing here needs, or ever uses, the service_role / secret key.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. TABLES
-- ---------------------------------------------------------------------

-- One profile per Supabase Auth user (name, role, disabled flag).
create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 60),
  email       text not null,
  role        text not null default 'user' check (role in ('user','admin')),
  disabled    boolean not null default false,
  created_at  timestamptz not null default now()
);

-- Unguessable link token (122 random bits, 22 URL-safe characters).
create or replace function public.new_token() returns text
language sql volatile security definer set search_path = ''
as $$
  select translate(rtrim(encode(decode(replace(gen_random_uuid()::text, '-', ''), 'hex'), 'base64'), '='), '+/', '-_')
$$;

-- One game per birthday surprise. games.id IS the secret link token.
create table if not exists public.games (
  id               text primary key default public.new_token() check (id ~ '^[A-Za-z0-9_-]{10,40}$'),
  user_id          uuid not null references public.profiles(id) on delete cascade,
  sender_name      text not null check (char_length(sender_name)   between 1 and 40),
  sender_gender    text not null check (sender_gender   in ('female','male','other','unspecified')),
  receiver_name    text not null check (char_length(receiver_name) between 1 and 40),
  receiver_gender  text not null check (receiver_gender in ('female','male','other','unspecified')),
  status           text not null default 'active' check (status in ('active','disabled')),
  ending_scene     text not null default 'beach' check (ending_scene in ('beach','island','countryside','mountain','custom')),
  ending_message   text not null default '' check (char_length(ending_message) <= 140),
  ending_text      text not null default '' check (char_length(ending_text) <= 300),
  ending_custom    jsonb check (ending_custom is null or (jsonb_typeof(ending_custom) = 'object' and char_length(ending_custom::text) <= 2000)),
  sender_look      jsonb check (sender_look   is null or (jsonb_typeof(sender_look)   = 'object' and char_length(sender_look::text)   <= 1000)),
  receiver_look    jsonb check (receiver_look is null or (jsonb_typeof(receiver_look) = 'object' and char_length(receiver_look::text) <= 1000)),
  created_at       timestamptz not null default now()
);
create index if not exists games_user_idx on public.games(user_id);

-- The six letters of each game.
create table if not exists public.letters (
  game_id      text     not null references public.games(id) on delete cascade,
  level        smallint not null check (level between 1 and 6),
  content      text     not null check (char_length(content) between 1 and 5500),
  unlocked_at  timestamptz,
  primary key (game_id, level)
);

-- Saved game progress (one row per game).
create table if not exists public.progress (
  game_id     text primary key references public.games(id) on delete cascade,
  completed   int[]  not null default '{}',
  done        boolean not null default false,
  started     jsonb   not null default '{}',     -- {"3": <ms timestamp when level 3 was started>}
  updated_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 2. HELPER FUNCTIONS (used by policies and by the functions below)
-- ---------------------------------------------------------------------
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin' and not p.disabled) $$;

create or replace function public.is_active_user() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.profiles p where p.id = auth.uid() and not p.disabled) $$;

create or replace function public._trim(t text) returns text
language sql immutable set search_path = ''
as $$ select regexp_replace(coalesce(t, ''), '^\s+|\s+$', '', 'g') $$;

create or replace function public._next_level(c int[]) returns int
language sql immutable set search_path = ''
as $$ select coalesce(min(i), 6)::int from generate_series(1, 6) i where not (i = any(coalesce(c, '{}'::int[]))) $$;

-- ---------------------------------------------------------------------
-- 3. NEW USER -> PROFILE (runs automatically when someone registers)
--    Role is ALWAYS 'user' here; nobody can promote themselves.
-- ---------------------------------------------------------------------
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare nm text;
begin
  nm := left(public._trim(new.raw_user_meta_data ->> 'name'), 60);
  if nm = '' then nm := left(split_part(coalesce(new.email, ''), '@', 1), 60); end if;
  if nm = '' then nm := 'Friend'; end if;
  insert into public.profiles (id, name, email) values (new.id, nm, lower(coalesce(new.email, '')));
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- 4. ROW LEVEL SECURITY
-- ---------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.games    enable row level security;
alter table public.letters  enable row level security;
alter table public.progress enable row level security;

-- Start from zero privileges, then grant only what is needed.
revoke all on public.profiles, public.games, public.letters, public.progress from anon, authenticated;
grant select on public.profiles, public.games, public.letters, public.progress to authenticated;
grant delete on public.games to authenticated;
-- (No INSERT/UPDATE grants at all: all writes go through the functions in section 5.)

drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles for select to authenticated
  using (id = (select auth.uid()));

drop policy if exists games_select_own on public.games;
create policy games_select_own on public.games for select to authenticated
  using (user_id = (select auth.uid()) and public.is_active_user());

drop policy if exists games_delete_own on public.games;
create policy games_delete_own on public.games for delete to authenticated
  using (user_id = (select auth.uid()) and public.is_active_user());

drop policy if exists letters_select_own on public.letters;
create policy letters_select_own on public.letters for select to authenticated
  using (public.is_active_user() and exists (select 1 from public.games g where g.id = letters.game_id and g.user_id = (select auth.uid())));

drop policy if exists progress_select_own on public.progress;
create policy progress_select_own on public.progress for select to authenticated
  using (public.is_active_user() and exists (select 1 from public.games g where g.id = progress.game_id and g.user_id = (select auth.uid())));

-- ---------------------------------------------------------------------
-- 5. SENDER FUNCTIONS (logged-in users only)
-- ---------------------------------------------------------------------

-- Validates a game payload (same rules and messages as the old Express server).
create or replace function public._check_game(p jsonb) returns void
language plpgsql immutable set search_path = ''
as $$
declare i int; s text; sc text; ed text; em text;
begin
  if p is null or jsonb_typeof(p) <> 'object' then raise exception 'Invalid request.'; end if;
  if jsonb_typeof(p -> 'senderName') is distinct from 'string' or char_length(public._trim(p ->> 'senderName')) not between 1 and 40 then
    raise exception 'Please enter the sender''s name (up to 40 characters).'; end if;
  if jsonb_typeof(p -> 'receiverName') is distinct from 'string' or char_length(public._trim(p ->> 'receiverName')) not between 1 and 40 then
    raise exception 'Please enter the receiver''s name (up to 40 characters).'; end if;
  if (p ->> 'senderGender') is null or (p ->> 'senderGender') not in ('female','male','other','unspecified')
     or (p ->> 'receiverGender') is null or (p ->> 'receiverGender') not in ('female','male','other','unspecified') then
    raise exception 'Please choose both genders.'; end if;
  if jsonb_typeof(p -> 'letters') is distinct from 'array' or jsonb_array_length(p -> 'letters') <> 6 then
    raise exception 'Exactly six letters are required.'; end if;
  for i in 0..5 loop
    if jsonb_typeof(p -> 'letters' -> i) is distinct from 'string' or char_length(public._trim(p -> 'letters' ->> i)) not between 1 and 5500 then
      raise exception 'Letter % must be between 1 and 5500 characters.', i + 1; end if;
  end loop;
  sc := coalesce(p ->> 'endingScene', 'beach');
  em := public._trim(case when jsonb_typeof(p -> 'endingMessage') = 'string' then p ->> 'endingMessage' else '' end);
  ed := public._trim(case when jsonb_typeof(p -> 'endingDescription') = 'string' then p ->> 'endingDescription' else '' end);
  if char_length(em) > 140 then raise exception 'The closing message can be up to 140 characters.'; end if;
  if sc = 'custom' and char_length(ed) not between 3 and 300 then raise exception 'Please describe your ending in 3 to 300 characters.'; end if;
  foreach s in array array['senderLook','receiverLook','endingParams'] loop
    if p -> s is not null and jsonb_typeof(p -> s) not in ('object','null') then raise exception 'Invalid request.'; end if;
    if char_length(coalesce((p -> s)::text, '')) > 2000 then raise exception 'Invalid request.'; end if;
  end loop;
end $$;

create or replace function public.create_game(payload jsonb) returns text
language plpgsql security definer set search_path = ''
as $$
declare uid uuid := auth.uid(); gid text; sc text; i int;
begin
  if uid is null or not public.is_active_user() then raise exception 'Please log in.'; end if;
  perform public._check_game(payload);
  perform pg_advisory_xact_lock(hashtext(uid::text));
  if (select count(*) from public.games where user_id = uid) >= 25 then
    raise exception 'You have reached the limit of 25 games.'; end if;
  sc := case when (payload ->> 'endingScene') in ('beach','island','countryside','mountain','custom') then payload ->> 'endingScene' else 'beach' end;
  insert into public.games (user_id, sender_name, sender_gender, receiver_name, receiver_gender, ending_scene, ending_message, ending_text, ending_custom, sender_look, receiver_look)
  values (uid, public._trim(payload ->> 'senderName'), payload ->> 'senderGender', public._trim(payload ->> 'receiverName'), payload ->> 'receiverGender',
          sc, public._trim(coalesce(payload ->> 'endingMessage', '')),
          case when sc = 'custom' then public._trim(payload ->> 'endingDescription') else '' end,
          case when sc = 'custom' and jsonb_typeof(payload -> 'endingParams') = 'object' then payload -> 'endingParams' else null end,
          case when jsonb_typeof(payload -> 'senderLook')   = 'object' then payload -> 'senderLook'   else null end,
          case when jsonb_typeof(payload -> 'receiverLook') = 'object' then payload -> 'receiverLook' else null end)
  returning id into gid;
  for i in 0..5 loop
    insert into public.letters (game_id, level, content) values (gid, i + 1, public._trim(payload -> 'letters' ->> i));
  end loop;
  insert into public.progress (game_id) values (gid);
  return gid;
end $$;

create or replace function public.update_game(p_id text, payload jsonb) returns text
language plpgsql security definer set search_path = ''
as $$
declare uid uuid := auth.uid(); sc text; i int;
begin
  if uid is null or not public.is_active_user() then raise exception 'Please log in.'; end if;
  if p_id is null or not exists (select 1 from public.games where id = p_id and user_id = uid) then raise exception 'Game not found.'; end if;
  perform public._check_game(payload);
  sc := case when (payload ->> 'endingScene') in ('beach','island','countryside','mountain','custom') then payload ->> 'endingScene' else 'beach' end;
  update public.games set
    sender_name = public._trim(payload ->> 'senderName'), sender_gender = payload ->> 'senderGender',
    receiver_name = public._trim(payload ->> 'receiverName'), receiver_gender = payload ->> 'receiverGender',
    ending_scene = sc, ending_message = public._trim(coalesce(payload ->> 'endingMessage', '')),
    ending_text = case when sc = 'custom' then public._trim(payload ->> 'endingDescription') else '' end,
    ending_custom = case when sc = 'custom' and jsonb_typeof(payload -> 'endingParams') = 'object' then payload -> 'endingParams' else null end,
    sender_look   = case when jsonb_typeof(payload -> 'senderLook')   = 'object' then payload -> 'senderLook'   else null end,
    receiver_look = case when jsonb_typeof(payload -> 'receiverLook') = 'object' then payload -> 'receiverLook' else null end
  where id = p_id and user_id = uid;
  for i in 0..5 loop
    update public.letters set content = public._trim(payload -> 'letters' ->> i) where game_id = p_id and level = i + 1;
  end loop;
  return p_id;
end $$;

create or replace function public.reset_game(p_id text) returns void
language plpgsql security definer set search_path = ''
as $$
declare uid uuid := auth.uid();
begin
  if uid is null or not public.is_active_user() then raise exception 'Please log in.'; end if;
  if p_id is null or not exists (select 1 from public.games where id = p_id and user_id = uid) then raise exception 'Game not found.'; end if;
  update public.progress set completed = '{}', done = false, started = '{}', updated_at = now() where game_id = p_id;
  update public.letters set unlocked_at = null where game_id = p_id;
end $$;

-- ---------------------------------------------------------------------
-- 6. RECEIVER FUNCTIONS (no account; the secret link token is the key)
--    These are the ONLY way anonymous visitors can reach any data.
-- ---------------------------------------------------------------------
create or replace function public.play_info(p_id text) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare g public.games%rowtype; pr public.progress%rowtype;
begin
  if p_id is null or p_id !~ '^[A-Za-z0-9_-]{10,40}$' then return null; end if;
  select * into g from public.games where id = p_id and status = 'active';
  if not found then return null; end if;
  select * into pr from public.progress where game_id = g.id;
  return jsonb_build_object(
    'senderName', g.sender_name, 'senderGender', g.sender_gender,
    'receiverName', g.receiver_name, 'receiverGender', g.receiver_gender,
    'endingScene', g.ending_scene, 'endingMessage', g.ending_message,
    'endingParams', g.ending_custom, 'senderLook', g.sender_look, 'receiverLook', g.receiver_look,
    'progress', jsonb_build_object('completed', to_jsonb(coalesce(pr.completed, '{}'::int[])),
                                   'current', case when pr.done then 6 else public._next_level(pr.completed) end,
                                   'done', coalesce(pr.done, false)));
end $$;

create or replace function public.play_letter(p_id text, p_n int) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare g public.games%rowtype; pr public.progress%rowtype; txt text;
begin
  if p_n is null or p_n not between 1 and 6 then raise exception 'Invalid letter.'; end if;
  if p_id is null or p_id !~ '^[A-Za-z0-9_-]{10,40}$' then raise exception 'This birthday adventure is not available.'; end if;
  select * into g from public.games where id = p_id and status = 'active';
  if not found then raise exception 'This birthday adventure is not available.'; end if;
  select * into pr from public.progress where game_id = g.id;
  if not (p_n = any(coalesce(pr.completed, '{}'::int[]))) then raise exception 'This letter is still locked. Complete the level first.'; end if;
  select content into txt from public.letters where game_id = g.id and level = p_n;
  return jsonb_build_object('level', p_n, 'content', txt, 'signature', g.sender_name);
end $$;

create or replace function public.play_start(p_id text, p_n int) returns void
language plpgsql security definer set search_path = ''
as $$
declare g public.games%rowtype; pr public.progress%rowtype;
begin
  if p_n is null or p_n not between 1 and 6 then raise exception 'Invalid level.'; end if;
  if p_id is null or p_id !~ '^[A-Za-z0-9_-]{10,40}$' then raise exception 'This birthday adventure is not available.'; end if;
  select * into g from public.games where id = p_id and status = 'active';
  if not found then raise exception 'This birthday adventure is not available.'; end if;
  select * into pr from public.progress where game_id = g.id for update;
  if p_n > public._next_level(pr.completed) then raise exception 'Finish the earlier levels first.'; end if;
  update public.progress
     set started = jsonb_set(coalesce(started, '{}'::jsonb), array[p_n::text], to_jsonb((extract(epoch from clock_timestamp()) * 1000)::bigint)),
         updated_at = now()
   where game_id = g.id;
end $$;

-- A level must take at least 25 seconds (the same anti-skip rule as before).
create or replace function public.play_complete(p_id text, p_n int) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare g public.games%rowtype; pr public.progress%rowtype; t0 bigint; newc int[]; nowms bigint := (extract(epoch from clock_timestamp()) * 1000)::bigint;
begin
  if p_n is null or p_n not between 1 and 6 then raise exception 'Invalid level.'; end if;
  if p_id is null or p_id !~ '^[A-Za-z0-9_-]{10,40}$' then raise exception 'This birthday adventure is not available.'; end if;
  select * into g from public.games where id = p_id and status = 'active';
  if not found then raise exception 'This birthday adventure is not available.'; end if;
  select * into pr from public.progress where game_id = g.id for update;
  if not (p_n = any(coalesce(pr.completed, '{}'::int[]))) then
    if p_n <> public._next_level(pr.completed) then raise exception 'Complete the levels in order.'; end if;
    t0 := nullif(pr.started ->> p_n::text, '')::bigint;
    if t0 is null or nowms - t0 < 25000 then raise exception 'That level was not completed yet.'; end if;
    select array_agg(x order by x) into newc from unnest(coalesce(pr.completed, '{}'::int[]) || p_n) x;
    update public.progress set completed = newc, done = (cardinality(newc) = 6), updated_at = now() where game_id = g.id;
    update public.letters set unlocked_at = now() where game_id = g.id and level = p_n;
    pr.completed := newc; pr.done := (cardinality(newc) = 6);
  end if;
  return jsonb_build_object('ok', true, 'progress', jsonb_build_object(
    'completed', to_jsonb(coalesce(pr.completed, '{}'::int[])),
    'current', case when pr.done then 6 else public._next_level(pr.completed) end,
    'done', pr.done));
end $$;

-- ---------------------------------------------------------------------
-- 7. ADMIN FUNCTIONS (profiles.role = 'admin' only; never return letters
--    or link tokens. Games are identified by md5(token) here.)
-- ---------------------------------------------------------------------
create or replace function public.admin_stats() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'Administrators only.'; end if;
  return jsonb_build_object(
    'users',         (select count(*) from public.profiles),
    'games',         (select count(*) from public.games),
    'activeGames',   (select count(*) from public.games where status = 'active'),
    'disabledGames', (select count(*) from public.games where status <> 'active'),
    'finished',      (select count(*) from public.progress where done),
    'started',       (select count(*) from public.progress where cardinality(completed) > 0 and not done),
    'notStarted',    (select count(*) from public.progress where cardinality(completed) = 0),
    'perLevel',      (select jsonb_agg((select count(*) from public.progress where l = any(completed)) order by l) from generate_series(1, 6) l));
end $$;

create or replace function public.admin_users() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'Administrators only.'; end if;
  return coalesce((select jsonb_agg(to_jsonb(u) order by u.created_at desc) from (
    select p.id, p.name, p.email, p.role, p.disabled, p.created_at, (select count(*) from public.games g where g.user_id = p.id) as games
    from public.profiles p order by p.created_at desc limit 500) u), '[]'::jsonb);
end $$;

create or replace function public.admin_games() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'Administrators only.'; end if;
  return coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc) from (
    select md5(g.id) as ref, g.sender_name, g.receiver_name, g.status, g.created_at, p.email as owner,
           cardinality(pr.completed) as "levelsDone", pr.done
    from public.games g join public.profiles p on p.id = g.user_id join public.progress pr on pr.game_id = g.id
    order by g.created_at desc limit 500) x), '[]'::jsonb);
end $$;

create or replace function public.admin_set_user_disabled(p_uid uuid, p_disabled boolean) returns void
language plpgsql security definer set search_path = ''
as $$
declare r text;
begin
  if not public.is_admin() then raise exception 'Administrators only.'; end if;
  select role into r from public.profiles where id = p_uid;
  if not found then raise exception 'User not found.'; end if;
  if r = 'admin' then raise exception 'Administrators cannot be disabled here.'; end if;
  update public.profiles set disabled = coalesce(p_disabled, false) where id = p_uid;
end $$;

create or replace function public.admin_set_game_status(p_ref text, p_disabled boolean) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'Administrators only.'; end if;
  update public.games set status = case when p_disabled then 'disabled' else 'active' end where md5(id) = p_ref;
  if not found then raise exception 'Game not found.'; end if;
end $$;

-- ---------------------------------------------------------------------
-- 8. WHO MAY CALL WHAT
--    Supabase grants new functions to everyone by default, so lock all of
--    them first, then open exactly what is needed.
-- ---------------------------------------------------------------------
revoke all on function
  public.new_token(), public.is_admin(), public.is_active_user(), public._trim(text), public._next_level(int[]),
  public.handle_new_user(), public._check_game(jsonb),
  public.create_game(jsonb), public.update_game(text, jsonb), public.reset_game(text),
  public.play_info(text), public.play_letter(text, int), public.play_start(text, int), public.play_complete(text, int),
  public.admin_stats(), public.admin_users(), public.admin_games(),
  public.admin_set_user_disabled(uuid, boolean), public.admin_set_game_status(text, boolean)
from public, anon, authenticated;

-- used inside RLS policies, so logged-in users must be able to run them
grant execute on function public.is_admin(), public.is_active_user() to authenticated;

-- sender
grant execute on function public.create_game(jsonb), public.update_game(text, jsonb), public.reset_game(text) to authenticated;

-- receiver (anonymous visitors AND logged-in users)
grant execute on function public.play_info(text), public.play_letter(text, int), public.play_start(text, int), public.play_complete(text, int) to anon, authenticated;

-- admin (each function also re-checks is_admin() itself)
grant execute on function public.admin_stats(), public.admin_users(), public.admin_games(),
  public.admin_set_user_disabled(uuid, boolean), public.admin_set_game_status(text, boolean) to authenticated;

-- ---------------------------------------------------------------------
-- DONE. Next: register on your site, then make yourself admin with:
--   update public.profiles set role = 'admin' where email = 'you@example.com';
-- ---------------------------------------------------------------------

