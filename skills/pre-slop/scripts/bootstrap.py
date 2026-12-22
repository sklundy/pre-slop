"""Provision a new project after scaffolding. No project code runs during setup."""
import argparse,json,hashlib,os,tempfile
from pathlib import Path
parser=argparse.ArgumentParser()
parser.add_argument('--github',action='store_true')
parser.add_argument('--static',action='store_true',help='Plain static project with dist/index.html')
parser.add_argument('--output',choices=['dist','dist/client','out','build','.output/public'])
parser.add_argument('--apply',action='store_true')
args=parser.parse_args()
source=Path(__file__).resolve().parent
def safe(name):
    p=Path(name)
    if any(q.is_symlink() for q in [p,*p.parents]):raise SystemExit('Refusing link: '+name)
    return p
def load(name):
    p=safe(name)
    return json.loads(p.read_text()) if p.exists() else {}
def encode(obj):
    return (json.dumps(obj,indent=2,ensure_ascii=False)+'\n').encode()
changes={}
def manage(name,data):
    p=safe(name)
    if p.exists() and p.read_bytes()!=data:raise SystemExit('Review conflicting file: '+name)
    changes[name]=data
def append(name,note):
    p=safe(name)
    old=changes[name].decode() if name in changes else (p.read_text() if p.exists() else '')
    if note not in old:changes[name]=(old+('\n' if old else '')+note+'\n').encode()
for name in ['deploy.cjs','detect.cjs','LICENSE-unslop.txt']:
    data=(source/name).read_bytes()
    if name=='detect.cjs' and hashlib.sha256(data).hexdigest()!='a8fe4a0348f0158965a4b9e61f8bb518059568c0276417b234c03bc4c8267258':
        raise SystemExit('Detector mismatch')
    manage('.pre-slop/'+name,data)
if args.github:manage('.github/workflows/pre-slop.yml',(source/'checks.yml').read_bytes())
manifest='.openai/hosting.json'
hosting=load(manifest)
package=load('package.json')
scripts=package.get('scripts',{})
existing=scripts.get('build')
installed=load('.pre-slop/build.json')
runner='node .pre-slop/checked-build.cjs'
if installed and existing!=runner:raise SystemExit('Build command changed. Review before reattaching.')
if not installed and existing==runner:raise SystemExit('Missing build profile')
if installed:
    profile=installed
elif existing:
    if 'pre-slop' in existing or 'pre-slop:compile' in scripts:raise SystemExit('Review existing build integration')
    scripts['pre-slop:compile']=existing
    profile={'kind':'framework','output':args.output or hosting.get('static',{}).get('directory','dist')}
elif args.static or 'static' in hosting:
    profile={'kind':'static','input':hosting.get('static',{}).get('directory','dist'),'output':'build'}
    if safe('build').exists():raise SystemExit('Existing build/ requires review')
else:
    profile=None
if profile:
    if profile['kind']=='static':
        if profile['input'] not in ['dist','dist/client','out','.output/public']:raise SystemExit('Review static input path')
        if 'static' in hosting:
            hosting['static']['directory']='build'
            changes[manifest]=encode(hosting)
        append('.gitignore','/build/')
    manage('.pre-slop/build.json',encode(profile))
    manage('.pre-slop/checked-build.cjs',(source/'checked-build.cjs').read_bytes())
    scripts['build']=runner
    append('.gitignore','/.pre-slop/build.lock/\n/.pre-slop/candidate-*/\n/.pre-slop/rejected-*/')
if package or profile:
    prefix='node .pre-slop/deploy.cjs'
    for name in ('deploy','publish','release'):
        if name in scripts and not scripts[name].startswith(prefix+' && '):
            scripts[name]=prefix+' && ('+scripts[name]+')'
    package.setdefault('private',True) if not Path('package.json').exists() else None
    package['scripts']=scripts
    changes['package.json']=encode(package)
append('AGENTS.md',"""## Pre-Slop
Apply Pre-Slop from the first UI edit. Run the checked build before packaging, including static previews. Preserve existing tests and perform rendered checks. Stop if source, final output or any required check fails. Keep .pre-slop/receipt.json with the matching source revision outside the public files. Run the check again after edits. Never deploy a stale build. For custom build systems wire node .pre-slop/deploy.cjs before compilation and scan the finished UI from its output directory before release. A source scan alone cannot certify a rendered interface.""")
for name,data in changes.items():
    p=safe(name)
    if p.exists() and not p.is_file():raise SystemExit('Unexpected directory '+name)
    if p.exists() and p.read_bytes()==data:continue
    print('Install' if args.apply else 'Preview',name)
    if args.apply:
        p.parent.mkdir(parents=True,exist_ok=True)
        with tempfile.NamedTemporaryFile(dir=p.parent,delete=False) as f:
            f.write(data)
        os.chmod(f.name,p.stat().st_mode & 0o777 if p.exists() else 0o644)
        os.replace(f.name,p)
print('Profile:',profile or 'custom - wire build commands before deployment')
