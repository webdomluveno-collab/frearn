# Disable service configuration only in the child process. Never modifies environment files.
import os,re,subprocess,sys
from pathlib import Path
root=Path(__file__).resolve().parents[2]
env=os.environ.copy()
# Clear configuration in the subprocess only; no environment files are changed.
for f in root.glob('.env*'):
 if f.is_file():
  for line in f.read_text().splitlines():
   match=re.match(r'(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=',line)
   if match:env[match.group(1)]=''
for key in list(env):
 if any(s in key for s in ['SUPABASE','SERVICE_ROLE','CALLBACK','POSTBACK','TOKEN','SECRET','_ENABLED','_API_KEY']):env[key]=''
env['NEXT_TELEMETRY_DISABLED']='1'
env['NEXT_PUBLIC_SITE_URL']='http://127.0.0.1:3107'
env['NEXT_PUBLIC_SUPPORT_EMAIL']='support@example.invalid'
sys.exit(subprocess.call(sys.argv[1:],cwd=root,env=env))
