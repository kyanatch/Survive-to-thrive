-- =====================================================================
--  SURVIVE TO THRIVE: security self-test
--  Run AFTER schema.sql, in Supabase > SQL Editor. It creates two fake
--  users and a fake game, impersonates each kind of visitor, tries to
--  break the rules, and then ROLLS BACK so nothing is left behind.
--
--  If every check passes, the last line shows:  ALL CHECKS PASSED
--  If one fails, the script stops with an error that names the check.
-- =====================================================================
begin;

-- Fake users (the profile rows are created by the on_auth_user_created trigger)
insert into auth.users (id, email, raw_user_meta_data) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'alice-test@example.invalid', '{"name":"Alice"}'),
  ('aaaaaaaa-0000-0000-0000-000000000002', 'bob-test@example.invalid',   '{"name":"Bob"}');

-- ---- Alice (a sender) creates a game ---------------------------------
do $$
declare gid text; n int;
begin
  perform set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000001', true);
  perform set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
  set local role authenticated;

  gid := public.create_game(jsonb_build_object(
    'senderName','Alice','senderGender','female','receiverName','Carol','receiverGender','female',
    'letters', jsonb_build_array('L1 secret','L2 secret','L3 secret','L4 secret','L5 secret','L6 secret'),
    'endingScene','beach','endingMessage','','endingDescription','','senderLook',null,'receiverLook',null));
  if gid is null or length(gid) < 10 then raise exception 'CHECK FAILED: create_game did not return a link token'; end if;
  perform set_config('test.gid', gid, true);

  select count(*) into n from public.games;    if n <> 1 then raise exception 'CHECK FAILED: Alice should see exactly her 1 game, saw %', n; end if;
  select count(*) into n from public.letters;  if n <> 6 then raise exception 'CHECK FAILED: Alice should see her 6 letters, saw %', n; end if;
  select count(*) into n from public.progress; if n <> 1 then raise exception 'CHECK FAILED: Alice should see her progress row'; end if;

  -- direct writes must be refused (all writes go through the functions)
  begin
    insert into public.games (user_id, sender_name, sender_gender, receiver_name, receiver_gender)
      values ('aaaaaaaa-0000-0000-0000-000000000001','x','male','y','male');
    raise exception 'CHECK FAILED: direct INSERT into games was allowed';
  exception when insufficient_privilege then null; end;
  begin
    update public.letters set content = 'hacked';
    raise exception 'CHECK FAILED: direct UPDATE of letters was allowed';
  exception when insufficient_privilege then null; end;
  begin
    update public.profiles set role = 'admin' where id = 'aaaaaaaa-0000-0000-0000-000000000001';
    raise exception 'CHECK FAILED: a user could promote herself to admin';
  exception when insufficient_privilege then null; end;
  begin
    perform public.admin_stats();
    raise exception 'CHECK FAILED: a normal user could call admin_stats';
  exception when others then if sqlerrm <> 'Administrators only.' then raise; end if; end;
  reset role;
end $$;

-- ---- Bob (a different sender) must see nothing of Alice's -------------
do $$
declare gid text := current_setting('test.gid'); n int;
begin
  perform set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000002', true);
  perform set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000002","role":"authenticated"}', true);
  set local role authenticated;
  select count(*) into n from public.games;    if n <> 0 then raise exception 'CHECK FAILED: Bob can see another user''s games'; end if;
  select count(*) into n from public.letters;  if n <> 0 then raise exception 'CHECK FAILED: Bob can read another user''s letters'; end if;
  select count(*) into n from public.progress; if n <> 0 then raise exception 'CHECK FAILED: Bob can see another user''s progress'; end if;
  delete from public.games where id = gid; get diagnostics n = row_count;
  if n <> 0 then raise exception 'CHECK FAILED: Bob deleted Alice''s game'; end if;
  begin perform public.update_game(gid, '{}'::jsonb); raise exception 'CHECK FAILED: Bob edited Alice''s game';
  exception when others then if sqlerrm <> 'Game not found.' then raise; end if; end;
  begin perform public.reset_game(gid); raise exception 'CHECK FAILED: Bob reset Alice''s game';
  exception when others then if sqlerrm <> 'Game not found.' then raise; end if; end;
  reset role;
end $$;

