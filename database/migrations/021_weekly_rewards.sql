-- Additive, disabled by default. No writes/triggers on the financial ledger.
-- CLI migration generator was attempted but its binary fails with SIGILL on this host.
-- Keep the existing repository's sequential migration convention instead.
begin;
create schema if not exists weekly_rewards;
revoke all on schema weekly_rewards from public, anon, authenticated;

create table weekly_rewards.config (
 id bigint generated always as identity primary key,
 effective_at timestamptz not null unique,
 settings jsonb not null,
 actor text not null,
 created_at timestamptz not null default now(),
 check ((settings->>'milestone_cents')::int between 100 and 1000000),
 check ((settings->>'user_cap')::int between 1 and 20),
 check ((settings->>'capacity')::int between 1 and 10000),
 check ((settings->>'budget_cents')::bigint between 0 and 100000000),
 check (jsonb_typeof(settings->'providers')='array')
);
create table weekly_rewards.control (
 id boolean primary key default true check(id), paused_at timestamptz
);
insert into weekly_rewards.control(id,paused_at) values(true,now());
create table weekly_rewards.periods (
 id uuid primary key default gen_random_uuid(),
 starts_at timestamptz not null unique, ends_at timestamptz not null,
 settings jsonb not null, cutoff_at timestamptz,
 funded_cost_cents bigint not null default 0,
 created_at timestamptz not null default now(), check(ends_at>starts_at)
);
create table weekly_rewards.members (
 user_id uuid primary key references public.profiles(id),
 public_name text not null default 'Curious member', leaderboard boolean not null default false,
 excluded boolean not null default false,
 check(public_name ~ '^[A-Za-z0-9 _-]{3,24}$')
);
create table weekly_rewards.entries (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references public.profiles(id), period_id uuid not null references weekly_rewards.periods(id),
 country text not null, joined_at timestamptz not null default now(),
 confirmed_cents bigint not null default 0, pending_cents bigint not null default 0,
 reconciled_cents bigint not null default 0 check(reconciled_cents>=0),
 released boolean not null default false,
 unique(user_id,period_id)
);
create index on weekly_rewards.entries(period_id,confirmed_cents desc,joined_at,id);
create table weekly_rewards.keys (
 id uuid primary key default gen_random_uuid(), fingerprint text not null unique,
 encrypted_key text not null, title text not null, app_id int check(app_id>0), artwork text,
 region text not null default 'GLOBAL', instructions text not null,
 cost_cents int not null check(cost_cents>=0), source text not null, batch text not null,
 status text not null default 'available' check(status in('available','reserved','assigned','quarantined','disabled')),
 period_id uuid references weekly_rewards.periods(id), entry_id uuid references weekly_rewards.entries(id),
 slot int, created_at timestamptz not null default now(),
 unique(entry_id,slot), check(entry_id is null or period_id is not null)
);
create index on weekly_rewards.keys(status,period_id,region,cost_cents);
create table weekly_rewards.entitlements (
 id uuid primary key default gen_random_uuid(), entry_id uuid not null references weekly_rewards.entries(id),
 milestone int not null check(milestone>0), earned_at timestamptz not null default now(),
 disputed boolean not null default false, honored boolean not null default false,
 unique(entry_id,milestone)
);
create table weekly_rewards.allocations (
 id uuid primary key default gen_random_uuid(), entitlement_id uuid not null references weekly_rewards.entitlements(id),
 key_id uuid not null unique references weekly_rewards.keys(id),
 claimed_at timestamptz not null default now(), replaces uuid unique references weekly_rewards.allocations(id),
 reported_at timestamptz, report text, resolution text
);
create unique index on weekly_rewards.allocations(entitlement_id) where replaces is null;
create table weekly_rewards.goals (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles(id),
 name text not null check(length(name) between 1 and 60), target_cents int not null check(target_cents between 100 and 10000000),
 icon text not null check(icon in('game','gift','wallet','leaf')), created_at timestamptz not null default now(), archived boolean not null default false
);
create index on weekly_rewards.goals(user_id,created_at);
create table weekly_rewards.audit (
 id bigint generated always as identity primary key, actor text not null, action text not null,
 object_id text, details jsonb not null default '{}', created_at timestamptz not null default now()
);
create table weekly_rewards.limits (
 bucket text primary key, starts_at timestamptz not null, hits int not null
);
-- Closed by default: private data is accessible only through a service-only RPC.
do $$ declare t text; begin
 for t in select tablename from pg_tables where schemaname='weekly_rewards' loop
 execute format('alter table weekly_rewards.%I enable row level security',t);
 execute format('revoke all on weekly_rewards.%I from public,anon,authenticated',t);
 end loop;
