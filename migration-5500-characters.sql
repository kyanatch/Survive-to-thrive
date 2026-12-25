-- Run this once in Supabase Dashboard > SQL Editor.
-- Raises the stored-letter limit from 3,000 to 5,500 characters.
alter table public.letters
  drop constraint if exists letters_content_check;

alter table public.letters
  add constraint letters_content_check
  check (char_length(content) between 1 and 5500);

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
