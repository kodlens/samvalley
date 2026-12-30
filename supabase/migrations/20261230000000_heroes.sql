-- SamValley: one saved hero for each player.
-- Run this once in Supabase: SQL Editor > New query > paste > Run.

create table public.heroes (
  user_id    uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  save       jsonb not null check (jsonb_typeof(save) = 'object' and octet_length(save::text) < 65536),
  -- Goes up by one with every save, so an old session cannot overwrite a newer one.
  revision   bigint not null default 1,
  -- Which browser saved last. It is a random code, not personal information.
  writer     text not null check (char_length(writer) between 1 and 100),
  updated_at timestamptz not null default now()
);

-- The database sets these itself, whatever the game sends.
create function public.stamp_hero() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then new.revision := old.revision + 1; else new.revision := 1; end if;
  new.updated_at := now();
  return new;
end $$;
create trigger stamp_hero before insert or update on public.heroes for each row execute function public.stamp_hero();

-- Only players who are logged in may use the table, and only their own row.
alter table public.heroes enable row level security;
revoke all on public.heroes from anon, authenticated;
grant select, insert, update, delete on public.heroes to authenticated;

create policy "Players read their own hero"   on public.heroes for select to authenticated using ((select auth.uid()) = user_id);
create policy "Players create their own hero" on public.heroes for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Players update their own hero" on public.heroes for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Players erase their own hero"  on public.heroes for delete to authenticated using ((select auth.uid()) = user_id);
