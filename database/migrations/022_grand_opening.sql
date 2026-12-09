-- One-off launch; no production activation or inventory is seeded by this migration.
begin;
create table weekly_rewards.launches (
 id boolean primary key default true check(id),
 name text not null default 'Freearn Grand Opening Weekend',
 intro_id uuid not null unique references weekly_rewards.periods(id),
 regular_id uuid not null unique references weekly_rewards.periods(id),
 approved_at timestamptz, approved_by uuid, created_at timestamptz not null default now()
);
create table weekly_rewards.launch_replacements (
 key_id uuid primary key references weekly_rewards.keys(id), used_at timestamptz
);
alter table weekly_rewards.launches enable row level security;
alter table weekly_rewards.launch_replacements enable row level security;
revoke all on weekly_rewards.launches,weekly_rewards.launch_replacements from public,anon,authenticated;

create function weekly_rewards.period_at(p_at timestamptz) returns uuid language plpgsql set search_path='' as $$
declare c record; b record; pid uuid; begin
 if exists(select 1 from weekly_rewards.launches where approved_at is null) then return null; end if;
 select p.id into pid from weekly_rewards.launches l join weekly_rewards.periods p on p.id=l.intro_id
 where l.approved_at is not null and p.starts_at<=p_at and p.ends_at>p_at;
 if found then return pid; end if;
 -- A configured launch blocks regular progress during its preceding partial week.
 if exists(select 1 from weekly_rewards.launches l join weekly_rewards.periods p on p.id=l.intro_id where p_at<p.starts_at and p_at>=(select starts_at from weekly_rewards.bounds(p.starts_at,'Europe/Prague'))) then return null; end if;
 select * into c from weekly_rewards.config where effective_at<=p_at order by effective_at desc limit 1;
 if not found or not (c.settings->>'enabled')::boolean then return null; end if;
 select * into b from weekly_rewards.bounds(p_at,c.settings->>'timezone');
 if c.effective_at>b.starts_at then return null; end if;
 insert into weekly_rewards.periods(starts_at,ends_at,settings) values(b.starts_at,b.ends_at,c.settings) on conflict do nothing;
 select id into pid from weekly_rewards.periods where starts_at=b.starts_at;
 return pid;
end $$;
create or replace function weekly_rewards.current_period() returns uuid language sql set search_path='' as $$ select weekly_rewards.period_at(now()); $$;
create function weekly_rewards.launch_promotion(p_at timestamptz default now(),p_include_full boolean default false) returns jsonb language plpgsql stable set search_path='' as $$
declare l weekly_rewards.launches; p weekly_rewards.periods; r weekly_rewards.periods; available bigint; regular_places bigint; begin
 select * into l from weekly_rewards.launches where approved_at is not null;
 if not found or (select paused_at is not null from weekly_rewards.control) then return null; end if;
 select * into p from weekly_rewards.periods where id=l.intro_id;
 select * into r from weekly_rewards.periods where id=l.regular_id;
 if p_at>=p.ends_at or p.cutoff_at is not null or r.cutoff_at is not null then return null; end if;
 select least((p.settings->>'capacity')::int-(select count(*) from weekly_rewards.entries where period_id=p.id),count(*)) into available from weekly_rewards.keys where period_id=p.id and entry_id is null and status='reserved' and region='GLOBAL';
 select least((r.settings->>'capacity')::int,count(*)/(r.settings->>'user_cap')::int) into regular_places from weekly_rewards.keys where period_id=r.id and entry_id is null and status='reserved' and region='GLOBAL';
 if (available<1 and not p_include_full) or regular_places<1 then return null; end if;
 return jsonb_build_object('name',l.name,'start',p.starts_at,'end',p.ends_at,'serverTime',p_at,'phase',case when p_at<p.starts_at then 'upcoming' else 'active' end,'milestone',500,'cap',1,'seats',available,'regularSeats',regular_places,'regularCap',r.settings->'user_cap','terms',p.settings->>'terms','regularTerms',r.settings->>'terms');
