create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

create table if not exists public.resource_records (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('cluster', 'workload', 'event', 'report')),
  name text not null check (char_length(name) between 1 and 160),
  description text not null default '' check (char_length(description) <= 4000),
  created_at timestamptz not null default now(),
  unique (id, owner_id)
);

create index if not exists resource_records_owner_kind_created_idx
  on public.resource_records (owner_id, kind, created_at desc);

alter table public.resource_records enable row level security;

create policy "resource_records_select_own"
  on public.resource_records for select to authenticated
  using ((select auth.uid()) = owner_id);

create policy "resource_records_insert_own"
  on public.resource_records for insert to authenticated
  with check ((select auth.uid()) = owner_id);

create policy "resource_records_update_own"
  on public.resource_records for update to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

create policy "resource_records_delete_own"
  on public.resource_records for delete to authenticated
  using ((select auth.uid()) = owner_id);

create table if not exists public.report_shares (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  report_id uuid not null,
  owner_id uuid not null references auth.users (id) on delete cascade,
  expires_at timestamptz not null,
  password_hash text,
  failed_password_attempts integer not null default 0 check (failed_password_attempts between 0 and 8),
  password_window_started_at timestamptz,
  locked_until timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (report_id, owner_id)
    references public.resource_records (id, owner_id) on delete cascade,
  check (expires_at > created_at),
  check (password_hash is null or char_length(password_hash) = 60)
);

create index if not exists report_shares_owner_report_idx
  on public.report_shares (owner_id, report_id);

alter table public.report_shares enable row level security;

create policy "report_shares_select_own"
  on public.report_shares for select to authenticated
  using ((select auth.uid()) = owner_id);

revoke all on public.resource_records, public.report_shares from anon, authenticated;
grant select, insert, update, delete on public.resource_records to authenticated;
grant select on public.report_shares to authenticated;

create or replace function public.create_report_share(
  p_report_id uuid,
  p_token_hash text,
  p_expires_at timestamptz,
  p_password text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  created_share_id uuid;
begin
  if auth.uid() is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;
  if p_token_hash is null or p_token_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'invalid share token' using errcode = '22023';
  end if;
  if p_expires_at <= now() or p_expires_at > now() + interval '30 days' then
    raise exception 'share expiry must be within 30 days' using errcode = '22023';
  end if;
  if p_password is not null and char_length(p_password) not between 8 and 128 then
    raise exception 'share password must be 8 to 128 characters' using errcode = '22023';
  end if;
  if not exists (
    select 1
      from public.resource_records r
     where r.id = p_report_id
       and r.kind = 'report'
       and r.owner_id = auth.uid()
  ) then
    raise exception 'report not found' using errcode = 'P0002';
  end if;

  insert into public.report_shares (
    token_hash,
    report_id,
    owner_id,
    expires_at,
    password_hash
  ) values (
    p_token_hash,
    p_report_id,
    auth.uid(),
    p_expires_at,
    case
      when p_password is null then null
      else extensions.crypt(p_password, extensions.gen_salt('bf', 12))
    end
  )
  returning id into created_share_id;
  return created_share_id;
end;
$$;

create or replace function public.revoke_report_share(p_share_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  revoked_count integer;
begin
  if auth.uid() is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;
  update public.report_shares
     set revoked_at = now()
   where id = p_share_id
     and owner_id = auth.uid()
     and revoked_at is null;
  get diagnostics revoked_count = row_count;
  if revoked_count = 0 then
    raise exception 'share not found' using errcode = 'P0002';
  end if;
end;
$$;

create or replace function public.access_report_share(
  p_token_hash text,
  p_password text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  share_row public.report_shares%rowtype;
  report_row public.resource_records%rowtype;
begin
  if p_token_hash is null or p_token_hash !~ '^[0-9a-f]{64}$' then
    return jsonb_build_object('status', 'not_found');
  end if;

  select * into share_row
    from public.report_shares
   where token_hash = p_token_hash
   for update;
  if not found then
    return jsonb_build_object('status', 'not_found');
  end if;
  if share_row.revoked_at is not null then
    return jsonb_build_object('status', 'revoked');
  end if;
  if share_row.expires_at <= now() then
    return jsonb_build_object('status', 'expired');
  end if;
  if share_row.locked_until > now() then
    return jsonb_build_object('status', 'too_many_attempts');
  end if;
  if share_row.password_hash is not null then
    if p_password is null then
      return jsonb_build_object('status', 'password_required');
    end if;
    if extensions.crypt(p_password, share_row.password_hash) <> share_row.password_hash then
      update public.report_shares
         set failed_password_attempts = case
               when password_window_started_at is null
                 or password_window_started_at <= now() - interval '15 minutes' then 1
               else least(failed_password_attempts + 1, 8)
             end,
             password_window_started_at = case
               when password_window_started_at is null
                 or password_window_started_at <= now() - interval '15 minutes' then now()
               else password_window_started_at
             end,
             locked_until = case
               when password_window_started_at is not null
                 and password_window_started_at > now() - interval '15 minutes'
                 and failed_password_attempts >= 7 then now() + interval '15 minutes'
               else null
             end
       where id = share_row.id;
      return jsonb_build_object('status', 'invalid_password');
    end if;
    update public.report_shares
       set failed_password_attempts = 0,
           password_window_started_at = null,
           locked_until = null
     where id = share_row.id;
  end if;

  select * into report_row
    from public.resource_records
   where id = share_row.report_id
     and owner_id = share_row.owner_id
     and kind = 'report';
  if not found then
    return jsonb_build_object('status', 'not_found');
  end if;

  return jsonb_build_object(
    'status', 'ok',
    'report', jsonb_build_object(
      'name', report_row.name,
      'description', report_row.description,
      'created_at', report_row.created_at
    )
  );
end;
$$;

revoke all on function public.create_report_share(uuid, text, timestamptz, text) from public;
revoke all on function public.revoke_report_share(uuid) from public;
revoke all on function public.access_report_share(text, text) from public;
grant execute on function public.create_report_share(uuid, text, timestamptz, text) to authenticated;
grant execute on function public.revoke_report_share(uuid) to authenticated;
grant execute on function public.access_report_share(text, text) to anon, authenticated;
