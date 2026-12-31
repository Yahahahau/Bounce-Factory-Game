-- Bounce Factory: cloud saves. Run once in the Supabase SQL editor. Safe to run again.
create table if not exists public.saves (
  user_id    uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  data       jsonb not null check (jsonb_typeof(data) = 'object' and length(data::text) < 20000),
  rev        bigint not null default 1,
  updated_at timestamptz not null default now()
);

-- A player can only ever see and change their own row.
alter table public.saves enable row level security;
revoke all on public.saves from anon, authenticated;
grant select, insert, update on public.saves to authenticated;
drop policy if exists "read own save" on public.saves;
drop policy if exists "create own save" on public.saves;
drop policy if exists "update own save" on public.saves;
create policy "read own save"   on public.saves for select to authenticated using ((select auth.uid()) = user_id);
create policy "create own save" on public.saves for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "update own save" on public.saves for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Store a save only if it builds on the newest one (p_rev), so a second device can never silently overwrite progress.
create or replace function public.push_save(p_data jsonb, p_rev bigint)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare r bigint;
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if p_rev = 0 then
    insert into public.saves (user_id, data) values (auth.uid(), p_data) on conflict (user_id) do nothing returning rev into r;
  else
    update public.saves set data = p_data, rev = rev + 1, updated_at = now() where user_id = auth.uid() and rev = p_rev returning rev into r;
  end if;
  return jsonb_build_object('ok', r is not null, 'rev', r);
end $$;

-- Lets players delete their own account; the save goes with it.
create or replace function public.delete_account()
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  delete from auth.users where id = auth.uid();
end $$;

revoke all on function public.push_save(jsonb, bigint) from public, anon;
revoke all on function public.delete_account() from public, anon;
grant execute on function public.push_save(jsonb, bigint) to authenticated;
grant execute on function public.delete_account() to authenticated;