end $$;

create function weekly_rewards.bounds(p_time timestamptz,p_zone text default 'Europe/Prague')
returns table(starts_at timestamptz, ends_at timestamptz) language sql stable set search_path='' as $$
 select date_trunc('week',p_time at time zone p_zone) at time zone p_zone,
 (date_trunc('week',p_time at time zone p_zone)+interval '7 days') at time zone p_zone;
$$;
create function weekly_rewards.blocked(p_user uuid) returns boolean language sql stable set search_path='' as $$
 select exists(select 1 from weekly_rewards.members where user_id=p_user and excluded)
 or exists(select 1 from public.fraud_flags where user_id=p_user and severity='high')
 or exists(select 1 from auth.users u where u.id=p_user and
  (coalesce(to_jsonb(u)->'raw_app_meta_data'->>'is_test','false')='true' or (coalesce(to_jsonb(u)->>'banned_until','')<>'' and nullif(to_jsonb(u)->>'banned_until','')::timestamptz>now())));
$$;
-- Attribution is first server ledger recording time, never an untrusted callback timestamp.
-- Pending rows confirmed later keep created_at and therefore their original period.
create function weekly_rewards.earnings(p_user uuid,p_start timestamptz,p_end timestamptz,p_providers jsonb)
returns table(confirmed bigint,pending bigint) language sql stable set search_path='' as $$
 select coalesce(sum(l.amount_cents) filter(where l.status='confirmed'),0)::bigint,
 coalesce(sum(l.amount_cents) filter(where l.status='pending'),0)::bigint
 from (select distinct on(provider,provider_transaction_id) * from public.ledger_transactions
 where user_id=p_user and type in('survey_reward','offer_reward') and amount_cents>0
 order by provider,provider_transaction_id,created_at,id) l
 where l.user_id=p_user and l.created_at>=p_start and l.created_at<p_end
 and l.type in('survey_reward','offer_reward') and l.amount_cents>0
 and l.provider_transaction_id is not null and length(l.provider_transaction_id)>0
 and p_providers ? l.provider and l.status in('confirmed','pending')
 and not (l.metadata @> '{"test":true}' or l.metadata @> '{"is_test":true}' or l.metadata @> '{"sandbox":true}' or l.metadata @> '{"demo":true}')
 and not exists(select 1 from public.ledger_transactions r where r.user_id=l.user_id
 and r.provider=l.provider and r.provider_transaction_id=l.provider_transaction_id and r.type='reversal');
$$;
create function weekly_rewards.sync(p_user uuid) returns void language plpgsql set search_path='' as $$
declare e record; amounts record; n int; begin
 for e in select x.*,p.starts_at,p.ends_at,p.cutoff_at,p.settings from weekly_rewards.entries x
 join weekly_rewards.periods p on p.id=x.period_id where x.user_id=p_user for update of x loop
 select * into amounts from weekly_rewards.earnings(p_user,e.starts_at,least(e.ends_at,coalesce(e.cutoff_at,e.ends_at)),e.settings->'providers');
 update weekly_rewards.entries set confirmed_cents=amounts.confirmed,pending_cents=amounts.pending where id=e.id;
 n:=least(amounts.confirmed/(e.settings->>'milestone_cents')::int,(e.settings->>'user_cap')::int)::int;
 insert into weekly_rewards.entitlements(entry_id,milestone) select e.id,generate_series(1,n) on conflict do nothing;
 update weekly_rewards.entitlements set disputed=true where entry_id=e.id and milestone>n and not honored;
 end loop;
