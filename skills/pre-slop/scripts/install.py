"""Install from a trusted copy of Pre-Slop in the current project."""
from pathlib import Path
# TIMESTAMP START 2026-12-23T19:27:11-05:00 | REVISION R000017
import argparse, json, os, subprocess, tempfile
# TIMESTAMP END 2026-12-23T19:27:11-05:00 | REVISION R000017
src = Path(__file__).resolve().parent
parser = argparse.ArgumentParser()
parser.add_argument('--github',action='store_true')
parser.add_argument('--npm',action='store_true',help='Gate npm build, deploy, publish and release scripts')
parser.add_argument('--apply',action='store_true')
options = parser.parse_args()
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
files = {'.pre-slop/'+name:(src/name).read_bytes() for name in
         ('deploy.cjs','detect.cjs','LICENSE-unslop.txt')}
# TIMESTAMP START 2026-12-23T19:27:11-05:00 | REVISION R000017
if options.github:
    files['.github/workflows/pre-slop.yml'] = (src/'checks.yml').read_bytes()
for name, data in files.items():
    p=Path(name)
    if any(q.is_symlink() for q in [p,*p.parents]): raise SystemExit('Symlink: '+name)
    if p.exists() and not p.is_file(): raise SystemExit('Unexpected directory: '+name)
    if p.exists() and p.read_bytes()!=data: raise SystemExit('Review existing '+name)
instructions="## Pre-Slop before UI work and deployment\n\nUse Pre-Slop before UI edits. Plan the first draft, check patches, record first and final scores separately and verify the rendered result. Before EVERY build for release, publish, redeploy or upload, run `node .pre-slop/deploy.cjs` from this root. Check the final unpacked UI output too when available. Stop on a finding marked deny, tool error or missing check. Resolve the cause and rerun on the exact candidate after any change. Preserve stricter project tests and approved scope. Report coverage and limitations. A scan does not establish a 24/24 score."
agents=Path('AGENTS.md')
if any(q.is_symlink() for q in [agents,*agents.parents]): raise SystemExit('Symlink: AGENTS.md')
if agents.exists() and not agents.is_file(): raise SystemExit('Unexpected directory: AGENTS.md')
old=agents.read_text(encoding='utf-8') if agents.exists() else ''
if instructions not in old:
    files[str(agents)]=(old+('\n\n' if old else '')+instructions+'\n').encode('utf-8')
if options.npm:
    p=Path('package.json')
    if any(q.is_symlink() for q in [p,*p.parents]): raise SystemExit('Symlink: package.json')
    if p.exists() and not p.is_file(): raise SystemExit('Unexpected directory: package.json')
    try:
        pkg=json.loads(p.read_text(encoding='utf-8'))
    except json.JSONDecodeError as error:
        raise SystemExit(f'Invalid JSON in package.json: {error}') from error
    scripts=pkg.setdefault('scripts',{})
    prefix='node .pre-slop/deploy.cjs'
    for name in ('build','deploy','publish','release'):
        if name not in scripts:
            continue
        cmd=scripts[name]
        if grouped_gate(cmd,prefix):
            continue
        if cmd.startswith(prefix+' && '):
            raise SystemExit(f'Refusing legacy unwrapped pre-slop gate in scripts.{name}; manually upgrade it to {prefix} && (<command>) and re-run.')
        if 'pre-slop' in cmd:
            raise SystemExit(f'Refusing unrecognized custom pre-slop wrapper in scripts.{name}; review it manually before re-running.')
        scripts[name]=prefix+' && ('+cmd+')'
    files[str(p)]=(json.dumps(pkg,indent=2,ensure_ascii=False)+'\n').encode('utf-8')
print('Install' if options.apply else 'Preview', *files)
if options.apply:
    subprocess.run(['node',str(src/'deploy.cjs')],check=True)
    for name,data in files.items():
        p=Path(name)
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
