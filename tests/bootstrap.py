"""Exercise the installer and build gates in disposable project roots."""
import json
import subprocess as sp
import tempfile
from pathlib import Path
src=Path(__file__).resolve().parents[1] / 'skills/pre-slop/scripts'
def call(*cmd,ok=True):
 r=sp.run(cmd,cwd=d,capture_output=True,text=True)
 assert (r.returncode==0)==ok,(cmd,r.stdout[-300:],r.stderr[-400:])
 return r.stdout
def setup(*a,ok=True):
 return call('python3',src/'bootstrap.py','--apply',*a,ok=ok)
def build(ok):
 call('npm','run','build',ok=ok)
 assert (d/'.pre-slop/receipt.json').exists()==ok
with tempfile.TemporaryDirectory() as t:
 d=Path(t)
 (d/'.openai').mkdir()
 (d/'.openai/hosting.json').write_text('{"static":{"directory":"dist"},"project_id":"sample"}')
 (d/'AGENTS.md').write_text('preserve me')
 setup('--github')
 assert 'Install' not in setup('--github')
 assert json.loads((d/'.openai/hosting.json').read_text())['static']['directory']=='build'
 assert (d/'AGENTS.md').read_text().startswith('preserve me')
 build(False)
 (d/'dist').mkdir();p=d/'dist/index.html';p.write_text('<img alt="Tree" src="leaf.jpg">')
 build(True);build(True)
 p.write_text('<img src="x">');build(False);assert not (d/'build').exists()
 print('static setup, empty, repeat, pass and refusal OK')
with tempfile.TemporaryDirectory() as t:
 d=Path(t)
 (d/'package.json').write_text('{"scripts":{"build":"node compile.cjs","deploy":"echo test"}}')
 (d/'compile.cjs').write_text("""const fs=require('fs');fs.mkdirSync('dist',{recursive:true});fs.writeFileSync('dist/index.html',fs.readFileSync('source.txt'));""")
 p=d/'source.txt';p.write_text('<main>Hello</main>')
 setup()
 assert 'Install' not in setup()
 build(True)
 (d/'dist/index.html').unlink();(d/'dist').rmdir()
 p.write_text('<img src="x">');build(False)
 assert not (d/'dist').exists() and list((d/'.pre-slop').glob('rejected-*/output/index.html'))
 p.write_text('<main>fixed</main>');build(True)
 (d/'dist/index.html').unlink()
 (d/'bad.html').write_text('<img src="x">');build(False)
 assert not (d/'dist/index.html').exists()
 print('framework setup, source refusal and output refusal OK')
with tempfile.TemporaryDirectory() as t:
 d=Path(t);(d/'.pre-slop').symlink_to(src)
 setup(ok=False)
 print('conflict test OK')
# TIMESTAMP START 2026-12-23T19:27:11-05:00 | REVISION R000017
with tempfile.TemporaryDirectory() as t:
 d=Path(t)
 (d/'.openai').mkdir()
 (d/'.openai/hosting.json').write_text(json.dumps({'static':{'directory':'public'},'project_id':'sample'}))
 (d/'package.json').write_text(json.dumps({'scripts':{'build':'node -e "0"'}}))
 r=sp.run(['python3',src/'bootstrap.py','--apply'],cwd=d,capture_output=True,text=True)
 assert r.returncode!=0 and 'Unsupported framework output path' in (r.stdout+r.stderr),(r.stdout,r.stderr)
 assert not (d/'.pre-slop').exists()
 print('unsupported framework output refusal OK')
with tempfile.TemporaryDirectory() as t:
 d=Path(t)
 (d/'AGENTS.md').mkdir()
 (d/'package.json').write_text(json.dumps({'scripts':{'build':'node -e "0"'}}))
 r=sp.run(['python3',src/'bootstrap.py','--apply'],cwd=d,capture_output=True,text=True)
 assert r.returncode!=0 and 'Unexpected directory' in (r.stdout+r.stderr),(r.stdout,r.stderr)
 assert not (d/'.pre-slop').exists()
 print('AGENTS directory refusal before writes OK')
with tempfile.TemporaryDirectory() as t:
 d=Path(t)
 (d/'package.json').write_text(json.dumps({'scripts':{'build':'node compile.cjs','deploy':'echo test'}}))
 (d/'compile.cjs').write_text("""const fs=require('fs');fs.mkdirSync('dist',{recursive:true});fs.writeFileSync('dist/index.html',fs.readFileSync('source.txt'));""")
 (d/'source.txt').write_text('<main>verified</main>')
 setup()
 build(True)
 build(True)
 assert not list((d/'.pre-slop').glob('verified-*')), 'successful rebuild leaves no redundant backup'
 (d/'.pre-slop/build.lock').mkdir()
 r=sp.run(['npm','run','build'],cwd=d,capture_output=True,text=True)
 assert r.returncode!=0 and 'stale-lock recovery' in (r.stdout+r.stderr) and '.pre-slop/build.lock' in (r.stdout+r.stderr),(r.stdout,r.stderr)
 assert (d/'.pre-slop/build.lock').is_dir()
 (d/'.pre-slop/build.lock').rmdir()
 (d/'source.txt').write_text('<img src="bad">')
 build_fail=sp.run(['npm','run','build'],cwd=d,capture_output=True,text=True)
 assert build_fail.returncode!=0,(build_fail.stdout,build_fail.stderr)
 assert (d/'dist/index.html').read_text()=='<main>verified</main>'
 assert not (d/'.pre-slop/receipt.json').exists()
 rejected=list((d/'.pre-slop').glob('rejected-*/output/index.html'))
 assert rejected and rejected[0].read_text()=='<img src="bad">'
 print('stale lock and existing-output rebuild safety OK')
