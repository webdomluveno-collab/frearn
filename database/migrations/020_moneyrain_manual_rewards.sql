-- MoneyRain. Callback intake is PENDING only. Only staff can release verified amounts.
create table public.moneyrain_identities (
  external_uid uuid primary key default gen_random_uuid(),
  user_id uuid unique references public.profiles(id) on delete set null
);
create table public.moneyrain_reward_reviews (
  view_id bigint primary key check (view_id > 0),
  external_uid uuid not null references public.moneyrain_identities(external_uid),
  ad_type text not null check (ad_type in ('ptc','autosurf','youtube','leadsleap','hourly')),
  gross_units bigint not null check (gross_units between 1 and 10000000000),
  state text not null default 'pending' check (state in ('pending','approved','rejected')),
  received_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewer uuid,
  released_cents integer not null default 0
);
create index moneyrain_review_user_idx on public.moneyrain_reward_reviews(external_uid, state);
create index moneyrain_review_queue_idx on public.moneyrain_reward_reviews(state, received_at);
alter table public.moneyrain_identities enable row level security;
alter table public.moneyrain_reward_reviews enable row level security;
revoke all on public.moneyrain_identities, public.moneyrain_reward_reviews from public, anon, authenticated, service_role;
grant select on public.moneyrain_identities, public.moneyrain_reward_reviews to service_role;

create function public.ensure_moneyrain_identity(p_user_id uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid;
begin
  insert into public.moneyrain_identities(user_id) values(p_user_id)
  on conflict (user_id) do update set user_id = excluded.user_id
  returning external_uid into v_uid;
  return v_uid;
end $$;

create function public.record_moneyrain_reward(p_view_id bigint, p_external_uid uuid, p_ad_type text, p_gross_units bigint)
returns text language plpgsql security definer set search_path = '' as $$
declare v_existing public.moneyrain_reward_reviews%rowtype;
begin
  if p_view_id is null or p_view_id <= 0 or p_external_uid is null or
     p_ad_type is null or p_ad_type not in ('ptc','autosurf','youtube','leadsleap','hourly') or
     p_gross_units is null or p_gross_units not between 1 and 10000000000 then return 'invalid'; end if;
  if not exists(select 1 from public.moneyrain_identities i where i.external_uid=p_external_uid and i.user_id is not null)
    then return 'unknown_user'; end if;
  insert into public.moneyrain_reward_reviews(view_id,external_uid,ad_type,gross_units)
    values(p_view_id,p_external_uid,p_ad_type,p_gross_units) on conflict(view_id) do nothing;
  if found then return 'pending'; end if;
  select * into v_existing from public.moneyrain_reward_reviews r where r.view_id=p_view_id;
  if v_existing.external_uid=p_external_uid and v_existing.gross_units=p_gross_units and v_existing.ad_type=p_ad_type
    then return 'duplicate'; end if;
  return 'conflict';
end $$;

create function public.review_moneyrain_reward(p_view_id bigint, p_decision text, p_reviewer uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_r public.moneyrain_reward_reviews%rowtype;
  v_user uuid;
  v_prior numeric;
  v_delta integer;
begin
  if p_decision is null or p_decision not in ('approved','rejected') or p_reviewer is null
    or not exists(select 1 from auth.users u where u.id=p_reviewer) then return 'invalid'; end if;
  select * into v_r from public.moneyrain_reward_reviews r where r.view_id=p_view_id for update;
  if not found then return 'not_found'; end if;
  if v_r.state <> 'pending' then return 'already_reviewed'; end if;
  if p_decision='rejected' then
    update public.moneyrain_reward_reviews set state='rejected',reviewed_at=pg_catalog.now(),reviewer=p_reviewer
      where view_id=p_view_id;
    return 'rejected';
  end if;
  select i.user_id into v_user from public.moneyrain_identities i where i.external_uid=v_r.external_uid for update;
  if v_user is null then return 'unknown_user'; end if;
  -- Selected identity row serializes all releases for this user. One gross
  -- 10^-8 USDT unit gives each side one half-unit. 2,000,000 half-units
  -- make one cent; only differences in whole cents reach Freearn's ledger.
  select coalesce(sum(r.gross_units),0) into v_prior from public.moneyrain_reward_reviews r
    where r.external_uid=v_r.external_uid and r.state='approved';
  v_delta := (pg_catalog.floor((v_prior+v_r.gross_units)/2000000)-pg_catalog.floor(v_prior/2000000))::integer;
  if v_delta > 0 then
    insert into public.ledger_transactions(user_id,type,status,amount_cents,description,idempotency_key,provider,provider_transaction_id)
    values(v_user,'offer_reward','confirmed',v_delta,'MoneyRain ad reward','moneyrain:manual:'||p_view_id,'moneyrain',p_view_id::text);
  end if;
  update public.moneyrain_reward_reviews set state='approved',reviewed_at=pg_catalog.now(),
    reviewer=p_reviewer,released_cents=v_delta where view_id=p_view_id;
  return 'approved';
end $$;

revoke all on function public.ensure_moneyrain_identity(uuid), public.record_moneyrain_reward(bigint,uuid,text,bigint),
  public.review_moneyrain_reward(bigint,text,uuid) from public, anon, authenticated, service_role;
grant execute on function public.ensure_moneyrain_identity(uuid), public.record_moneyrain_reward(bigint,uuid,text,bigint),
  public.review_moneyrain_reward(bigint,text,uuid) to service_role;
