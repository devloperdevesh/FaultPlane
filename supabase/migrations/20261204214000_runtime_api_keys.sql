create table if not exists public.runtime_api_keys (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 100),
  key_prefix text not null check (key_prefix ~ '^fp_live_[0-9a-f]{6}\.\.\.$'),
  key_hash text not null unique check (key_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);

create index if not exists runtime_api_keys_user_created_idx
  on public.runtime_api_keys (user_id, created_at desc);

alter table public.runtime_api_keys enable row level security;

create policy "runtime_api_keys_select_own"
  on public.runtime_api_keys for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "runtime_api_keys_insert_own"
  on public.runtime_api_keys for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "runtime_api_keys_update_own"
  on public.runtime_api_keys for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "runtime_api_keys_delete_own"
  on public.runtime_api_keys for delete to authenticated
  using ((select auth.uid()) = user_id);

revoke all on public.runtime_api_keys from anon, authenticated;
grant select, insert, update, delete on public.runtime_api_keys to authenticated;