end $$;
create function weekly_rewards.current_period() returns uuid language plpgsql set search_path='' as $$
declare c record; b record; pid uuid; begin
 select * into c from weekly_rewards.config where effective_at<=now() order by effective_at desc limit 1;
 if not found or not (c.settings->>'enabled')::boolean then return null; end if;
 select * into b from weekly_rewards.bounds(now(),c.settings->>'timezone');
 -- Do not enable a campaign midweek under unpublished retroactive rules.
 if c.effective_at>b.starts_at then return null; end if;
 insert into weekly_rewards.periods(starts_at,ends_at,settings) values(b.starts_at,b.ends_at,c.settings) on conflict do nothing;
 select id into pid from weekly_rewards.periods where starts_at=b.starts_at;
 return pid;
end $$;
create function weekly_rewards.board(p_period uuid,p_user uuid) returns jsonb language sql stable set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('name',q.public_name,'cents',q.confirmed,'milestones',q.milestones,'you',q.user_id=p_user,'rank',q.rank) order by q.rank),'[]'::jsonb) from (
 select m.public_name,e.user_id,n.confirmed,least(n.confirmed/(p.settings->>'milestone_cents')::int,(p.settings->>'user_cap')::int) milestones,
 row_number() over(order by n.confirmed desc,e.joined_at,e.id) rank
 from weekly_rewards.entries e join weekly_rewards.members m on m.user_id=e.user_id join weekly_rewards.periods p on p.id=e.period_id
 cross join lateral weekly_rewards.earnings(e.user_id,p.starts_at,least(p.ends_at,coalesce(p.cutoff_at,p.ends_at)),p.settings->'providers') n
 where e.period_id=p_period and m.leaderboard and not weekly_rewards.blocked(m.user_id) and (p.settings->>'leaderboard')::boolean
 order by n.confirmed desc,e.joined_at,e.id limit 50) q;
$$;
create function weekly_rewards.summary(p_user uuid) returns jsonb language plpgsql set search_path='' as $$
declare pid uuid; result jsonb; begin
 pid:=weekly_rewards.current_period(); perform weekly_rewards.sync(p_user);
 select jsonb_build_object('serverTime',now(),'period',(
 select jsonb_build_object('id',p.id,'start',p.starts_at,'end',p.ends_at,'settings',p.settings,'paused',p.cutoff_at is not null or (select paused_at is not null from weekly_rewards.control),
 'seats',least((p.settings->>'capacity')::int-(select count(*) from weekly_rewards.entries where period_id=p.id),
 (select count(*)/(p.settings->>'user_cap')::int from weekly_rewards.keys where period_id=p.id and entry_id is null and status='reserved' and region in('GLOBAL',(select country from public.profiles where id=p_user)))))
 from weekly_rewards.periods p where p.id=pid),
 'entries',coalesce((select jsonb_agg(to_jsonb(x)||jsonb_build_object('start',p.starts_at,'end',p.ends_at,'settings',p.settings,'entitlements',
 coalesce((select jsonb_agg(to_jsonb(t)||jsonb_build_object('claimed',exists(select 1 from weekly_rewards.allocations a where a.entitlement_id=t.id),
 'stock',exists(select 1 from weekly_rewards.keys k where k.entry_id=x.id and k.slot=t.milestone and k.status='reserved'))) from weekly_rewards.entitlements t where t.entry_id=x.id),'[]'::jsonb)) order by p.starts_at desc)
 from weekly_rewards.entries x join weekly_rewards.periods p on p.id=x.period_id where x.user_id=p_user),'[]'::jsonb),
 'collection',coalesce((select jsonb_agg(jsonb_build_object('id',a.id,'entitlement',t.id,'title',k.title,'appId',k.app_id,'artwork',k.artwork,'region',k.region,'instructions',k.instructions,'claimed',a.claimed_at,'week',p.starts_at,'milestone',t.milestone*(p.settings->>'milestone_cents')::int,'reported',a.reported_at is not null,'disputed',t.disputed) order by a.claimed_at desc)
 from weekly_rewards.allocations a join weekly_rewards.keys k on k.id=a.key_id join weekly_rewards.entitlements t on t.id=a.entitlement_id
 join weekly_rewards.entries e on e.id=t.entry_id join weekly_rewards.periods p on p.id=e.period_id where e.user_id=p_user),'[]'::jsonb),
 'member',coalesce((select to_jsonb(m)-'user_id'-'excluded' from weekly_rewards.members m where user_id=p_user),'{"leaderboard":false,"public_name":"Curious member"}'::jsonb),
 'blocked',weekly_rewards.blocked(p_user),
 'goals',coalesce((select jsonb_agg(to_jsonb(g)||jsonb_build_object('progress',
 (select confirmed from weekly_rewards.earnings(p_user,g.created_at,now(),'["cpx","timewall","theoremreach","offerwallgg","moneyrain"]')))) from weekly_rewards.goals g where user_id=p_user and not archived),'[]'::jsonb),
 'leaderboard',weekly_rewards.board(pid,p_user),
 'boards',coalesce((select jsonb_agg(jsonb_build_object('period',e.period_id,'rows',weekly_rewards.board(e.period_id,p_user))) from weekly_rewards.entries e where e.user_id=p_user),'[]'::jsonb),
 'pool',coalesce((select jsonb_agg(q) from (select distinct title,app_id,artwork,region from weekly_rewards.keys where period_id=pid and status='reserved' and (region='GLOBAL' or entry_id in(select id from weekly_rewards.entries where user_id=p_user))) q),'[]'::jsonb)) into result;
 return result;
