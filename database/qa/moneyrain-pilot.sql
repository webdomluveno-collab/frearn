-- QA ONLY: apply to an explicitly identified test project, never via production
-- migrations. No dependency on Freearn accounts, ledger, or withdrawals.
create schema moneyrain_qa;
revoke all on schema moneyrain_qa from public, anon, authenticated, service_role;

create table moneyrain_qa.gate (
  id boolean primary key default true check (id),
  enabled boolean not null default false
);
insert into moneyrain_qa.gate (id) values (true);

create table moneyrain_qa.participants (
  external_uid text primary key check (external_uid in ('qa-alfa','qa-beta','qa-gama'))
);

create table moneyrain_qa.pending_events (
  view_id bigint primary key check (view_id > 0),
  external_uid text not null references moneyrain_qa.participants(external_uid),
  -- 10^-8 USDT units, one half-unit per side for each full unit received.
  provider_units bigint not null check (provider_units between 1 and 100000),
  user_half_units bigint generated always as (provider_units) stored,
  freearn_half_units bigint generated always as (provider_units) stored,
  logged_at timestamptz not null default now()
);
create index pending_events_user on moneyrain_qa.pending_events(external_uid);
alter table moneyrain_qa.gate enable row level security;
alter table moneyrain_qa.participants enable row level security;
alter table moneyrain_qa.pending_events enable row level security;
revoke all on all tables in schema moneyrain_qa from public, anon, authenticated, service_role;

create function public.record_moneyrain_qa_reward(
  p_view_id bigint,
  p_external_uid text,
  p_units bigint
) returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  allowed boolean;
  previous moneyrain_qa.pending_events%rowtype;
  user_count bigint;
  total_units numeric;
begin
  if p_view_id is null or p_view_id <= 0 or p_external_uid is null or
     p_units is null or p_units <= 0 then return 'invalid'; end if;

  -- One lock per QA placement across processes. Caps and deduplication are
  -- decided in the same transaction as the insert. No withdrawable balance.
  select g.enabled into allowed from moneyrain_qa.gate g where g.id for update;
  if allowed is distinct from true then return 'disabled'; end if;

  select * into previous from moneyrain_qa.pending_events e where e.view_id = p_view_id;
  if found then
    if previous.external_uid = p_external_uid and previous.provider_units = p_units
      then return 'duplicate'; else return 'conflict'; end if;
  end if;
  if not exists (
    select 1 from moneyrain_qa.participants a where a.external_uid = p_external_uid
  ) then return 'not_allowed'; end if;
  if p_units > 100000 then return 'cap'; end if;
  select count(*) into user_count from moneyrain_qa.pending_events e
    where e.external_uid = p_external_uid;
  if user_count >= 2 then return 'cap'; end if;
  select coalesce(sum(e.provider_units), 0) into total_units from moneyrain_qa.pending_events e;
  if total_units + p_units > 600000 then return 'cap'; end if;

  insert into moneyrain_qa.pending_events(view_id, external_uid, provider_units)
    values (p_view_id, p_external_uid, p_units);
  return 'pending';
end
$$;
revoke all on function public.record_moneyrain_qa_reward(bigint,text,bigint)
  from public, anon, authenticated, service_role;
grant execute on function public.record_moneyrain_qa_reward(bigint,text,bigint)
  to service_role;
