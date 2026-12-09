-- Flexible stock, privately underwritten obligations. No ledger/auth/provider writes.
-- 023 is reserved for the separate announcement feature and is not required here.
begin;
create table weekly_rewards.flex_funding (
 period_id uuid primary key references weekly_rewards.periods(id),
 budget_cents bigint not null check(budget_cents between 1 and 100000000),
 unit_cost_cents int not null check(unit_cost_cents between 1 and 1000000),
 committed_cents bigint not null default 0 check(committed_cents>=0 and committed_cents<=budget_cents),
 enrollment_paused boolean not null default false,
 verified_at timestamptz not null default now(), actor uuid not null
);
create table weekly_rewards.flex_commitments (
 entry_id uuid primary key references weekly_rewards.entries(id),
 unit_cost_cents int not null check(unit_cost_cents>0),
 slots int not null check(slots>0)
);
alter table weekly_rewards.flex_funding enable row level security;
alter table weekly_rewards.flex_commitments enable row level security;
revoke all on weekly_rewards.flex_funding,weekly_rewards.flex_commitments from public,anon,authenticated;

-- Inventory is matched only AFTER earning and financial approval, never on enrollment.
-- FIFO is persisted entitlement recognition time, entry time, milestone, UUID.
-- An incompatible region does not block a compatible member behind it.
create function weekly_rewards.flex_match() returns void language plpgsql set search_path='' as $$
declare t record; k weekly_rewards.keys; f weekly_rewards.flex_funding; extra bigint; begin
 perform pg_advisory_xact_lock(6482947201::bigint);
 for t in select x.*,e.period_id,e.country,e.user_id,c.unit_cost_cents from weekly_rewards.entitlements x
 join weekly_rewards.entries e on e.id=x.entry_id
 join weekly_rewards.flex_commitments c on c.entry_id=e.id
 join weekly_rewards.periods p on p.id=e.period_id
 where not x.disputed and not weekly_rewards.blocked(e.user_id)
 and (not (p.settings->>'require_settlement')::boolean or e.reconciled_cents>=x.milestone*(p.settings->>'milestone_cents')::int)
 and (p.settings->>'fulfillment'<>'manual' or e.released)
 and not exists(select 1 from weekly_rewards.allocations a where a.entitlement_id=x.id)
 and not exists(select 1 from weekly_rewards.keys q where q.entry_id=e.id and q.slot=x.milestone)
 order by x.earned_at,e.joined_at,x.milestone,x.id loop
 select * into f from weekly_rewards.flex_funding where period_id=t.period_id for update;
 select q.* into k from weekly_rewards.keys q where q.status='available' and q.period_id is null
 and q.region in('GLOBAL',t.country)
 and f.committed_cents+greatest(0,q.cost_cents-t.unit_cost_cents)<=f.budget_cents
 order by exists(select 1 from weekly_rewards.keys own where own.entry_id=t.entry_id and (own.app_id=q.app_id or own.title=q.title)),q.region='GLOBAL',q.created_at,q.id limit 1 for update;
 if found then
 extra:=greatest(0,k.cost_cents-t.unit_cost_cents);
 update weekly_rewards.flex_funding set committed_cents=committed_cents+extra where period_id=t.period_id;
 update weekly_rewards.keys set status='reserved',period_id=t.period_id,entry_id=t.entry_id,slot=t.milestone where id=k.id;
 update weekly_rewards.periods set funded_cost_cents=funded_cost_cents+k.cost_cents where id=t.period_id;
 insert into weekly_rewards.audit(actor,action,object_id,details) values('system','flex_match',t.id::text,jsonb_build_object('key_id',k.id));
 end if;
 end loop;
end $$;

alter function weekly_rewards.summary(uuid) rename to summary_reserved;
create function weekly_rewards.summary(p_user uuid) returns jsonb language plpgsql set search_path='' as $$
declare result jsonb; pid uuid; begin
 perform weekly_rewards.sync(p_user);
 perform weekly_rewards.flex_match();
 result:=weekly_rewards.summary_reserved(p_user);
 pid:=(result->'period'->>'id')::uuid;
 if exists(select 1 from weekly_rewards.periods where id=pid and settings->>'fulfillment_model'='flexible') then
 result:=jsonb_set(result,'{period}',((result->'period')-'seats')||jsonb_build_object(
 'accepting',exists(select 1 from weekly_rewards.flex_funding f join weekly_rewards.periods p on p.id=f.period_id where f.period_id=pid and not f.enrollment_paused and f.budget_cents-f.committed_cents>=f.unit_cost_cents*(p.settings->>'user_cap')::int),
 'settings',(result->'period'->'settings')-'capacity'-'budget_cents'));
 end if;
 -- Funding and stock totals are never returned to members, including historical rules.
 result:=jsonb_set(result,'{entries}',coalesce((select jsonb_agg(x||jsonb_build_object('settings',(x->'settings')-'capacity'-'budget_cents')) from jsonb_array_elements(result->'entries')x),'[]'::jsonb));
 return result;
