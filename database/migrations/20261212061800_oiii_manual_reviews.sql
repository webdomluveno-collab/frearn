-- Oiii transport never touches balances. Only reconciled operator decisions do.
create table public.oiii_identities (
  external_uid uuid primary key default gen_random_uuid(),
  user_id uuid unique references public.profiles(id) on delete set null
);
create table public.oiii_reviews (
  trans_id text primary key check (trans_id ~ '^[A-Za-z0-9_.:-]{1,64}$'),
  external_uid uuid not null references public.oiii_identities(external_uid),
  gross_units bigint not null check (gross_units between 1 and 100000000000),
  state text not null check (state in ('pending','approved','rejected','reversed','reversal_pending')),
  received_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewer uuid,
  reversed_at timestamptz
);
create index oiii_reviews_user_idx on public.oiii_reviews(external_uid,state);
create index oiii_reviews_queue_idx on public.oiii_reviews(state,received_at);
alter table public.oiii_identities enable row level security;
alter table public.oiii_reviews enable row level security;
revoke all on public.oiii_identities,public.oiii_reviews from public,anon,authenticated,service_role;
grant select on public.oiii_identities,public.oiii_reviews to service_role;

create function public.ensure_oiii_identity(p_user_id uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid;
begin
  insert into public.oiii_identities(user_id) values(p_user_id)
  on conflict(user_id) do update set user_id=excluded.user_id returning external_uid into v_uid;
  return v_uid;
end $$;

create function public.record_oiii_review(p_trans_id text,p_external_uid uuid,p_gross_units bigint,p_reversed boolean)
returns text language plpgsql security definer set search_path = '' as $$
declare v_row public.oiii_reviews%rowtype;
begin
  if p_trans_id is null or p_trans_id !~ '^[A-Za-z0-9_.:-]{1,64}$' or p_external_uid is null or
     p_gross_units is null or p_gross_units not between 1 and 100000000000 or p_reversed is null then return 'invalid'; end if;
  if not exists(select 1 from public.oiii_identities where external_uid=p_external_uid and user_id is not null)
    then return 'unknown_user'; end if;
  insert into public.oiii_reviews(trans_id,external_uid,gross_units,state,reversed_at)
  values(p_trans_id,p_external_uid,p_gross_units,case when p_reversed then 'reversed' else 'pending' end,
    case when p_reversed then pg_catalog.now() else null end)
  on conflict(trans_id) do nothing;
  if found then return case when p_reversed then 'reversed' else 'pending' end; end if;
  select * into v_row from public.oiii_reviews where trans_id=p_trans_id for update;
  if v_row.external_uid<>p_external_uid or v_row.gross_units<>p_gross_units then return 'conflict'; end if;
  if not p_reversed or v_row.reversed_at is not null or v_row.state='rejected' then return 'duplicate'; end if;
  if v_row.state='approved' then
    update public.oiii_reviews set state='reversal_pending',reversed_at=pg_catalog.now() where trans_id=p_trans_id;
    return 'reversal_pending';
  end if;
  update public.oiii_reviews set state='reversed',reversed_at=pg_catalog.now() where trans_id=p_trans_id;
  return 'reversed';
end $$;

create function public.resolve_oiii_review(p_trans_id text,p_decision text,p_reviewer uuid,p_confirmed_units bigint)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_row public.oiii_reviews%rowtype;
  v_user uuid;
  v_prior numeric;
  v_delta integer;
begin
  if p_decision is null or p_decision not in ('approve','reject','reverse') or p_reviewer is null
    or not exists(select 1 from auth.users u where u.id=p_reviewer) then return 'invalid'; end if;
  select * into v_row from public.oiii_reviews where trans_id=p_trans_id for update;
  if not found then return 'not_found'; end if;
  if (p_decision='reverse' and v_row.state<>'reversal_pending') or
     (p_decision<>'reverse' and v_row.state<>'pending') then return 'already_reviewed'; end if;
  if p_decision='reject' then
    update public.oiii_reviews set state='rejected',reviewed_at=pg_catalog.now(),reviewer=p_reviewer where trans_id=p_trans_id;
    return 'rejected';
  end if;
  if p_confirmed_units is distinct from v_row.gross_units then return 'amount_mismatch'; end if;
  select user_id into v_user from public.oiii_identities where external_uid=v_row.external_uid for update;
  if v_user is null then return 'unknown_user'; end if;
  if p_decision='approve' and exists(
    select 1 from public.oiii_reviews where external_uid=v_row.external_uid and state='reversal_pending'
  ) then return 'resolve_reversal_first'; end if;
  select coalesce(sum(gross_units),0) into v_prior from public.oiii_reviews
    where external_uid=v_row.external_uid and state in ('approved','reversal_pending');
  -- Provider amounts use 1e-8 USD units. The user's half accrues exactly;
  -- emit only the change in whole user cents.
  v_delta := (pg_catalog.floor((v_prior+(case when p_decision='reverse' then -v_row.gross_units else v_row.gross_units end))/2000000)
    - pg_catalog.floor(v_prior/2000000))::integer;
  if v_delta<>0 then
    if p_decision='reverse' then
      insert into public.ledger_transactions(user_id,type,status,amount_cents,description,idempotency_key,provider,provider_transaction_id)
        values(v_user,'reversal','confirmed',v_delta,'Oiii survey reversal','oiii:reverse:'||p_trans_id,'oiii','reverse:'||p_trans_id);
    else
      insert into public.ledger_transactions(user_id,type,status,amount_cents,description,idempotency_key,provider,provider_transaction_id)
        values(v_user,'offer_reward','confirmed',v_delta,'Oiii survey reward','oiii:approve:'||p_trans_id,'oiii','approve:'||p_trans_id);
    end if;
  end if;
  update public.oiii_reviews set state=case when p_decision='reverse' then 'reversed' else 'approved' end,
    reviewed_at=pg_catalog.now(),reviewer=p_reviewer where trans_id=p_trans_id;
  return case when p_decision='reverse' then 'reversed' else 'approved' end;
end $$;

revoke all on function public.ensure_oiii_identity(uuid),public.record_oiii_review(text,uuid,bigint,boolean),
  public.resolve_oiii_review(text,text,uuid,bigint) from public,anon,authenticated,service_role;
grant execute on function public.ensure_oiii_identity(uuid),public.record_oiii_review(text,uuid,bigint,boolean),
  public.resolve_oiii_review(text,text,uuid,bigint) to service_role;
