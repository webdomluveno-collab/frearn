"""Synthetic, loopback-only PostgreSQL race tests. Never connects to Supabase.
Usage: python3 scripts/qa/grand-opening-concurrency.py /absolute/path/to/psql /output/directory
Requires local trust-auth PostgreSQL at 127.0.0.1:55439 and existing anon/authenticated/service_role roles.
Creates a fresh grand_opening_qa_<pid> database; retains it for inspection. No real money, keys or messages.
"""
import subprocess,time,json,pathlib,re,os,sys,hashlib
root=pathlib.Path(__file__).resolve().parents[2];out=pathlib.Path(sys.argv[2]);out.mkdir(parents=True,exist_ok=True)
base=[sys.argv[1],'-h','127.0.0.1','-p','55439','-U',os.environ.get('USER','macpro'),'-v','ON_ERROR_STOP=1','-At']
name='grand_opening_qa_'+str(os.getpid());subprocess.run(base+['-d','postgres','-c','create database '+name],check=True,capture_output=True)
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
rules={'enabled':True,'timezone':'Europe/Prague','milestone_cents':500,'user_cap':1,'capacity':1,'budget_cents':1000,'providers':['cpx'],'require_settlement':True,'fulfillment':'manual','leaderboard':False,'terms':'Synthetic local campaign terms, reserved stock and financial reconciliation required.'}
setup={'intro':rules,'regular':{**rules,'milestone_cents':1000,'user_cap':2}}
run(f"insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values('{u}','qa-one@example.invalid',public.qa_now(),'{{\"country\":\"CZ\"}}'),('{v}','qa-two@example.invalid',public.qa_now(),'{{\"country\":\"CZ\"}}');select public.weekly_rewards_api('{u}','admin_launch_setup','{json.dumps(setup)}',true)")
run(f"insert into weekly_rewards.keys(fingerprint,encrypted_key,title,region,instructions,cost_cents,source,batch) select 'qa-'||n,'NOT_REAL_KEY','Synthetic game '||n,'GLOBAL','Not a real game or key',100,'synthetic','qa' from generate_series(1,4)n;select public.weekly_rewards_api('{u}','admin_launch_fund',jsonb_build_object('period',(select intro_id from weekly_rewards.launches),'ids',jsonb_build_array((select id from weekly_rewards.keys where fingerprint='qa-1'))),true);select public.weekly_rewards_api('{u}','admin_launch_fund',jsonb_build_object('period',(select regular_id from weekly_rewards.launches),'ids',(select jsonb_agg(id) from weekly_rewards.keys where fingerprint in('qa-2','qa-3'))),true);select public.weekly_rewards_api('{u}','admin_launch_backups',jsonb_build_object('ids',jsonb_build_array((select id from weekly_rewards.keys where fingerprint='qa-4'))),true);select public.weekly_rewards_api('{u}','admin_launch_approve','{{\"confirmation\":\"APPROVE FUNDED GRAND OPENING\"}}',true)")
def race(name,sql1,sql2,expected_second,clock='2026-12-11T12:00Z'):
 a=subprocess.Popen(psql+['-c',f"set qa.clock='{clock}';set application_name='{name}-a';begin;{sql1};select pg_sleep(2);commit;"],text=True,stdout=subprocess.PIPE,stderr=subprocess.PIPE)
 time.sleep(.25)
 b=subprocess.Popen(psql+['-c',f"set qa.clock='{clock}';set application_name='{name}-b';{sql2}"],text=True,stdout=subprocess.PIPE,stderr=subprocess.PIPE)
 time.sleep(.5);assert run(f"select count(*) from pg_stat_activity where application_name='{name}-b' and wait_event_type='Lock' and wait_event='advisory'")=='1','Missing genuine concurrent lock wait'
 av,ae=a.communicate(timeout=10);bv,be=b.communicate(timeout=10);assert a.returncode==0,ae;assert (b.returncode==0)==expected_second,be
 return {'name':name,'verified_concurrent_lock_wait':True,'first':av,'second':bv,'second_error':be}
join=lambda who:f"select public.weekly_rewards_api('{who}','join','{json.dumps({'terms':rules['terms']})}')->'entries'"
results=[race('intro-last-seat',join(u),join(v),False)]
assert 'capacity_reached' in results[0]['second_error'];assert run('select count(*) from weekly_rewards.entries')=='1'
run(f"insert into ledger_transactions(user_id,type,status,amount_cents,idempotency_key,provider,provider_transaction_id,created_at) values('{u}','survey_reward','confirmed',500,'synthetic','cpx','synthetic','2026-12-11T01:00Z');select weekly_rewards.sync('{u}');select public.weekly_rewards_api('{u}','admin_reconcile',jsonb_build_object('entry',(select id from weekly_rewards.entries),'cents',500,'note','Synthetic local statement only'),true);")
ledger=run('select md5(string_agg(row_to_json(t)::text,\'\' order by id)) from ledger_transactions t')
claim=f"select public.weekly_rewards_api('{u}','claim',jsonb_build_object('id',(select id from weekly_rewards.entitlements where milestone=1)))->>'allocation'"
results.append(race('same-intro-entitlement',claim,claim,True));assert run('select count(*) from weekly_rewards.allocations')=='1'
assert re.findall(r'[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}',results[-1]['first'])[-1]==re.findall(r'[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}',results[-1]['second'])[-1]
assert run('select md5(string_agg(row_to_json(t)::text,\'\' order by id)) from ledger_transactions t')==ledger
assert run("select has_table_privilege('authenticated','weekly_rewards.keys','select')")=='f'
assert run("select has_function_privilege('service_role','weekly_rewards.api_v1(uuid,text,jsonb,boolean)','execute')")=='f'
try:run(f"select public.weekly_rewards_api('{v}','reveal',jsonb_build_object('id',(select id from weekly_rewards.allocations)))")
except subprocess.CalledProcessError:pass
else:raise AssertionError('Cross-user inventory reveal allowed')
(out/'postgres-concurrency.json').write_text(json.dumps({'passed':True,'database':name,'real_keys':0,'messages_sent':0,'protected_functions_unchanged':True,'auth_public_columns_unchanged':True,'auth_public_rls_policies_unchanged':True,'ledger_unchanged':True,'races':results},indent=2))
print('PASS: real PostgreSQL overlap; last introductory place, repeated claim, campaign permissions; financial ledger and unrelated functions unchanged. No real keys, money or delivery.')
