"""Synthetic, loopback-only PostgreSQL race tests. Never connects to Supabase.
Usage: python3 scripts/qa/grand-opening-concurrency.py /absolute/path/to/psql /output/directory
Requires local trust-auth PostgreSQL at 127.0.0.1:55439 and existing anon/authenticated/service_role roles.
Creates a fresh flex_fulfillment_qa_<pid> database; retains it for inspection. No real money, keys or messages.
"""
import subprocess,time,json,pathlib,re,os,sys,hashlib
root=pathlib.Path(__file__).resolve().parents[2];out=pathlib.Path(sys.argv[2]);out.mkdir(parents=True,exist_ok=True)
base=[sys.argv[1],'-h','127.0.0.1','-p','55439','-U',os.environ.get('USER','macpro'),'-v','ON_ERROR_STOP=1','-At']
name='flex_fulfillment_qa_'+str(os.getpid());subprocess.run(base+['-d','postgres','-c','create database '+name],check=True,capture_output=True)
psql=base+['-d',name]
def run(sql):return subprocess.check_output(psql+['-c',sql],text=True,stderr=subprocess.PIPE).strip()
def file_sql(sql):
 p=out/'local-fixture.sql';p.write_text(sql);subprocess.run(psql+['-f',str(p)],check=True,capture_output=True,text=True)
def read(f):return re.sub(r'\bnow\(\)','public.qa_now()',(root/f).read_text())
u='90dddddd-1111-4444-8888-000000000001';v='90dddddd-1111-4444-8888-000000000002'
file_sql("""create function public.qa_now() returns timestamptz language sql stable as $$select coalesce(nullif(current_setting('qa.clock',true),''),'2026-12-09T12:00Z')::timestamptz$$;
create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,banned_until timestamptz,raw_app_meta_data jsonb,raw_user_meta_data jsonb);create function auth.uid() returns uuid language sql as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
"""+''.join(read(f) for f in ['database/schema.sql','database/migrations/002_cpx_provider.sql','database/migrations/004_fix_reversal_unique_index.sql','database/migrations/021_weekly_rewards.sql']))
protected="""select md5(coalesce(string_agg(pg_get_functiondef(p.oid),E'\n' order by p.oid),'')) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in('public','auth') and p.proname not in('weekly_rewards_api','announcements_api')"""
columns="select md5(coalesce(string_agg(row_to_json(c)::text,'' order by table_name,ordinal_position),'')) from information_schema.columns c where table_schema in('auth','public')"
policies="select md5(coalesce(string_agg(row_to_json(p)::text,'' order by schemaname,tablename,policyname),'')) from pg_policies p where schemaname in('auth','public')"
before=run(protected);before_columns=run(columns);before_policies=run(policies)
file_sql(read('database/migrations/022_grand_opening.sql'))
assert run(protected)==before,'Existing non-rewards functions changed'
assert run(columns)==before_columns,'Existing auth/public columns changed'
assert run(policies)==before_policies,'Existing auth/public RLS policies changed'

file_sql(read('database/migrations/024_flexible_fulfillment.sql'))
assert run(protected)==before
assert run(columns)==before_columns
assert run(policies)==before_policies
rules={'fulfillment_model':'flexible','enabled':True,'timezone':'Europe/Prague','milestone_cents':500,'user_cap':1,'capacity':1,'budget_cents':0,'providers':['cpx'],'require_settlement':True,'fulfillment':'manual','leaderboard':False,'terms':'Synthetic flexible campaign. Eligibility verification and replenishment may take additional time.'}
setup={'intro':rules,'regular':{**rules,'milestone_cents':1000,'user_cap':4}}
run(f"insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values('{u}','qa-one@example.invalid',public.qa_now(),'{{\"country\":\"CZ\"}}'),('{v}','qa-two@example.invalid',public.qa_now(),'{{\"country\":\"CZ\"}}');select public.weekly_rewards_api('{u}','admin_launch_setup','{json.dumps(setup)}',true)")
intro=run('select intro_id from weekly_rewards.launches');regular=run('select regular_id from weekly_rewards.launches')
for period,budget in [(intro,100),(regular,400)]:
 run(f"select public.weekly_rewards_api('{u}','admin_flex_funding','{json.dumps({'period':period,'budget_cents':budget,'unit_cost_cents':100})}',true)")