-- ---- The friend (anonymous, no login) ---------------------------------
do $$
declare gid text := current_setting('test.gid'); n int; j jsonb; t0 bigint;
begin
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  set local role anon;

  begin perform 1 from public.games limit 1; raise exception 'CHECK FAILED: anonymous visitors can read the games table';
  exception when insufficient_privilege then null; end;
  begin perform 1 from public.letters limit 1; raise exception 'CHECK FAILED: anonymous visitors can read the letters table';
  exception when insufficient_privilege then null; end;
  begin perform public.create_game('{}'::jsonb); raise exception 'CHECK FAILED: anonymous visitors can create games';
  exception when insufficient_privilege then null; end;

  j := public.play_info(gid);
  if j is null or j ->> 'receiverName' <> 'Carol' then raise exception 'CHECK FAILED: play_info did not work with the right token'; end if;
  if j::text like '%secret%' then raise exception 'CHECK FAILED: play_info leaked letter text'; end if;
  if public.play_info('not-a-real-token-123456') is not null then raise exception 'CHECK FAILED: play_info answered for a wrong token'; end if;

  begin perform public.play_letter(gid, 1); raise exception 'CHECK FAILED: letter 1 readable before level 1 was won';
  exception when others then if sqlerrm not like 'This letter is still locked%' then raise; end if; end;
  begin perform public.play_start(gid, 2); raise exception 'CHECK FAILED: level 2 could be started first';
  exception when others then if sqlerrm <> 'Finish the earlier levels first.' then raise; end if; end;
  begin perform public.play_complete(gid, 3); raise exception 'CHECK FAILED: level 3 could be completed out of order';
  exception when others then if sqlerrm <> 'Complete the levels in order.' then raise; end if; end;

  perform public.play_start(gid, 1);
  begin perform public.play_complete(gid, 1); raise exception 'CHECK FAILED: level 1 completed instantly (anti-skip timer broken)';
  exception when others then if sqlerrm <> 'That level was not completed yet.' then raise; end if; end;
  reset role;

  -- pretend 30 seconds passed
  update public.progress set started = jsonb_build_object('1', ((extract(epoch from clock_timestamp()) * 1000)::bigint - 30000)) where game_id = gid;

  set local role anon;
  j := public.play_complete(gid, 1);
  if (j -> 'progress' -> 'completed') <> '[1]'::jsonb then raise exception 'CHECK FAILED: progress not saved after level 1: %', j; end if;
  j := public.play_letter(gid, 1);
  if j ->> 'content' <> 'L1 secret' then raise exception 'CHECK FAILED: letter 1 did not unlock after level 1'; end if;
  begin perform public.play_letter(gid, 2); raise exception 'CHECK FAILED: letter 2 readable after only level 1';
  exception when others then if sqlerrm not like 'This letter is still locked%' then raise; end if; end;
  j := public.play_info(gid);
  if (j -> 'progress' ->> 'current')::int <> 2 then raise exception 'CHECK FAILED: saved progress should point to level 2'; end if;
  reset role;
end $$;

-- ---- Admin: powers, and its limits ------------------------------------
do $$
declare gid text := current_setting('test.gid'); j jsonb; n int;
begin
  update public.profiles set role = 'admin' where id = 'aaaaaaaa-0000-0000-0000-000000000001';
  perform set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000001', true);
  perform set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
  set local role authenticated;
  j := public.admin_stats();
  if (j ->> 'games')::int < 1 then raise exception 'CHECK FAILED: admin_stats wrong'; end if;
  j := public.admin_games();
  if j::text like '%secret%' or j::text like '%' || gid || '%' then raise exception 'CHECK FAILED: admin_games leaks letters or link tokens'; end if;
  reset role;

  -- Bob gets a game of his own; the ADMIN (Alice) must still not be able to read his letters
  perform set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000002', true);
  perform set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000002","role":"authenticated"}', true);
  set local role authenticated;
  perform public.create_game(jsonb_build_object(
    'senderName','Bob','senderGender','male','receiverName','Dan','receiverGender','male',
    'letters', jsonb_build_array('B1','B2','B3','B4','B5','B6'), 'endingScene','beach'));
  reset role;

  perform set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000001', true);
  perform set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}', true);
  set local role authenticated;
  select count(*) into n from public.letters where content like 'B%';
  if n <> 0 then raise exception 'CHECK FAILED: an admin could read another user''s letters'; end if;

  -- admin disables Bob: Bob loses access to his own data
  perform public.admin_set_user_disabled('aaaaaaaa-0000-0000-0000-000000000002', true);
  reset role;
  perform set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000002', true);
  perform set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000002","role":"authenticated"}', true);
  set local role authenticated;
  select count(*) into n from public.games;
  if n <> 0 then raise exception 'CHECK FAILED: a disabled user can still see games'; end if;
  begin perform public.create_game('{}'::jsonb); raise exception 'CHECK FAILED: a disabled user can still create games';
  exception when others then if sqlerrm <> 'Please log in.' then raise; end if; end;
  reset role;
end $$;

rollback;
select 'ALL CHECKS PASSED' as result;