end $$;

-- Only this narrowly granted facade is exposed through PostgREST. The Next route
-- verifies the session/administrator and passes its server-derived user id.
create function public.weekly_rewards_api(p_user uuid,p_action text,p_data jsonb default '{}',p_admin boolean default false)
returns jsonb language plpgsql security definer set search_path='' as $$
#variable_conflict use_column
declare p weekly_rewards.periods; e weekly_rewards.entries; k weekly_rewards.keys; t weekly_rewards.entitlements;
 a weekly_rewards.allocations; old_key weekly_rewards.keys; c jsonb; b record; x jsonb; pid uuid; eid uuid; i int; hits int; total bigint; res jsonb; begin
 -- Serialize all mutations for the campaign. Small initial capacity; explicit lock order
 -- prevents cross-user claims/import/funding races. No financial tables are locked/written.
 perform pg_advisory_xact_lock(6482947201::bigint);
 if p_user is null and p_action<>'public' then raise exception 'authentication_required'; end if;
 if p_action='public' then
 pid:=weekly_rewards.current_period();
 select * into p from weekly_rewards.periods where id=pid;
 if not found or p.cutoff_at is not null or (select paused_at is not null from weekly_rewards.control) then return null; end if;
 select count(*) into total from weekly_rewards.keys where period_id=pid and status='reserved' and entry_id is null and region='GLOBAL';
 if total<(p.settings->>'user_cap')::int or (select count(*) from weekly_rewards.entries where period_id=pid)>=(p.settings->>'capacity')::int then return null; end if;
 return jsonb_build_object('milestone',p.settings->'milestone_cents','cap',p.settings->'user_cap','terms',p.settings->'terms');
 end if;
 insert into weekly_rewards.limits(bucket,starts_at,hits) values(p_user::text||':'||p_action||case when p_action='guard' then ':'||coalesce(p_data->>'action','unknown') else '' end,now(),1)
 on conflict(bucket) do update set hits=case when weekly_rewards.limits.starts_at<now()-interval '1 minute' then 1 else weekly_rewards.limits.hits+1 end,
 starts_at=case when weekly_rewards.limits.starts_at<now()-interval '1 minute' then now() else weekly_rewards.limits.starts_at end returning limits.hits into hits;
 if hits>(case when p_action='summary' then 120 else 30 end) then return jsonb_build_object('error','rate_limited'); end if;
 if p_action='guard' then return jsonb_build_object('ok',true); end if;
 if p_action='summary' then return weekly_rewards.summary(p_user); end if;
 if p_action like 'admin_%' then
 if not p_admin then raise exception 'not_authorized'; end if;
 if p_action='admin_overview' then
 return jsonb_build_object('config',(select to_jsonb(q) from(select * from weekly_rewards.config order by effective_at desc limit 1)q),
 'paused',(select paused_at is not null from weekly_rewards.control),'inventory',coalesce((select jsonb_agg(q) from(
 select id,title,app_id,artwork,region,cost_cents,source,batch,status,period_id,entry_id,created_at from weekly_rewards.keys order by created_at desc limit 500)q),'[]'::jsonb),
 'counts',(select jsonb_object_agg(status,n) from(select status,count(*) n from weekly_rewards.keys group by status)q),
 'cost',(select coalesce(sum(cost_cents),0) from weekly_rewards.keys),
 'periods',coalesce((select jsonb_agg(to_jsonb(q)||jsonb_build_object('issued_cost_cents',(select coalesce(sum(k.cost_cents),0) from weekly_rewards.allocations a join weekly_rewards.keys k on k.id=a.key_id join weekly_rewards.entitlements t on t.id=a.entitlement_id join weekly_rewards.entries e on e.id=t.entry_id where e.period_id=q.id),'remaining_places',least((q.settings->>'capacity')::int-(select count(*) from weekly_rewards.entries where period_id=q.id),(select count(*)/(q.settings->>'user_cap')::int from weekly_rewards.keys where period_id=q.id and entry_id is null and status='reserved' and region='GLOBAL')),'participants',(select count(*) from weekly_rewards.entries where period_id=q.id),'outstanding',(select count(*) from weekly_rewards.entitlements t join weekly_rewards.entries e on e.id=t.entry_id where e.period_id=q.id and not exists(select 1 from weekly_rewards.allocations a where a.entitlement_id=t.id)))) from(select * from weekly_rewards.periods order by starts_at desc limit 52)q),'[]'::jsonb),
 'entries',coalesce((select jsonb_agg(q) from(select * from weekly_rewards.entries order by joined_at desc limit 500)q),'[]'::jsonb),
 'disputes',coalesce((select jsonb_agg(q) from(select t.id,t.entry_id,t.milestone,t.disputed,t.honored from weekly_rewards.entitlements t where disputed order by earned_at desc limit 100)q),'[]'::jsonb),
 'reports',coalesce((select jsonb_agg(to_jsonb(q)-'key_id') from(select * from weekly_rewards.allocations where reported_at is not null order by reported_at desc limit 100)q),'[]'::jsonb),
 'audit',coalesce((select jsonb_agg(q) from(select * from weekly_rewards.audit order by id desc limit 100)q),'[]'::jsonb));
 elsif p_action='admin_config' then
 c:=p_data->'settings';
 if not exists(select 1 from pg_timezone_names where name=c->>'timezone') then raise exception 'invalid_timezone'; end if;
 select * into b from weekly_rewards.bounds(now(),coalesce((select settings->>'timezone' from weekly_rewards.config where effective_at<=now() order by effective_at desc limit 1),'Europe/Prague'));
 -- A single immutable timezone avoids overlaps/gaps in already funded campaigns.
 if exists(select 1 from weekly_rewards.config where settings->>'timezone'<>c->>'timezone') then raise exception 'timezone_locked_after_configuration'; end if;
 if (p_data->>'effective_at')::timestamptz<b.ends_at then raise exception 'next_period_only'; end if;
 if (p_data->>'effective_at')::timestamptz<>(select starts_at from weekly_rewards.bounds((p_data->>'effective_at')::timestamptz,c->>'timezone')) then raise exception 'monday_required'; end if;
 insert into weekly_rewards.config(effective_at,settings,actor) values((p_data->>'effective_at')::timestamptz,c,p_user::text);
 elsif p_action='admin_pause' then
 update weekly_rewards.control set paused_at=coalesce(paused_at,now());
 update weekly_rewards.periods set cutoff_at=coalesce(cutoff_at,now()) where ends_at>now() and starts_at<=now();
 elsif p_action='admin_resume' then
 pid:=weekly_rewards.current_period();
 if pid is null or exists(select 1 from weekly_rewards.periods where id=pid and cutoff_at is not null) then raise exception 'resume_next_period'; end if;
 update weekly_rewards.control set paused_at=null;
 elsif p_action='admin_import_preview' then
 if exists(select 1 from weekly_rewards.keys where fingerprint in(select value->>'fingerprint' from jsonb_array_elements(p_data->'keys'))) then raise exception 'duplicate_keys'; end if;
 return jsonb_build_object('ok',true);
 elsif p_action='admin_import' then
 for x in select value from jsonb_array_elements(p_data->'keys') loop
 insert into weekly_rewards.keys(fingerprint,encrypted_key,title,app_id,artwork,region,instructions,cost_cents,source,batch)
 values(x->>'fingerprint',x->>'encrypted_key',x->>'title',nullif(x->>'app_id','')::int,nullif(x->>'artwork',''),x->>'region',x->>'instructions',(x->>'cost_cents')::int,x->>'source',x->>'batch');
 end loop;
 elsif p_action='admin_fund' then
 -- Fund the current or a configured future calendar week, never historical weeks.
 select * into b from weekly_rewards.bounds((p_data->>'week')::timestamptz,coalesce((select settings->>'timezone' from weekly_rewards.config order by effective_at desc limit 1),'Europe/Prague'));
 if b.ends_at<=now() then raise exception 'past_period'; end if;
 select settings into c from weekly_rewards.config where effective_at<=b.starts_at order by effective_at desc limit 1;
 if c is null or not (c->>'enabled')::boolean then raise exception 'campaign_disabled'; end if;
 insert into weekly_rewards.periods(starts_at,ends_at,settings) values(b.starts_at,b.ends_at,c) on conflict do nothing;
 select * into p from weekly_rewards.periods where starts_at=b.starts_at for update;
 for x in select value from jsonb_array_elements(p_data->'ids') loop
 select * into k from weekly_rewards.keys where id=(x#>>'{}')::uuid for update;
 if not found or k.status<>'available' or k.period_id is not null then raise exception 'key_unavailable'; end if;
 if p.funded_cost_cents+k.cost_cents>(p.settings->>'budget_cents')::bigint then raise exception 'budget_exceeded'; end if;
 update weekly_rewards.keys set status='reserved',period_id=p.id where id=k.id;
 p.funded_cost_cents:=p.funded_cost_cents+k.cost_cents;
 end loop;
 update weekly_rewards.periods set funded_cost_cents=p.funded_cost_cents where id=p.id;
 elsif p_action='admin_reconcile' then
 perform weekly_rewards.sync((select user_id from weekly_rewards.entries where id=(p_data->>'entry')::uuid));
 select * into e from weekly_rewards.entries where id=(p_data->>'entry')::uuid for update;
 if not found or (p_data->>'cents')::bigint>e.confirmed_cents or length(p_data->>'note')<10 then raise exception 'invalid_reconciliation'; end if;
 update weekly_rewards.entries set reconciled_cents=(p_data->>'cents')::bigint,released=true where id=e.id;
 elsif p_action='admin_review' then
 select * into t from weekly_rewards.entitlements where id=(p_data->>'id')::uuid for update;
 if not found or length(p_data->>'note')<10 then raise exception 'invalid_review'; end if;
 if (p_data->>'honor')::boolean then update weekly_rewards.entitlements set disputed=false,honored=true where id=t.id; end if;
 elsif p_action='admin_reserved_replace' then
 select * into old_key from weekly_rewards.keys where id=(p_data->>'id')::uuid and status='reserved' for update;
 if not found or length(p_data->>'note')<10 then raise exception 'reserved_key_required'; end if;
 select * into p from weekly_rewards.periods where id=old_key.period_id for update;
 select * into e from weekly_rewards.entries where id=old_key.entry_id;
 select * into k from weekly_rewards.keys where id=(p_data->>'key')::uuid and status='available' and period_id is null
 and region in('GLOBAL',coalesce(e.country,old_key.region)) for update;
 if not found then raise exception 'replacement_unavailable'; end if;
 if p.funded_cost_cents+k.cost_cents>(p.settings->>'budget_cents')::bigint then raise exception 'budget_exceeded'; end if;
 update weekly_rewards.keys set status='quarantined',entry_id=null,slot=null where id=old_key.id;
 update weekly_rewards.keys set status='reserved',period_id=old_key.period_id,entry_id=old_key.entry_id,slot=old_key.slot where id=k.id;
 update weekly_rewards.periods set funded_cost_cents=funded_cost_cents+k.cost_cents where id=p.id;
 elsif p_action='admin_key' then
 select * into k from weekly_rewards.keys where id=(p_data->>'id')::uuid for update;
 if not found or k.status='assigned' or k.entry_id is not null then raise exception 'reserved_or_issued_key'; end if;
 -- Disabling funded stock would remove an advertised promise. Only quarantine with
 -- explicit replacement before reuse; funded stock is immutable in this operation.
 if k.period_id is not null then raise exception 'funded_key_requires_replacement'; end if;
 update weekly_rewards.keys set status=p_data->>'status' where id=k.id;
 elsif p_action='admin_exclude' then
 insert into weekly_rewards.members(user_id,excluded) values((p_data->>'user')::uuid,(p_data->>'excluded')::boolean)
 on conflict(user_id) do update set excluded=excluded.excluded;
 elsif p_action='admin_replace' then
 select * into a from weekly_rewards.allocations where id=(p_data->>'allocation')::uuid for update;
 if not found or a.reported_at is null or a.resolution is not null then raise exception 'report_required'; end if;
 select * into e from weekly_rewards.entries where id=(select entry_id from weekly_rewards.entitlements where id=a.entitlement_id);
 select * into k from weekly_rewards.keys where id=(p_data->>'key')::uuid and status='available' and period_id is null and region in('GLOBAL',e.country) for update;
 if not found or length(p_data->>'note')<10 then raise exception 'replacement_unavailable'; end if;
 -- Replacement cost consumes the original campaign budget too.
 select * into p from weekly_rewards.periods where id=e.period_id for update;
 if p.funded_cost_cents+k.cost_cents>(p.settings->>'budget_cents')::bigint then raise exception 'budget_exceeded'; end if;
 update weekly_rewards.periods set funded_cost_cents=funded_cost_cents+k.cost_cents where id=p.id;
 update weekly_rewards.keys set status='quarantined' where id=a.key_id;
 update weekly_rewards.keys set status='assigned',period_id=p.id where id=k.id;
 insert into weekly_rewards.allocations(entitlement_id,key_id,replaces) values(a.entitlement_id,k.id,a.id);
 update weekly_rewards.allocations set resolution=p_data->>'note' where id=a.id;
 else raise exception 'unknown_action'; end if;
 -- Import audit deliberately omits ciphertext and fingerprints.
 insert into weekly_rewards.audit(actor,action,object_id,details) values(p_user::text,p_action,null,
 case when p_action='admin_import' then jsonb_build_object('count',jsonb_array_length(p_data->'keys')) else p_data end);
 return jsonb_build_object('ok',true);
 end if;
 if p_action='join' then
 if weekly_rewards.blocked(p_user) then raise exception 'account_review'; end if;
 pid:=weekly_rewards.current_period(); select * into p from weekly_rewards.periods where id=pid for update;
 if not found or p.cutoff_at is not null or (select paused_at is not null from weekly_rewards.control) then raise exception 'campaign_paused'; end if;
 if exists(select 1 from weekly_rewards.entries where user_id=p_user and period_id=pid) then return weekly_rewards.summary(p_user); end if;
 if (select count(*) from weekly_rewards.entries where period_id=pid)>=(p.settings->>'capacity')::int then raise exception 'capacity_reached'; end if;
 if p_data->>'terms' is distinct from p.settings->>'terms' then raise exception 'accept_current_terms'; end if;
 if (select count(*) from weekly_rewards.keys where period_id=pid and entry_id is null and status='reserved' and region in('GLOBAL',(select country from public.profiles where id=p_user)))<(p.settings->>'user_cap')::int then raise exception 'awaiting_stock'; end if;
 insert into weekly_rewards.entries(user_id,period_id,country) select p_user,pid,country from public.profiles where id=p_user returning id into eid;
 for i in 1..(p.settings->>'user_cap')::int loop
 select * into k from weekly_rewards.keys where period_id=pid and entry_id is null and status='reserved' and region in('GLOBAL',(select country from public.profiles where id=p_user))
 order by exists(select 1 from weekly_rewards.allocations a join weekly_rewards.keys old on old.id=a.key_id join weekly_rewards.entitlements t on t.id=a.entitlement_id join weekly_rewards.entries e on e.id=t.entry_id where e.user_id=p_user and (old.app_id=weekly_rewards.keys.app_id or old.title=weekly_rewards.keys.title)),
 exists(select 1 from weekly_rewards.keys own where own.entry_id=eid and (own.app_id=weekly_rewards.keys.app_id or own.title=weekly_rewards.keys.title)), weekly_rewards.keys.created_at,weekly_rewards.keys.id limit 1 for update;
 update weekly_rewards.keys set entry_id=eid,slot=i where id=k.id;
 end loop;
 insert into weekly_rewards.audit(actor,action,object_id,details) values(p_user::text,'join',eid::text,jsonb_build_object('terms',p.settings->>'terms'));
 return weekly_rewards.summary(p_user);
 elsif p_action='claim' then
 perform weekly_rewards.sync(p_user);
 select * into t from weekly_rewards.entitlements where id=(p_data->>'id')::uuid for update;
 select * into e from weekly_rewards.entries where id=t.entry_id and user_id=p_user;
 if not found then raise exception 'not_found'; end if;
 select * into a from weekly_rewards.allocations where entitlement_id=t.id and replaces is null;
 if found then return jsonb_build_object('allocation',a.id); end if;
 select * into p from weekly_rewards.periods where id=e.period_id;
 if t.disputed or weekly_rewards.blocked(p_user) then raise exception 'account_review'; end if;
 if (p.settings->>'require_settlement')::boolean and e.reconciled_cents<t.milestone*(p.settings->>'milestone_cents')::int then raise exception 'awaiting_reconciliation'; end if;
 if p.settings->>'fulfillment'='manual' and not e.released then raise exception 'awaiting_release'; end if;
 select * into k from weekly_rewards.keys where entry_id=e.id and slot=t.milestone and status='reserved' for update;
 if not found then raise exception 'awaiting_stock'; end if;
 insert into weekly_rewards.allocations(entitlement_id,key_id) values(t.id,k.id) returning * into a;
 update weekly_rewards.keys set status='assigned' where id=k.id;
 insert into weekly_rewards.audit(actor,action,object_id) values(p_user::text,'claim',a.id::text);
 return jsonb_build_object('allocation',a.id);
 elsif p_action='reveal' then
 select k.* into k from weekly_rewards.keys k join weekly_rewards.allocations a on a.key_id=k.id join weekly_rewards.entitlements t on t.id=a.entitlement_id join weekly_rewards.entries e on e.id=t.entry_id
 where a.id=(p_data->>'id')::uuid and e.user_id=p_user;
 if not found then raise exception 'not_found'; end if;
 insert into weekly_rewards.audit(actor,action,object_id) values(p_user::text,'reveal',p_data->>'id');
 return jsonb_build_object('encrypted_key',k.encrypted_key);
 elsif p_action='report' then
 update weekly_rewards.allocations a set reported_at=coalesce(reported_at,now()),report=p_data->>'note'
 from weekly_rewards.entitlements t join weekly_rewards.entries e on e.id=t.entry_id
 where a.id=(p_data->>'id')::uuid and a.entitlement_id=t.id and e.user_id=p_user and length(p_data->>'note') between 10 and 1000;
 if not found then raise exception 'not_found'; end if;
 elsif p_action='member' then
 insert into weekly_rewards.members(user_id,public_name,leaderboard) values(p_user,p_data->>'name',(p_data->>'leaderboard')::boolean)
 on conflict(user_id) do update set public_name=excluded.public_name,leaderboard=excluded.leaderboard;
 elsif p_action='goal' then
 if (select count(*) from weekly_rewards.goals where user_id=p_user and not archived)>=10 then raise exception 'goal_limit'; end if;
 insert into weekly_rewards.goals(user_id,name,target_cents,icon) values(p_user,p_data->>'name',(p_data->>'target')::int,p_data->>'icon');
 elsif p_action='archive_goal' then update weekly_rewards.goals set archived=true where id=(p_data->>'id')::uuid and user_id=p_user;
 else raise exception 'unknown_action'; end if;
 return weekly_rewards.summary(p_user);
end $$;
revoke all on all functions in schema weekly_rewards from public,anon,authenticated;
revoke all on function public.weekly_rewards_api(uuid,text,jsonb,boolean) from public,anon,authenticated;
grant execute on function public.weekly_rewards_api(uuid,text,jsonb,boolean) to service_role;
comment on schema weekly_rewards is 'Additive loyalty program. No ledger mutations. Inventory reservation retained for late confirmations; no automatic deletion.';
commit;