end $$;

alter function weekly_rewards.launch_promotion(timestamptz,boolean) rename to launch_promotion_reserved;
create function weekly_rewards.launch_promotion(p_at timestamptz default now(),p_include_full boolean default false) returns jsonb language plpgsql stable set search_path='' as $$
declare l weekly_rewards.launches; p weekly_rewards.periods; r weekly_rewards.periods; begin
 select * into l from weekly_rewards.launches;
 select * into p from weekly_rewards.periods where id=l.intro_id;
 if p.settings->>'fulfillment_model' is distinct from 'flexible' then return weekly_rewards.launch_promotion_reserved(p_at,p_include_full)-'seats'-'regularSeats'-'regularCap'; end if;
 select * into r from weekly_rewards.periods where id=l.regular_id;
 if l.approved_at is null or p_at>=p.ends_at or p.cutoff_at is not null or (select paused_at is not null from weekly_rewards.control)
 or not exists(select 1 from weekly_rewards.flex_funding where period_id=p.id)
 or not exists(select 1 from weekly_rewards.flex_funding where period_id=r.id) then return null; end if;
 -- Once approved, stock depletion does not erase the program or existing promises.
 return jsonb_build_object('kind','launch','name',l.name,'start',p.starts_at,'end',p.ends_at,'serverTime',p_at,'phase',case when p_at<p.starts_at then 'upcoming' else 'active' end,'milestone',500,'cap',1,'terms',p.settings->>'terms','regularTerms',r.settings->>'terms');
end $$;

