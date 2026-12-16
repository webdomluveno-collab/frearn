-- Service-owned enrollment for the first five members who choose Oiii.
create table public.oiii_limited_access (
  external_uid uuid primary key references public.oiii_identities(external_uid),
  enrolled_at timestamptz not null default now()
);
alter table public.oiii_limited_access enable row level security;
revoke all on public.oiii_limited_access from public, anon, authenticated, service_role;
grant select on public.oiii_limited_access to service_role;

create function public.enroll_oiii_limited_access(p_user_id uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid;
begin
  if p_user_id is null or not exists (
    select 1 from auth.users where id = p_user_id and email_confirmed_at is not null
  ) or not exists (select 1 from public.profiles where id = p_user_id) then return null; end if;
  -- Serialize this small admission queue, including concurrent attempts from one account.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('oiii:limited-access:v1', 0));
  select i.external_uid into v_uid
  from public.oiii_identities i inner join public.oiii_limited_access a using (external_uid)
  where i.user_id = p_user_id;
  if v_uid is not null then return v_uid; end if;
  if (select count(*) from public.oiii_limited_access) >= 5 then return null; end if;
  v_uid := public.ensure_oiii_identity(p_user_id);
  insert into public.oiii_limited_access(external_uid) values(v_uid);
  return v_uid;
end $$;
revoke all on function public.enroll_oiii_limited_access(uuid) from public, anon, authenticated, service_role;
grant execute on function public.enroll_oiii_limited_access(uuid) to service_role;