with tempfile.TemporaryDirectory() as t:
 d=Path(t)
 (d/'index.html').write_text('<img alt="Tree" src="a.jpg">')
 marker="node -e \"require('fs').writeFileSync('fallback.ran','1')\""
 (d/'package.json').write_text(json.dumps({'scripts':{
  'build':'echo ok || '+marker,
  'deploy':'echo ok || '+marker,
  'publish':'echo ok || '+marker,
  'release':'echo ok || '+marker
 }}))
 r=sp.run(['python3',src/'install.py','--github','--npm','--apply'],cwd=d,capture_output=True,text=True)
 assert r.returncode==0,(r.stdout,r.stderr)
 pkg=json.loads((d/'package.json').read_text())
 for name in ('build','deploy','publish','release'):
  assert pkg['scripts'][name].startswith('node .pre-slop/deploy.cjs && (') and pkg['scripts'][name].endswith(')'),pkg['scripts'][name]
 (d/'index.html').write_text('<img src="missing-alt.jpg">')
 for name in ('build','deploy','publish','release'):
  run=sp.run(['npm','run',name],cwd=d,capture_output=True,text=True)
  assert run.returncode!=0 and not (d/'fallback.ran').exists(),(name,run.returncode,run.stdout,run.stderr)
 assert (d/'.github/workflows/pre-slop.yml').read_bytes()==(src/'checks.yml').read_bytes()
 r2=sp.run(['python3',src/'install.py','--github','--npm'],cwd=d,capture_output=True,text=True)
 assert r2.returncode==0,(r2.stdout,r2.stderr)
 # Legacy unwrapped gate must fail closed with nonzero exit and no writes
 legacy_pkg=json.dumps({'scripts':{'deploy':'node .pre-slop/deploy.cjs && echo custom'}})
 (d/'package.json').write_text(legacy_pkg)
 (d/'index.html').write_text('<img alt="Tree" src="a.jpg">')
 r3=sp.run(['python3',src/'install.py','--npm','--apply'],cwd=d,capture_output=True,text=True)
 assert r3.returncode!=0 and 'legacy unwrapped' in (r3.stdout+r3.stderr),(r3.stdout,r3.stderr)
 assert (d/'package.json').read_text()==legacy_pkg
 # TIMESTAMP START 2026-12-23T19:58:11-05:00 | REVISION R000019
 deceptive=json.dumps({'scripts':{'deploy':'node .pre-slop/deploy.cjs && (echo custom) || ('+marker+')'}})
 (d/'package.json').write_text(deceptive)
 for script in ('install.py','bootstrap.py'):
  args=['python3',src/script,'--apply']+(['--npm'] if script=='install.py' else [])
  r4=sp.run(args,cwd=d,capture_output=True,text=True)
  assert r4.returncode!=0 and (d/'package.json').read_text()==deceptive,(script,r4.stdout,r4.stderr)
 # TIMESTAMP END 2026-12-23T19:58:11-05:00 | REVISION R000019
 print('install.py precedence, release gate, workflow sync and legacy refusal OK')
# TIMESTAMP END 2026-12-23T19:27:11-05:00 | REVISION R000017

# TIMESTAMP START 2026-12-23T20:05:45-05:00 | REVISION R000020
with tempfile.TemporaryDirectory() as t:
 d=Path(t);(d/'index.html').write_text('<main>clean</main>')
 for tail in ('false; echo ran','false & echo ran'):
  raw=json.dumps({'scripts':{'deploy':'node .pre-slop/deploy.cjs && '+tail}});(d/'package.json').write_text(raw)
  r=sp.run(['python3',src/'install.py','--npm','--apply'],cwd=d,capture_output=True,text=True)
  assert r.returncode!=0 and (d/'package.json').read_text()==raw
 raw=json.dumps({'scripts':{'deploy':'node .pre-slop/deploy.cjs && (echo "ok)")'}});(d/'package.json').write_text(raw)
 r=sp.run(['python3',src/'install.py','--npm','--apply'],cwd=d,capture_output=True,text=True)
 assert r.returncode==0,(r.stdout,r.stderr)
 assert json.loads((d/'package.json').read_text())==json.loads(raw)
 print('legacy semicolon/background rejection and quoted close idempotency OK')
# TIMESTAMP END 2026-12-23T20:05:45-05:00 | REVISION R000020