alter function public.weekly_rewards_api(uuid,text,jsonb,boolean) set schema weekly_rewards;
alter function weekly_rewards.weekly_rewards_api(uuid,text,jsonb,boolean) rename to api_v2;
revoke all on function weekly_rewards.api_v2(uuid,text,jsonb,boolean) from public,anon,authenticated,service_role;
create function public.weekly_rewards_api(p_user uuid,p_action text,p_data jsonb default '{}',p_admin boolean default false)
returns jsonb language plpgsql security definer set search_path='' as $$
#variable_conflict use_column
declare result jsonb; p weekly_rewards.periods; f weekly_rewards.flex_funding; l weekly_rewards.launches; eid uuid; k weekly_rewards.keys; extra bigint; begin
 perform pg_advisory_xact_lock(6482947201::bigint);
 if p_user is null and p_action<>'public' then raise exception 'authentication_required'; end if;
 if p_action like 'admin_%' and not p_admin then raise exception 'not_authorized'; end if;
 if p_action='admin_flex_prepare_week' then
 if (p_data->>'week')::timestamptz < (select ends_at from weekly_rewards.bounds(now()))
 or (p_data->>'week')::timestamptz<>(select starts_at from weekly_rewards.bounds((p_data->>'week')::timestamptz)) then raise exception 'monday_required'; end if;
 insert into weekly_rewards.periods(starts_at,ends_at,settings)
 select b.starts_at,b.ends_at,c.settings from weekly_rewards.bounds((p_data->>'week')::timestamptz)b
 cross join lateral(select settings from weekly_rewards.config where effective_at<=b.starts_at order by effective_at desc limit 1)c
 where c.settings->>'fulfillment_model'='flexible' and (c.settings->>'enabled')::boolean on conflict do nothing;
 insert into weekly_rewards.audit(actor,action,details) values(p_user::text,p_action,p_data);
 return jsonb_build_object('ok',true);
 end if;
 if p_action='admin_config' and p_data->'settings'->>'fulfillment_model'='flexible' and not coalesce(p_data->'settings' @> '{"require_settlement":true,"fulfillment":"manual"}'::jsonb,false) then raise exception 'invalid_funding'; end if;
 if p_action in('admin_flex_funding','admin_flex_pause') then
 select * into p from weekly_rewards.periods where id=(p_data->>'period')::uuid and settings->>'fulfillment_model'='flexible' for update;
 if not found then raise exception 'invalid_flexible_period'; end if;
 if p_action='admin_flex_pause' then
 update weekly_rewards.flex_funding set enrollment_paused=(p_data->>'paused')::boolean where period_id=p.id;
 if not found then raise exception 'funding_required'; end if;
 else
 if (p_data->>'budget_cents')::bigint not between 1 and 100000000 or (p_data->>'unit_cost_cents')::int not between 1 and 1000000 then raise exception 'invalid_funding'; end if;
 -- Estimates cannot be changed after enrollment: existing underwriting must stay valid.
 select * into f from weekly_rewards.flex_funding where period_id=p.id;
 if found and (p_data->>'budget_cents')::bigint<f.committed_cents then raise exception 'budget_exceeded'; end if;
 if found and f.unit_cost_cents<>(p_data->>'unit_cost_cents')::int then raise exception 'estimate_immutable'; end if;
 insert into weekly_rewards.flex_funding(period_id,budget_cents,unit_cost_cents,actor) values(p.id,(p_data->>'budget_cents')::bigint,(p_data->>'unit_cost_cents')::int,p_user)
 on conflict(period_id) do update set budget_cents=excluded.budget_cents,verified_at=now(),actor=p_user;
 update weekly_rewards.periods set settings=jsonb_set(settings,'{budget_cents}',p_data->'budget_cents') where id=p.id;
 end if;
 perform weekly_rewards.flex_match();
 insert into weekly_rewards.audit(actor,action,object_id,details) values(p_user::text,p_action,p.id::text,p_data);
 return jsonb_build_object('ok',true);
 end if;
 if p_action='join' then
 select * into p from weekly_rewards.periods where id=weekly_rewards.current_period() for update;
 if p.settings->>'fulfillment_model'='flexible' then
 result:=weekly_rewards.api_v1(p_user,'guard',jsonb_build_object('action','join'),false);
 if result ? 'error' then return result; end if;
 if weekly_rewards.blocked(p_user) then raise exception 'account_review'; end if;
 if exists(select 1 from weekly_rewards.entries where user_id=p_user and period_id=p.id) then return weekly_rewards.summary(p_user); end if;
 if p.cutoff_at is not null or (select paused_at is not null from weekly_rewards.control) then raise exception 'campaign_paused'; end if;
 if p_data->>'terms' is distinct from p.settings->>'terms' then raise exception 'accept_current_terms'; end if;
 select * into f from weekly_rewards.flex_funding where period_id=p.id for update;
 -- A changing private liability ceiling replaces the fixed participant/stock limit.
 -- Underwrite the full published per-member allowance, including late confirmations.
 if not found or f.enrollment_paused or f.committed_cents+f.unit_cost_cents*(p.settings->>'user_cap')::int>f.budget_cents then raise exception 'campaign_paused'; end if;
 insert into weekly_rewards.entries(user_id,period_id,country) select p_user,p.id,country from public.profiles where id=p_user returning id into eid;
 if eid is null then raise exception 'not_found'; end if;
 insert into weekly_rewards.flex_commitments values(eid,f.unit_cost_cents,(p.settings->>'user_cap')::int);
 update weekly_rewards.flex_funding set committed_cents=committed_cents+f.unit_cost_cents*(p.settings->>'user_cap')::int where period_id=p.id;
 insert into weekly_rewards.audit(actor,action,object_id,details) values(p_user::text,'join',eid::text,jsonb_build_object('terms',p.settings->>'terms','model','flexible'));
 return weekly_rewards.summary(p_user);
 end if;
 end if;
 if p_action='admin_launch_approve' and exists(select 1 from weekly_rewards.launches l join weekly_rewards.periods p on p.id=l.intro_id where p.settings->>'fulfillment_model'='flexible') then
 select * into l from weekly_rewards.launches for update;
 if now()>='2026-12-14T00:00:00+01'::timestamptz then raise exception 'launch_unavailable'; end if;
 if p_data->>'confirmation' is distinct from 'APPROVE FUNDED GRAND OPENING' then raise exception 'explicit_approval_required'; end if;
 if (select count(*) from weekly_rewards.flex_funding f join weekly_rewards.periods p on p.id=f.period_id where f.period_id in(l.intro_id,l.regular_id) and not f.enrollment_paused and f.budget_cents-f.committed_cents>=f.unit_cost_cents*(p.settings->>'user_cap')::int)<>2 then raise exception 'verified_funding_required'; end if;
 if not exists(select 1 from weekly_rewards.keys where status='available' and period_id is null and region='GLOBAL') then raise exception 'verified_initial_inventory_required'; end if;
 if exists(select 1 from weekly_rewards.periods where id in(l.intro_id,l.regular_id) and cutoff_at is not null) then raise exception 'campaign_paused'; end if;
 update weekly_rewards.launches set approved_at=coalesce(approved_at,now()),approved_by=p_user;
 update weekly_rewards.control set paused_at=null;
 insert into weekly_rewards.audit(actor,action,details) values(p_user::text,p_action,p_data);
 return jsonb_build_object('ok',true);
 end if;
 if p_action='admin_fund' and exists(select 1 from weekly_rewards.periods p0 where p0.starts_at=(select starts_at from weekly_rewards.bounds((p_data->>'week')::timestamptz)) and p0.settings->>'fulfillment_model'='flexible') then raise exception 'use_shared_inventory'; end if;
 if p_action in('admin_launch_fund','admin_fund') and exists(select 1 from weekly_rewards.periods where id=(p_data->>'period')::uuid and settings->>'fulfillment_model'='flexible') then raise exception 'use_shared_inventory'; end if;
 -- Replacement costs also consume private liability headroom, without reducing old promises.
 if p_action in('admin_replace','admin_reserved_replace') then
 select p0.* into p from weekly_rewards.periods p0 join weekly_rewards.entries e on e.period_id=p0.id
 left join weekly_rewards.entitlements t on t.entry_id=e.id
 left join weekly_rewards.allocations a on a.entitlement_id=t.id
 where (p_action='admin_replace' and a.id=(p_data->>'allocation')::uuid) or (p_action='admin_reserved_replace' and e.id=(select entry_id from weekly_rewards.keys where id=(p_data->>'id')::uuid)) limit 1;
 if p.settings->>'fulfillment_model'='flexible' then
 select * into k from weekly_rewards.keys where id=(p_data->>'key')::uuid;
 update weekly_rewards.flex_funding set committed_cents=committed_cents+k.cost_cents where period_id=p.id;
 end if;
 end if;
 if p_action='public' then
 result:=weekly_rewards.launch_promotion();
 if result is not null then return result; end if;
 select * into p from weekly_rewards.periods where id=weekly_rewards.current_period();
 if p.settings->>'fulfillment_model'='flexible' then
 if p.cutoff_at is not null or (select paused_at is not null from weekly_rewards.control) or not exists(select 1 from weekly_rewards.flex_funding f where f.period_id=p.id and not f.enrollment_paused and f.budget_cents-f.committed_cents>=f.unit_cost_cents*(p.settings->>'user_cap')::int) then return null; end if;
 return jsonb_build_object('milestone',p.settings->'milestone_cents','cap',p.settings->'user_cap','terms',p.settings->>'terms');
 end if;
 end if;
 if p_action='admin_overview' then
 perform weekly_rewards.sync(e.user_id) from (select distinct user_id from weekly_rewards.entries) e;
 perform weekly_rewards.flex_match();
 end if;
 if p_action='claim' then perform weekly_rewards.flex_match(); end if;
 result:=weekly_rewards.api_v2(p_user,p_action,p_data,p_admin);
 if result ? 'error' then return result; end if;
 if p_action in('admin_import','admin_reconcile','admin_review') then perform weekly_rewards.flex_match(); end if;
 if p_action='admin_overview' then
 result:=result||jsonb_build_object('fulfillment',(
 with campaign as(select p.id from weekly_rewards.periods p where p.settings->>'fulfillment_model'='flexible'),
 outstanding as(select t.*,e.country,c.unit_cost_cents,k.cost_cents,k.id key_id from weekly_rewards.entitlements t join weekly_rewards.entries e on e.id=t.entry_id join campaign p on p.id=e.period_id join weekly_rewards.flex_commitments c on c.entry_id=e.id left join weekly_rewards.keys k on k.entry_id=e.id and k.slot=t.milestone where not exists(select 1 from weekly_rewards.allocations a where a.entitlement_id=t.id)),
 demand as(select country,count(*) n from outstanding where key_id is null group by country),
 shortage as(select greatest(0,coalesce(sum(greatest(0,d.n-(select count(*) from weekly_rewards.keys k where k.status='available' and k.period_id is null and k.region=d.country))),0)-(select count(*) from weekly_rewards.keys where status='available' and period_id is null and region='GLOBAL')) n from demand d)
 select jsonb_build_object(
 'participants',(select count(distinct e.user_id) from weekly_rewards.entries e join campaign p on p.id=e.period_id),
 'completed_intro',(select count(*) from weekly_rewards.entries e join weekly_rewards.launches l on l.intro_id=e.period_id where e.confirmed_cents>=500),
 'entitlements',(select count(*) from weekly_rewards.entitlements t join weekly_rewards.entries e on e.id=t.entry_id join campaign p on p.id=e.period_id),
 'available_keys',(select count(*) from weekly_rewards.keys where status='available' and period_id is null),
 'outstanding',(select count(*) from outstanding),
 'additional_keys',(select n from shortage),
 'replenishment_cost_cents',(select n from shortage)*(select coalesce(max(unit_cost_cents),0) from weekly_rewards.flex_funding),
 'outstanding_liability_cents',(select coalesce(sum(greatest(cost_cents,unit_cost_cents)),0) from outstanding),
 'committed_cents',(select coalesce(sum(committed_cents),0) from weekly_rewards.flex_funding),
 'budget_cents',(select coalesce(sum(budget_cents),0) from weekly_rewards.flex_funding),
 'expenditure_cents',(select coalesce(sum(k.cost_cents),0) from weekly_rewards.allocations a join weekly_rewards.keys k on k.id=a.key_id join campaign p on p.id=k.period_id))));
 result:=result||jsonb_build_object('flexible',coalesce((select jsonb_agg(to_jsonb(q)) from(
 select f.*,p.starts_at,
 (select count(*) from weekly_rewards.entries e where e.period_id=p.id) participants,
 (select count(*) from weekly_rewards.entries e where e.period_id=p.id and e.confirmed_cents>=500) completed_intro,
 (select count(*) from weekly_rewards.entitlements t join weekly_rewards.entries e on e.id=t.entry_id where e.period_id=p.id) entitlements,
 (select count(*) from weekly_rewards.entitlements t join weekly_rewards.entries e on e.id=t.entry_id where e.period_id=p.id and not exists(select 1 from weekly_rewards.allocations a where a.entitlement_id=t.id)) outstanding,
 (select count(*) from weekly_rewards.keys k where k.status='available' and k.period_id is null) available_keys,
 (select coalesce(sum(k.cost_cents),0) from weekly_rewards.allocations a join weekly_rewards.keys k on k.id=a.key_id join weekly_rewards.entitlements t on t.id=a.entitlement_id join weekly_rewards.entries e on e.id=t.entry_id where e.period_id=p.id) expenditure_cents,
 -- A conservative region-specific estimate; shared stock must not be added across periods.
 (select coalesce(sum(greatest(k.cost_cents,c.unit_cost_cents)),0) from weekly_rewards.entitlements t join weekly_rewards.entries e on e.id=t.entry_id join weekly_rewards.flex_commitments c on c.entry_id=e.id left join weekly_rewards.keys k on k.entry_id=e.id and k.slot=t.milestone where e.period_id=p.id and not exists(select 1 from weekly_rewards.allocations a where a.entitlement_id=t.id)) outstanding_liability_cents,
 greatest(0,(select coalesce(sum(greatest(0,d.n-(select count(*) from weekly_rewards.keys k where k.status='available' and k.period_id is null and k.region=d.country))),0) from(select e.country,count(*) n from weekly_rewards.entitlements t join weekly_rewards.entries e on e.id=t.entry_id where e.period_id=p.id and not exists(select 1 from weekly_rewards.keys k where k.entry_id=e.id and k.slot=t.milestone) group by e.country)d)-(select count(*) from weekly_rewards.keys k where k.status='available' and k.period_id is null and k.region='GLOBAL')) additional_keys
 from weekly_rewards.flex_funding f join weekly_rewards.periods p on p.id=f.period_id order by p.starts_at desc)q),'[]'::jsonb));
 end if;
 return result;
end $$;
revoke all on all functions in schema weekly_rewards from public,anon,authenticated;
revoke all on function public.weekly_rewards_api(uuid,text,jsonb,boolean) from public,anon,authenticated;
grant execute on function public.weekly_rewards_api(uuid,text,jsonb,boolean) to service_role;
commit;
