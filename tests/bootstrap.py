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