run(f"insert into weekly_rewards.keys(fingerprint,encrypted_key,title,region,instructions,cost_cents,source,batch) values('initial','NOT_REAL_KEY','Synthetic fixture','GLOBAL','Synthetic local only',100,'synthetic','qa');select public.weekly_rewards_api('{u}','admin_launch_approve','{{\"confirmation\":\"APPROVE FUNDED GRAND OPENING\"}}',true);delete from weekly_rewards.keys;")
def race(name,sql1,sql2,expected_second,clock='2026-12-11T12:00Z'):
 a=subprocess.Popen(psql+['-c',f"set qa.clock='{clock}';set application_name='{name}-a';begin;{sql1};select pg_sleep(2);commit;"],text=True,stdout=subprocess.PIPE,stderr=subprocess.PIPE)
 time.sleep(.25)
 b=subprocess.Popen(psql+['-c',f"set qa.clock='{clock}';set application_name='{name}-b';{sql2}"],text=True,stdout=subprocess.PIPE,stderr=subprocess.PIPE)
 time.sleep(.5);assert run(f"select count(*) from pg_stat_activity where application_name='{name}-b' and wait_event_type='Lock' and wait_event='advisory'")=='1','Missing genuine concurrent lock wait'
 av,ae=a.communicate(timeout=10);bv,be=b.communicate(timeout=10);assert a.returncode==0,ae;assert (b.returncode==0)==expected_second,be
 return {'name':name,'verified_concurrent_lock_wait':True,'first':av,'second':bv,'second_error':be}
join=lambda who:f"select public.weekly_rewards_api('{who}','join','{json.dumps({'terms':rules['terms']})}')->'entries'"

results=[race('liability-headroom',join(u),join(v),False)]
assert 'campaign_paused' in results[0]['second_error'];assert run('select count(*) from weekly_rewards.entries')=='1'
assert run('select count(*) from weekly_rewards.keys')=='0'
run(f"set qa.clock='2026-12-11T12:00Z';insert into ledger_transactions(user_id,type,status,amount_cents,idempotency_key,provider,provider_transaction_id,created_at) values('{u}','survey_reward','confirmed',500,'synthetic','cpx','synthetic','2026-12-11T01:00Z');select weekly_rewards.sync('{u}');select public.weekly_rewards_api('{u}','admin_reconcile',jsonb_build_object('entry',(select id from weekly_rewards.entries),'cents',500,'note','Synthetic local statement only'),true);")
ledger=run("select md5(string_agg(row_to_json(t)::text,'' order by id)) from ledger_transactions t")
assert run('select count(*) from weekly_rewards.entitlements')=='1'
assert run('select count(*) from weekly_rewards.allocations')=='0'
run("insert into weekly_rewards.keys(fingerprint,encrypted_key,title,region,instructions,cost_cents,source,batch) values('replenished','NOT_REAL_KEY','Synthetic replenished game','GLOBAL','Synthetic local only',100,'synthetic','qa');")
claim=f"select public.weekly_rewards_api('{u}','claim',jsonb_build_object('id',(select id from weekly_rewards.entitlements where milestone=1)))->>'allocation'"
results.append(race('same-earned-reward',claim,claim,True));assert run('select count(*) from weekly_rewards.allocations')=='1'
assert re.findall(r'[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}',results[-1]['first'])[-1]==re.findall(r'[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}',results[-1]['second'])[-1]
assert run("select md5(string_agg(row_to_json(t)::text,'' order by id)) from ledger_transactions t")==ledger
assert run("select has_table_privilege('authenticated','weekly_rewards.flex_funding','select')")=='f'
assert run("select has_function_privilege('service_role','weekly_rewards.api_v2(uuid,text,jsonb,boolean)','execute')")=='f'
assert run(protected)==before;assert run(columns)==before_columns;assert run(policies)==before_policies
(out/'flexible-concurrency.json').write_text(json.dumps({'passed':True,'database':name,'real_keys':0,'messages_sent':0,'protected_functions_unchanged':True,'auth_public_columns_unchanged':True,'auth_public_rls_policies_unchanged':True,'ledger_unchanged':True,'races':results},indent=2))
print('PASS: genuinely overlapping private budget admission and repeated claim; zero-stock enrollment and persistent entitlement; existing ledger, functions, columns and RLS unchanged. Synthetic local data only.')
