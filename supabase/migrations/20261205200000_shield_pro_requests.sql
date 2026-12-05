create table if not exists public.shield_pro_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  node_count integer not null check (node_count between 1 and 50),
  quoted_monthly_usd integer not null check (quoted_monthly_usd = 299 + (29 * node_count)),
  status text not null default 'pending' check (status in ('pending', 'reviewed', 'approved', 'declined')),
  created_at timestamptz not null default now()
);

create index if not exists shield_pro_requests_user_created_idx
  on public.shield_pro_requests (user_id, created_at desc);

alter table public.shield_pro_requests enable row level security;

create policy "shield_pro_requests_select_own"
  on public.shield_pro_requests for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "shield_pro_requests_insert_own"
  on public.shield_pro_requests for insert to authenticated
  with check ((select auth.uid()) = user_id);

revoke all on public.shield_pro_requests from anon, authenticated;
grant select, insert on public.shield_pro_requests to authenticated;
