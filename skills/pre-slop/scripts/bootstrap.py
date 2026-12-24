"""Provision a new project after scaffolding. No project code runs during setup."""
# TIMESTAMP START 2026-12-23T19:27:11-05:00 | REVISION R000017
import argparse,json,hashlib,os,tempfile
# TIMESTAMP END 2026-12-23T19:27:11-05:00 | REVISION R000017
from pathlib import Path
parser=argparse.ArgumentParser()
parser.add_argument('--github',action='store_true')
parser.add_argument('--static',action='store_true',help='Plain static project with dist/index.html')
parser.add_argument('--output',choices=['dist','dist/client','out','build','.output/public'])
parser.add_argument('--apply',action='store_true')
args=parser.parse_args()
# TIMESTAMP START 2026-12-23T19:58:11-05:00 | REVISION R000019
def grouped_gate(cmd,prefix):
    if not cmd.startswith(prefix+' && ('):return False
    tail=cmd[len(prefix+' && '):]
    depth,quote,escaped=0,None,False
    # Reject shell syntax whose lexical grouping cannot be proven by this small scanner.
    if any(token in tail for token in ('$(','`','\n','\r','\x00','<<')):return False
    for i,ch in enumerate(tail):
        if escaped:
            escaped=False
            continue
        if quote=="'":
            if ch=="'":quote=None
            continue
        if ch=='\\':
            escaped=True
            continue
        if quote:
            if ch==quote:quote=None
            continue
        if ch in ('"',"'"):
            quote=ch
        elif ch=='#':
            return False
        elif ch=='(':
            depth+=1
        elif ch==')':
            depth-=1
            if depth==0:return i==len(tail)-1 and not quote and not escaped
            if depth<0:return False
    return False
# TIMESTAMP END 2026-12-23T19:58:11-05:00 | REVISION R000019
source=Path(__file__).resolve().parent
def safe(name):
    p=Path(name)
    if any(q.is_symlink() for q in [p,*p.parents]):raise SystemExit('Refusing link: '+name)
    return p
# TIMESTAMP START 2026-12-23T19:27:11-05:00 | REVISION R000017
SUPPORTED_OUTPUTS=['dist','dist/client','out','build','.output/public']
def load(name):
    p=safe(name)
    if not p.exists():return {}
    if not p.is_file():raise SystemExit('Unexpected directory '+name)
    try:
        return json.loads(p.read_text(encoding='utf-8'))
    except json.JSONDecodeError as error:
        raise SystemExit(f'Invalid JSON in {name}: {error}') from error
def encode(obj):
    return (json.dumps(obj,indent=2,ensure_ascii=False)+'\n').encode('utf-8')
changes={}
def manage(name,data):
    p=safe(name)
    if p.exists() and not p.is_file():raise SystemExit('Unexpected directory '+name)
    if p.exists() and p.read_bytes()!=data:raise SystemExit('Review conflicting file: '+name)
    changes[name]=data
def append(name,note):
    p=safe(name)
    if p.exists() and not p.is_file():raise SystemExit('Unexpected directory '+name)
    old=changes[name].decode('utf-8') if name in changes else (p.read_text(encoding='utf-8') if p.exists() else '')
    if note not in old:changes[name]=(old+('\n' if old else '')+note+'\n').encode('utf-8')
# TIMESTAMP END 2026-12-23T19:27:11-05:00 | REVISION R000017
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
# TIMESTAMP START 2026-12-23T19:27:11-05:00 | REVISION R000017
    if profile['kind']=='static':
        if profile['input'] not in ['dist','dist/client','out','.output/public']:raise SystemExit('Review static input path')
        if 'static' in hosting:
            hosting['static']['directory']='build'
            changes[manifest]=encode(hosting)
        append('.gitignore','/build/')
    elif profile['output'] not in SUPPORTED_OUTPUTS:
        raise SystemExit('Unsupported framework output path: '+str(profile['output'])+'. Supported: '+', '.join(SUPPORTED_OUTPUTS))
# TIMESTAMP END 2026-12-23T19:27:11-05:00 | REVISION R000017
    manage('.pre-slop/build.json',encode(profile))
    manage('.pre-slop/checked-build.cjs',(source/'checked-build.cjs').read_bytes())
    scripts['build']=runner
    append('.gitignore','/.pre-slop/build.lock/\n/.pre-slop/candidate-*/\n/.pre-slop/rejected-*/')
if package or profile:
    prefix='node .pre-slop/deploy.cjs'
# TIMESTAMP START 2026-12-23T19:27:11-05:00 | REVISION R000017
    for name in ('deploy','publish','release'):
        if name not in scripts:continue
        cmd=scripts[name]
        if grouped_gate(cmd,prefix):continue
        if cmd.startswith(prefix+' && '):
            raise SystemExit(f'Refusing legacy unwrapped pre-slop gate in scripts.{name}; manually upgrade it to {prefix} && (<command>) and re-run.')
        if 'pre-slop' in cmd:
            raise SystemExit(f'Refusing unrecognized custom pre-slop wrapper in scripts.{name}; review it manually before re-running.')
        scripts[name]=prefix+' && ('+cmd+')'
# TIMESTAMP END 2026-12-23T19:27:11-05:00 | REVISION R000017
    package.setdefault('private',True) if not Path('package.json').exists() else None
    package['scripts']=scripts
    changes['package.json']=encode(package)
append('AGENTS.md',"""## Pre-Slop
Apply Pre-Slop from the first UI edit. Run the checked build before packaging, including static previews. Preserve existing tests and perform rendered checks. Stop if source, final output or any required check fails. Keep .pre-slop/receipt.json with the matching source revision outside the public files. Run the check again after edits. Never deploy a stale build. For custom build systems wire node .pre-slop/deploy.cjs before compilation and scan the finished UI from its output directory before release. A source scan alone cannot certify a rendered interface.""")
# TIMESTAMP START 2026-12-23T19:27:11-05:00 | REVISION R000017
for name,data in changes.items():
    p=safe(name)
    if p.exists() and not p.is_file():raise SystemExit('Unexpected directory '+name)
    if p.exists() and p.read_bytes()==data:continue
    print('Install' if args.apply else 'Preview',name)
    if args.apply:
        p.parent.mkdir(parents=True,exist_ok=True)
        tmp=None
        try:
            with tempfile.NamedTemporaryFile(dir=p.parent,delete=False) as f:
                tmp=f.name
                f.write(data)
            os.chmod(tmp,p.stat().st_mode & 0o777 if p.exists() else 0o644)
            os.replace(tmp,p)
            tmp=None
        finally:
            if tmp and os.path.exists(tmp):
                os.unlink(tmp)
# TIMESTAMP END 2026-12-23T19:27:11-05:00 | REVISION R000017
print('Profile:',profile or 'custom - wire build commands before deployment')
