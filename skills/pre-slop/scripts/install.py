"""Install from a trusted copy of Pre-Slop in the current project."""
from pathlib import Path
import argparse, json, subprocess
src = Path(__file__).resolve().parent
parser = argparse.ArgumentParser()
parser.add_argument('--github',action='store_true')
parser.add_argument('--npm',action='store_true',help='Gate npm build, deploy and publish scripts')
parser.add_argument('--apply',action='store_true')
options = parser.parse_args()
files = {'.pre-slop/'+name:(src/name).read_bytes() for name in
         ('deploy.cjs','detect.cjs','LICENSE-unslop.txt')}
if options.github:
    files['.github/workflows/pre-slop.yml'] = "name: Pre-Slop\non: [push, pull_request, workflow_dispatch, merge_group]\npermissions:\n  contents: read\njobs:\n  pre-slop:\n    runs-on: ubuntu-latest\n    timeout-minutes: 15\n    steps:\n      - uses: actions/checkout@fbc6f3992d24b796d5a048ff273f7fcc4a7b6c09\n        with:\n          persist-credentials: false\n      - uses: actions/setup-node@a0853c24544627f65ddf259abe73b1d18a591444\n        with:\n          node-version: 24\n      - run: node .pre-slop/deploy.cjs\n".encode()
for name, data in files.items():
    p=Path(name)
    if any(q.is_symlink() for q in [p,*p.parents]): raise SystemExit('Symlink: '+name)
    if p.exists() and p.read_bytes()!=data: raise SystemExit('Review existing '+name)
instructions="## Pre-Slop before UI work and deployment\n\nUse Pre-Slop before UI edits. Plan the first draft, check patches, record first and final scores separately and verify the rendered result. Before EVERY build for release, publish, redeploy or upload, run `node .pre-slop/deploy.cjs` from this root. Check the final unpacked UI output too when available. Stop on a finding marked deny, tool error or missing check. Resolve the cause and rerun on the exact candidate after any change. Preserve stricter project tests and approved scope. Report coverage and limitations. A scan does not establish a 24/24 score."
agents=Path('AGENTS.md')
if agents.is_symlink(): raise SystemExit('Symlink: AGENTS.md')
old=agents.read_text() if agents.exists() else ''
if instructions not in old:
    files[str(agents)]=(old+('\n\n' if old else '')+instructions+'\n').encode()
if options.npm:
    p=Path('package.json')
    if p.is_symlink(): raise SystemExit('Symlink: package.json')
    pkg=json.loads(p.read_text())
    scripts=pkg.setdefault('scripts',{})
    prefix='node .pre-slop/deploy.cjs'
    for name in ('build','deploy','publish'):
        if name in scripts and not scripts[name].startswith(prefix+' && '):
            scripts[name]=prefix+' && '+scripts[name]
    files[str(p)]=(json.dumps(pkg,indent=2,ensure_ascii=False)+'\n').encode()
print('Install' if options.apply else 'Preview', *files)
if options.apply:
    subprocess.run(['node',str(src/'deploy.cjs')],check=True)
    for name,data in files.items():
        p=Path(name)
        p.parent.mkdir(parents=True,exist_ok=True)
        p.write_bytes(data)
