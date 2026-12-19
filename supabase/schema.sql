-- Run in the Supabase SQL Editor as the project owner.
begin;

create schema if not exists board_private;
revoke all on schema board_private from public, anon, authenticated;

create table if not exists board_private.moderators (
  user_id uuid primary key references auth.users(id) on delete cascade
);

create table if not exists board_private.stories (
  post_no bigint generated always as identity unique,
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (length(title) between 1 and 36),
  body text not null check (length(body) between 1 and 500),
  category text not null check (category in ('amount','saving','spending','holiday','friend','other')),
  avatar integer not null default floor(random() * 8)::integer check (avatar between 0 and 7),
  status text not null default 'pending' check (status in ('pending','published','hidden')),
  revision integer not null default 1,
  created_at timestamptz not null default now(),
  edited_at timestamptz not null default now()
);
create index if not exists stories_author on board_private.stories(author_id, created_at desc);
create index if not exists stories_status on board_private.stories(status,post_no desc);

create table if not exists board_private.hearts (
  post_id uuid not null references board_private.stories(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  primary key (post_id, user_id)
);

create table if not exists board_private.reports (
  post_id uuid not null references board_private.stories(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  resolved boolean not null default false,
  primary key (post_id, user_id)
);

-- Only the narrowly scoped functions below may read or mutate the tables from the app.
alter table board_private.stories enable row level security;
alter table board_private.hearts enable row level security;
alter table board_private.reports enable row level security;
alter table board_private.moderators enable row level security;
revoke all on all tables in schema board_private from public, anon, authenticated;

create or replace function board_private.actor()
returns uuid language plpgsql stable security invoker set search_path = ''
as $$
declare
  who uuid := auth.uid();
  claims jsonb := auth.jwt();
begin
  if who is null or (claims->'app_metadata'->>'provider') is distinct from 'kakao'
     or not coalesce((claims->'amr') @> '[{"method":"oauth"}]'::jsonb, false)
     or not exists (select 1 from auth.identities i where i.user_id = who and i.provider = 'kakao') then
    raise exception 'kakao_required';
  end if;
  return who;
end;
$$;

create or replace function public.is_board_moderator()
returns boolean language plpgsql stable security definer set search_path = ''
as $$
declare
  who uuid := board_private.actor();
begin
  return exists (select 1 from board_private.moderators m where m.user_id = who);
end;
$$;

-- Do not include author_id, profiles, or other users' reactions in the response.
-- The previous return type did not include the edit revision. No table is replaced.
drop function if exists public.board_feed(bigint);
create or replace function public.board_feed(before_no bigint default null)
returns table (
  post_no bigint, id uuid, title text, body text, category text, avatar integer, status text,
  created_at timestamptz, edited_at timestamptz, revision integer, mine boolean, hearts bigint, liked boolean
)
language plpgsql stable security definer set search_path = ''
as $$
declare
  who uuid := board_private.actor();
begin
  return query
    select s.post_no, s.id, s.title, s.body, s.category, s.avatar, s.status, s.created_at, s.edited_at, s.revision,
      (s.author_id = who),
      (select count(*) from board_private.hearts h where h.post_id = s.id),
      exists (select 1 from board_private.hearts h where h.post_id = s.id and h.user_id = who)
    from board_private.stories s
    where (s.status = 'published' or s.author_id = who)
      and (before_no is null or s.post_no < before_no)
      and not exists (select 1 from board_private.reports r where r.post_id = s.id and r.user_id = who)
    order by s.post_no desc limit 200;
end;
$$;

drop function if exists public.save_story(uuid,text,text,text);
create or replace function public.save_story(story_id uuid, new_title text, new_body text, new_category text, seen_revision integer default null)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  who uuid := board_private.actor();
  content text := normalize(new_title || ' ' || new_body, NFKC);
  saved_id uuid;
begin
  if new_title is null or new_body is null or new_category is null
    or new_title !~ '[^[:space:]]' or new_body !~ '[^[:space:]]'
    or length(new_title) > 36 or length(new_body) > 500
    or new_category not in ('amount','saving','spending','holiday','friend','other')
    or content ~* '(?:[0-9][[:space:].()-]*){9}|@|https?:|www\.|[a-z0-9-]+\.(kr|net|com|org|me)\M|카톡[[:space:]]*(아이디|id)|[가-힣]{2,}초등학교|[0-9]+[[:space:]]*학년[[:space:]]*[0-9]+[[:space:]]*반|(내|제)[[:space:]]*이름은'
  then raise exception 'invalid_story'; end if;

  if story_id is null then
    perform pg_advisory_xact_lock(hashtext(who::text));
    if exists (select 1 from board_private.stories s where s.author_id = who and s.created_at > now() - interval '10 seconds')
    then raise exception 'wait_a_bit'; end if;
    insert into board_private.stories (author_id, title, body, category)
      values (who, btrim(new_title), btrim(new_body), new_category)
      returning id into saved_id;
  else
    -- Edits must be re-approved. Never carry reactions or reports to a new version.
    update board_private.stories s
      set title = btrim(new_title), body = btrim(new_body), category = new_category,
          status = 'pending', revision = revision + 1, edited_at = now()
      where s.id = story_id and s.author_id = who and s.revision = seen_revision returning id into saved_id;
    if not found then
      if exists (select 1 from board_private.stories s where s.id = story_id and s.author_id = who)
      then raise exception 'stale_story'; end if;
      raise exception 'missing_story';
    end if;
    delete from board_private.hearts h where h.post_id = saved_id;
    delete from board_private.reports r where r.post_id = saved_id;
  end if;
  return saved_id;
end;
$$;

create or replace function public.remove_story(story_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  who uuid := board_private.actor();
begin
  delete from board_private.stories s where s.id = story_id and s.author_id = who;
  if not found then raise exception 'missing_story'; end if;
end;
$$;

create or replace function public.heart_story(story_id uuid, wanted boolean)
returns bigint language plpgsql security definer set search_path = ''
as $$
declare
  who uuid := board_private.actor();
begin
  perform 1 from board_private.stories s where s.id = story_id and s.status = 'published' for update;
  if not found then raise exception 'missing_story'; end if;
  if wanted then
    insert into board_private.hearts values (story_id, who) on conflict do nothing;
  else
    delete from board_private.hearts h where h.post_id = story_id and h.user_id = who;
  end if;
  return (select count(*) from board_private.hearts h where h.post_id = story_id);
end;
$$;

create or replace function public.report_story(story_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  who uuid := board_private.actor();
begin
  perform 1 from board_private.stories s
    where s.id = story_id and s.status = 'published' and s.author_id <> who for update;
  if not found then raise exception 'missing_story'; end if;
  insert into board_private.reports(post_id, user_id) values (story_id, who) on conflict do nothing;
end;
$$;

create or replace function public.review_queue()
returns table (id uuid, title text, body text, category text, revision integer, reports bigint)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_board_moderator() then raise exception 'not_moderator'; end if;
  return query
    select s.id, s.title, s.body, s.category, s.revision, count(r.user_id)
    from board_private.stories s
    left join board_private.reports r on r.post_id = s.id and not r.resolved
    where s.status = 'pending' or (s.status = 'published' and r.user_id is not null)
    group by s.id
    order by count(r.user_id) desc, s.edited_at
    limit 50;
end;
$$;

create or replace function public.review_story(story_id uuid, seen_revision integer, publish boolean)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_board_moderator() then raise exception 'not_moderator'; end if;
  update board_private.stories s
    set status = case when publish then 'published' else 'hidden' end, revision = revision + 1
    where s.id = story_id and s.revision = seen_revision and s.status in ('pending','published');
  if not found then raise exception 'missing_story'; end if;
  update board_private.reports r set resolved = true where r.post_id = story_id;
end;
$$;

-- Notify signed-in readers only that they should re-check their own feed.
-- Neither unpublished text, user identifiers nor even story IDs enter this channel.
create or replace function board_private.notify_board()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  perform realtime.send('{}'::jsonb, 'changed', 'allowance-board', true);
  return null;
end;
$$;
revoke execute on function board_private.notify_board() from public, anon, authenticated;
drop trigger if exists board_changed on board_private.stories;
create trigger board_changed after insert or update or delete on board_private.stories
  for each row execute function board_private.notify_board();

drop policy if exists allowance_board_notifications on realtime.messages;
create policy allowance_board_notifications on realtime.messages
for select to authenticated
using (
  (select realtime.topic()) = 'allowance-board'
  and extension = 'broadcast'
  and (select auth.jwt() -> 'app_metadata' ->> 'provider') = 'kakao'
  and (select auth.jwt() -> 'amr') @> '[{"method":"oauth"}]'::jsonb
);

revoke execute on function board_private.actor() from public, anon, authenticated;
revoke execute on function
  public.board_feed(bigint), public.save_story(uuid,text,text,text,integer), public.remove_story(uuid),
  public.heart_story(uuid,boolean), public.report_story(uuid), public.is_board_moderator(),
  public.review_queue(), public.review_story(uuid,integer,boolean)
  from public, anon, authenticated;
grant execute on function
  public.board_feed(bigint), public.save_story(uuid,text,text,text,integer), public.remove_story(uuid),
  public.heart_story(uuid,boolean), public.report_story(uuid), public.is_board_moderator(),
  public.review_queue(), public.review_story(uuid,integer,boolean)
  to authenticated;

notify pgrst, 'reload schema';
commit;
