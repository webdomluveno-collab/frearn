# Bind only to loopback. Serve synthetic component captures, never a production route.
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
import re,urllib.parse,mimetypes,os
root=Path(__file__).resolve().parents[2];fixtures=Path(os.environ.get('FREEARN_QA_DIR','/tmp/freearn-v2/fixtures'))
class Handler(BaseHTTPRequestHandler):
 def do_GET(self):
  path=urllib.parse.unquote(urllib.parse.urlparse(self.path).path)
  content=None;mime='text/html'
  if path.startswith('/_next/static/') and '..' not in Path(path).parts:
   f=root/'.next'/path.removeprefix('/_next/');content=f.read_bytes() if f.is_file() else None;mime=mimetypes.guess_type(str(f))[0] or 'application/octet-stream'
  elif path.startswith('/brand/') or path=='/_next/image':
   source=urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query).get('url',[''])[0] if path=='/_next/image' else path
   f=(root/'public'/source.lstrip('/')).resolve()
   if f.is_relative_to((root/'public/brand').resolve()) and f.is_file():content=f.read_bytes();mime=mimetypes.guess_type(str(f))[0] or 'application/octet-stream'
  elif path.startswith('/font/'):
   f=root/'app/fx/fonts'/Path(path).name;content=f.read_bytes() if f.is_file() else None;mime='font/woff2'
  elif path=='/account.css':content=(root/'app/fx/authenticated.css').read_bytes();mime='text/css'
  else:
   name=Path(path).name.removesuffix('.html');f=fixtures/(name+'.fragment.html')
   if f.is_file():
    fragment=f.read_text();extra=''
    if name.startswith('admin-'):
     module='control-center' if name=='admin-control-center' else 'users-earnings'
     suffix=re.search(r'class="_root_([a-z0-9]+)"',fragment)[1]
     css=(root/f'components/admin/{module}.module.css').read_text()
     extra='<style>'+re.sub(r'\.([a-zA-Z_][\w-]*)',lambda m:'._'+m[1]+'_'+suffix,css)+'</style>'
    content=('''<!DOCTYPE html><html lang="en" data-theme="light"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Freearn local component QA</title><link rel="stylesheet" href="/_next/static/css/app/layout.css"><link rel="stylesheet" href="/account.css"><style>@font-face{font-family:QA;src:url('/font/dm-sans-latin.woff2')}@font-face{font-family:QADisplay;src:url('/font/barlow-condensed-latin-700.woff2')}html{--font-dm-sans:QA;--font-display:QADisplay}.qa-label{position:fixed;z-index:90;bottom:2px;left:8px;font:8px/1.5 QA,sans-serif;letter-spacing:.1em;background:var(--surface);color:var(--muted);padding:3px 7px;border:1px solid var(--line);pointer-events:none}</style>'''+extra+'''</head><body>'''+fragment+'<aside class="qa-label" aria-label="QA context">LOCAL QA · SYNTHETIC DATA · NO LIVE SERVICES</aside></body></html>').encode()
  if content is None:self.send_error(404);return
  self.send_response(200);self.send_header('Content-type',mime);self.end_headers();self.wfile.write(content)
 def log_message(self,*args):pass
ThreadingHTTPServer(('127.0.0.1',3108),Handler).serve_forever()