end $$;
-- Keep the existing financial/inventory facade intact and non-exposed.
alter function public.weekly_rewards_api(uuid,text,jsonb,boolean) set schema weekly_rewards;
alter function weekly_rewards.weekly_rewards_api(uuid,text,jsonb,boolean) rename to api_v1;
revoke all on function weekly_rewards.api_v1(uuid,text,jsonb,boolean) from public,anon,authenticated,service_role;
create function public.weekly_rewards_api(p_user uuid,p_action text,p_data jsonb default '{}',p_admin boolean default false)
returns jsonb language plpgsql security definer set search_path='' as $$
#variable_conflict use_column
declare l weekly_rewards.launches; p weekly_rewards.periods; r weekly_rewards.periods; k weekly_rewards.keys;
 settings jsonb; intro uuid; regular uuid; item jsonb; result jsonb; backup_cost bigint; begin
 perform pg_advisory_xact_lock(6482947201::bigint);
 if p_action like 'admin_launch_%' then
 if p_user is null or not p_admin then raise exception 'not_authorized'; end if;
 if p_action='admin_launch_setup' then
 if now()>='2026-12-11T00:00:00+01'::timestamptz then raise exception 'launch_setup_closed'; end if;
 if exists(select 1 from weekly_rewards.launches) or exists(select 1 from weekly_rewards.periods where starts_at>='2026-12-07T00:00:00+01') then raise exception 'launch_already_configured'; end if;
 settings:=p_data->'intro';
 if not coalesce(settings @> '{"timezone":"Europe/Prague","milestone_cents":500,"user_cap":1,"require_settlement":true,"fulfillment":"manual","enabled":true}'::jsonb,false) then raise exception 'invalid_launch_rules'; end if;
 insert into weekly_rewards.periods(starts_at,ends_at,settings) values('2026-12-11T00:00:00+01','2026-12-14T00:00:00+01',settings) returning id into intro;
 settings:=p_data->'regular';
 if not coalesce(settings @> '{"timezone":"Europe/Prague","milestone_cents":1000,"require_settlement":true,"fulfillment":"manual","enabled":true}'::jsonb,false) then raise exception 'invalid_regular_rules'; end if;
 insert into weekly_rewards.config(effective_at,settings,actor) values('2026-12-14T00:00:00+01',settings,p_user::text);
 insert into weekly_rewards.periods(starts_at,ends_at,settings) values('2026-12-14T00:00:00+01','2026-12-21T00:00:00+01',settings) returning id into regular;
 insert into weekly_rewards.launches(intro_id,regular_id) values(intro,regular);
 elsif p_action='admin_launch_fund' then
 select * into l from weekly_rewards.launches;
 select * into p from weekly_rewards.periods where id=(p_data->>'period')::uuid and id in(l.intro_id,l.regular_id) for update;
 if not found then raise exception 'invalid_launch_period'; end if;
 for item in select value from jsonb_array_elements(p_data->'ids') loop
 select * into k from weekly_rewards.keys where id=(item#>>'{}')::uuid and status='available' and period_id is null for update;
 if not found then raise exception 'key_unavailable'; end if;
 if p.funded_cost_cents+k.cost_cents>(p.settings->>'budget_cents')::bigint then raise exception 'budget_exceeded'; end if;
 update weekly_rewards.keys set status='reserved',period_id=p.id where id=k.id;
 p.funded_cost_cents:=p.funded_cost_cents+k.cost_cents;
 end loop;
 update weekly_rewards.periods set funded_cost_cents=p.funded_cost_cents where id=p.id;
 elsif p_action='admin_launch_backups' then
 if not exists(select 1 from weekly_rewards.launches) then raise exception 'launch_unavailable'; end if;
 for item in select value from jsonb_array_elements(p_data->'ids') loop
 select * into k from weekly_rewards.keys where id=(item#>>'{}')::uuid and status='available' and period_id is null and region='GLOBAL' for update;
 if not found then raise exception 'key_unavailable'; end if;
 insert into weekly_rewards.launch_replacements(key_id) values(k.id);
 update weekly_rewards.keys set status='reserved' where id=k.id;
 end loop;
 elsif p_action='admin_launch_approve' then
 select * into l from weekly_rewards.launches for update;
 if not found or now()>='2026-12-14T00:00:00+01'::timestamptz then raise exception 'launch_unavailable'; end if;
 select * into p from weekly_rewards.periods where id=l.intro_id;
 select * into r from weekly_rewards.periods where id=l.regular_id;
 if (select count(*) from weekly_rewards.keys where period_id=p.id and status='reserved' and region='GLOBAL')<(p.settings->>'capacity')::int then raise exception 'intro_not_funded'; end if;
 if (select count(*) from weekly_rewards.keys where period_id=r.id and status='reserved' and region='GLOBAL')<(r.settings->>'capacity')::int*(r.settings->>'user_cap')::int then raise exception 'regular_not_funded'; end if;
 select sum(k.cost_cents) into backup_cost from weekly_rewards.launch_replacements b join weekly_rewards.keys k on k.id=b.key_id where b.used_at is null and k.status='reserved';
 if backup_cost is null then raise exception 'replacement_stock_required'; end if;
 if p.funded_cost_cents+backup_cost>(p.settings->>'budget_cents')::bigint or r.funded_cost_cents+backup_cost>(r.settings->>'budget_cents')::bigint then raise exception 'replacement_budget_required'; end if;
 if p.cutoff_at is not null or r.cutoff_at is not null then raise exception 'campaign_paused'; end if;
 if p_data->>'confirmation' is distinct from 'APPROVE FUNDED GRAND OPENING' then raise exception 'explicit_approval_required'; end if;
 update weekly_rewards.launches set approved_at=coalesce(approved_at,now()),approved_by=p_user;
 update weekly_rewards.control set paused_at=null;
 else raise exception 'unknown_action'; end if;
 insert into weekly_rewards.audit(actor,action,details) values(p_user::text,p_action,p_data);
 return jsonb_build_object('ok',true);
 end if;
 if p_action='admin_key' and exists(select 1 from weekly_rewards.launch_replacements where key_id=(p_data->>'id')::uuid and used_at is null) then raise exception 'protected_replacement_stock'; end if;
 if p_action in('admin_replace','admin_reserved_replace') and p_admin and exists(select 1 from weekly_rewards.launch_replacements where key_id=(p_data->>'key')::uuid and used_at is null) then
 update weekly_rewards.keys set status='available' where id=(p_data->>'key')::uuid and status='reserved' and period_id is null;
 result:=weekly_rewards.api_v1(p_user,p_action,p_data,p_admin);
 if result ? 'error' then raise exception 'rate_limited'; end if;
 update weekly_rewards.launch_replacements set used_at=now() where key_id=(p_data->>'key')::uuid;
 return result;
 end if;
 if p_action='public' then
 result:=weekly_rewards.launch_promotion();
 if result is not null then return result||jsonb_build_object('kind','launch'); end if;
 end if;
 result:=weekly_rewards.api_v1(p_user,p_action,p_data,p_admin);
 if p_action='summary' then result:=result||jsonb_build_object('launch',weekly_rewards.launch_promotion(now(),exists(select 1 from weekly_rewards.entries e join weekly_rewards.launches l on l.intro_id=e.period_id where e.user_id=p_user))); end if;
 if p_action='admin_overview' then result:=result||jsonb_build_object('launch',(select to_jsonb(x) from weekly_rewards.launches x),'launch_backups',(select count(*) from weekly_rewards.launch_replacements where used_at is null),'launch_backup_ids',coalesce((select jsonb_agg(key_id) from weekly_rewards.launch_replacements where used_at is null),'[]'::jsonb)); end if;
 return result;
end $$;
revoke all on all functions in schema weekly_rewards from public,anon,authenticated;
revoke all on function public.weekly_rewards_api(uuid,text,jsonb,boolean) from public,anon,authenticated;
grant execute on function public.weekly_rewards_api(uuid,text,jsonb,boolean) to service_role;
commit;
