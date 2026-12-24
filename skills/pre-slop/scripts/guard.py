"""Pre-Slop for cloud tasks. Check an entire patch in isolation before touching project files."""
import argparse, hashlib, json, re, shutil, subprocess, sys, tempfile, urllib.request
from pathlib import Path

BASE = Path(__file__).resolve().parent.parent
REPO = 'erkamyaman/unslop-anything'
LIMIT = 8 * 1024 * 1024
BLOCK = {'img-no-alt', 'zoom-disabled', 'lazy-high'}


def dependency():
    text = (BASE/'references/dependency.md').read_text(encoding='utf8')
    lock = json.loads(text.split('```json\n')[1].split('\n```')[0])
    if lock['repository'] != 'https://github.com/'+REPO or not re.fullmatch('[a-f0-9]{40}',lock['commit']):
        raise ValueError('Unrecognized upstream lock')
    return lock


def fetch(url, size=LIMIT):
    req = urllib.request.Request(url,headers={'User-Agent':'Pre-Slop release check'})
    with urllib.request.urlopen(req,timeout=12) as response:
        data = response.read(size+1)
    if len(data)>size:
        raise ValueError('Upstream response exceeds limit')
    return data


def status(lock):
    try:
        release = json.loads(fetch('https://api.github.com/repos/'+REPO+'/releases/latest',500000))
        latest = release['tag_name']
        if release.get('draft') or release.get('prerelease') or not re.fullmatch(r'v\d+\.\d+\.\d+',latest):
            raise ValueError('No stable release')
        version = lambda tag: tuple(map(int, tag[1:].split('.')))
        if latest == lock['tag']:
            return {'status':'current','latest':latest}
        if version(latest)<version(lock['tag']):
            return {'status':'upstream-older','latest':latest}
        result={'status':'update-available','latest':latest,
                'review':'https://github.com/'+REPO+'/compare/'+lock['tag']+'...'+latest}
        try:
            # Resolve annotated tags to immutable commits. Never install or execute fetched code.
            upstream=json.loads(fetch('https://api.github.com/repos/'+REPO+'/commits/'+latest, 4000000))
            commit=upstream['sha']
            if not re.fullmatch('[a-f0-9]{40}',commit):
                raise ValueError('Invalid GitHub commit')
            result['commit']=commit
            result['guides']='https://github.com/'+REPO+'/tree/'+commit+'/skills/unslop-anything/reference'
        except (OSError,ValueError,KeyError,TypeError):
            result['commit']='unconfirmed'
        return result
    except (OSError, ValueError, KeyError, TypeError):
        return {'status':'unavailable','message':'Using the verified snapshot. Release freshness unconfirmed.'}


def verified(lock, name, download=False):
    target = BASE/name
    source = lock['files'][name]
    if target.is_file():
        data=target.read_bytes()
    elif download:
        url='https://raw.githubusercontent.com/'+REPO+'/'+lock['commit']+'/'+source['path']
        data=fetch(url)
    else:
        raise ValueError('Missing dependency '+name+'. Run prepare first.')
    if hashlib.sha256(data).hexdigest() != source['sha256']:
        raise ValueError('Dependency mismatch for '+name+'. No project write permitted.')
    if not target.is_file():
        target.parent.mkdir(exist_ok=True,parents=True)
        with target.open('xb') as out:
            out.write(data)
    return target


def plan(platform, files):
    """Show the upstream guidance for the proposed files even before the files exist."""
    lock=dependency()
    detector=verified(lock,'scripts/detect.cjs')
    code=r"""
const path = require('node:path');
const d = require(process.argv[1]);
const platform=process.argv[2];
const files=process.argv.slice(3);
const groups=files.length ? files.map(file => {
  const full=path.resolve(file);
  const cfg=d.loadConfig(path.dirname(full));
  return {file,stack:d.stackForFile(file),ignored:d.ignoredPath(full,cfg),skip:cfg.ignoreRules};
}) : [{file:null,stack:null,ignored:false,skip:d.loadConfig(process.cwd()).ignoreRules}];
const rules=d.rules.filter(r => (!r.platforms || platform==='all' || r.platforms.includes(platform)) &&
   groups.some(g => !g.ignored && !g.skip.includes(r.id) && (!g.stack || !r.stacks || r.stacks.includes(g.stack))));
console.log(JSON.stringify({rules:rules.map(r=>({id:r.id,family:r.family,do:r.fix})),
   ignored:groups.filter(g=>g.ignored).map(g=>g.file)}));
"""
    result=json.loads(invoke(['node','-e',code,str(detector),platform,*files],Path.cwd(),b''))
    print(json.dumps({'upstream':lock['tag'],'platform':platform,'files':files,**result},indent=2))


# Feed the verified dependency complete source, never execute project code or submit it to GitHub.
SCAN = r"""
const fs=require('node:fs'), path=require('node:path');
const d=require(process.argv[1]);
const input=JSON.parse(fs.readFileSync(0,'utf8'));
function issues(source,file,ignoreRules) {
  const stack=d.stackForFile(file);
  if (!stack) throw Error('Unsupported UI file '+file);
  const results=d.scanSource(source,file,{ignoreRules}).map(f=>[f.rule,f.line,f.snippet]);
  if (['web','js'].includes(stack)) {
    const clean=d.blankComments(d.blankTemplateComments(source,file),stack);
    // TIMESTAMP START 2026-12-23T20:05:45-05:00 | REVISION R000020
    const openRe=/<(?:img|Image)\b/gi;
    const attrRe=/^\s*(loading|fetchpriority)\s*=\s*(?:"(lazy|high)"|'(lazy|high)'|\{\s*(?:"(lazy|high)"|'(lazy|high)'|\x60(lazy|high)\x60)\s*\})/i;
    for(let m; (m=openRe.exec(clean));) {
      let i=m.index+m[0].length, depth=0, quote='', limit=Math.min(clean.length,m.index+4096);
      let lazy=false, high=false, closed=false, boundary=false;
      const templates=[];
      while(i<limit) {
        const ch=clean[i];
        if(!quote && depth===0 && (boundary || /\s/.test(ch))){
          const attr=clean.slice(i,limit).match(attrRe);
          if(attr){const name=attr[1].toLowerCase(),value=attr.slice(2).find(Boolean)?.toLowerCase();if(name==='loading'&&value==='lazy')lazy=true;if(name==='fetchpriority'&&value==='high')high=true;}
        }
        boundary=false;
        if(quote) {
          if(ch==='\\'){i+=2;continue;}
          if(quote==='\x60' && ch==='$' && clean[i+1]==='{'){
            templates.push(depth);depth++;quote='';i+=2;continue;
          }
          if(ch===quote){quote='';boundary=depth===0;}
        }else if(ch==='"'||ch==="'"||ch==='\x60'){
          quote=ch;
        }else if(depth>0 && ch==='/' && /(?:=>|[=(,:;!?&|{\[]|(?<![\w$])(?:return|throw|case))\s*$/.test(clean.slice(m.index,i)) && !/\.\s*(?:return|throw|case)\s*$/.test(clean.slice(m.index,i))){
          let j=i+1,inClass=false,finished=false;
          for(;j<limit;j++){
            const c=clean[j];
            if(c==='\\'){j++;continue;}
            if(c==='\n'||c==='\r')break;
            if(c==='[')inClass=true;
            else if(c===']')inClass=false;
            else if(c==='/'&&!inClass){finished=true;break;}
          }
          if(!finished)throw Error('Unverified regular expression in image tag; inspect full tag.');
          i=j+1;continue;
        }else if(ch==='{'){
          depth++;
        }else if(ch==='}'&&depth>0){
          depth--;
          if(templates.length&&templates[templates.length-1]===depth){templates.pop();quote='\x60';}
          else boundary=depth===0;
        }else if(ch==='>'&&depth===0){
          i++;closed=true;break;
        }
        i++;
      }
      if(!closed && limit<clean.length)throw Error('Image tag exceeds bounded review window; inspect full tag.');
      const tag=clean.slice(m.index,i);
      if(lazy&&high)results.push(['lazy-high',clean.slice(0,m.index).split('\n').length,tag]);
    }
    // TIMESTAMP END 2026-12-23T20:05:45-05:00 | REVISION R000020
  }
  return results;
}
const hits=[], ignored=[];
for(const {file,before,after} of input) {
  const full=path.resolve(file), cfg=d.loadConfig(path.dirname(full));
  if (d.ignoredPath(full,cfg)) {ignored.push(file);continue;}
  const baseline=new Map();
  for(const [rule,,snippet] of issues(before,file,cfg.ignoreRules)){
    const key=JSON.stringify([rule,snippet]);
    baseline.set(key,(baseline.get(key)||0)+1);
  }
  for(const [rule,line,snippet] of issues(after,file,cfg.ignoreRules)){
    const key=JSON.stringify([rule,snippet]);
    if(baseline.get(key))baseline.set(key,baseline.get(key)-1);
    else hits.push({file,line,rule});
  }
}
console.log(JSON.stringify({hits,ignored}));
"""


def parse(patch, root):
    lines=patch.split('\n')
    if lines and lines[-1]=='': lines.pop()
    if not lines or lines[0]!='*** Begin Patch' or lines[-1]!='*** End Patch':
        raise ValueError('Expected a single apply_patch document')
    paths={}
    for line in lines[1:-1]:
        if not line or line[0] in ' +-' or line.startswith('@@') or line=='*** End of File':
            if not paths: raise ValueError('Missing file header')
            if line.strip().startswith('*** ') and line!='*** End of File':
                raise ValueError('Ambiguous patch marker')
            continue
        match=re.fullmatch(r'\*\*\* (Add|Update) File: (.+)',line)
        if not match: raise ValueError('Use Add or Update with one patch section per path')
        op,name=match.groups()
        if (name in paths or name.strip()!=name or '\\' in name or ':' in name or
            any(p in ('','.','..','.git','.codex','.agents') for p in name.split('/'))):
            raise ValueError('Expected a unique relative source file inside the project')
        target=root/name
        if target.resolve()!=target or (target.exists() and not target.is_file()):
            raise ValueError('Expected a regular project file without symbolic links')
        if (op=='Add') == target.exists(): raise ValueError('File existence does not match patch operation')
        paths[name]=target.read_bytes() if target.exists() else None
    if not paths: raise ValueError('Empty patch')
    return paths


def invoke(command, root, data):
    result=subprocess.run(command,cwd=root,input=data,capture_output=True,timeout=40)
    if result.returncode:
        raise ValueError((result.stderr or result.stdout).decode('utf8','replace')[:600] or 'Command failed')
    return result.stdout


def check(patch, apply):
    root=Path.cwd().resolve()
    if not patch or len(patch)>LIMIT or b'\0' in patch or b'\r' in patch:
        raise ValueError('Use a UTF-8 LF patch up to 8 MiB')
    docs=parse(patch.decode('utf8'),root)
    tool=shutil.which('apply_patch')
    if not tool: raise ValueError('The apply_patch command is required in this execution environment')
    # Codex also distributes apply_patch as a command alias. Keep its invocation name.
    tool=str(Path(tool).absolute())
    detector=verified(dependency(),'scripts/detect.cjs')
    with tempfile.TemporaryDirectory(prefix='pre-slop-') as temp:
        staging=Path(temp)
        for name,data in docs.items():
            (staging/name).parent.mkdir(parents=True,exist_ok=True)
            if data is not None: (staging/name).write_bytes(data)
        invoke([tool],staging,patch)
        # TIMESTAMP START 2026-12-23T19:27:10-05:00 | REVISION R000016
        if {p.relative_to(staging).as_posix() for p in staging.rglob('*') if p.is_file()}!=set(docs):
        # TIMESTAMP END 2026-12-23T19:27:10-05:00 | REVISION R000016
            raise ValueError('Unexpected files in patch preview')
        candidates={name:(staging/name).read_bytes() for name in docs}
    inputs=[dict(file=n,before=(d or b'').decode('utf8'),after=candidates[n].decode('utf8')) for n,d in docs.items()]
    results=json.loads(invoke(['node','-e',SCAN,str(detector)],root,json.dumps(inputs).encode()))
    blocked=[hit for hit in results['hits'] if hit['rule'] in BLOCK]
    report={'decision':'deny' if blocked else 'pass','applied':False,'blocked':blocked,
            'findings':results['hits'][:25],'ignored':results['ignored'],'checked':len(inputs)-len(results['ignored']),
            'patch_sha256':hashlib.sha256(patch).hexdigest()}
    if not blocked and apply:
        if parse(patch.decode('utf8'),root)!=docs:
            raise ValueError('A source file changed during review. Regenerate the patch.')
        invoke([tool],root,patch)
        if any((root/n).read_bytes()!=data for n,data in candidates.items()):
            raise ValueError('Applied content differs from preview. Inspect the working tree.')
        report['applied']=True
    print(json.dumps(report))
    return 2 if blocked else 0


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('action',choices=['prepare','verify','plan','check','apply'])
    p.add_argument('--platform',choices=['web','mobile','universal','all'],default='all')
    p.add_argument('--files',nargs='+',default=[])
    p.add_argument('--offline',action='store_true')
    args=p.parse_args()
    if args.action=='plan':
        plan(args.platform,args.files)
        return 0
    if args.action in ('apply','check'):
        return check(sys.stdin.buffer.read(LIMIT+1),args.action=='apply')
    lock=dependency()
    summary={'active':lock['tag'],'commit':lock['commit']}
    if args.action=='prepare':
        summary['github']=status(lock) if not args.offline else {'status':'offline'}
        verified(lock,'scripts/detect.cjs',not args.offline)
    else:
        for name in lock['files']: verified(lock,name)
        summary['verified']=len(lock['files'])
    print(json.dumps(summary))
    return 0

if __name__=='__main__':
    try:
        sys.exit(main())
    except Exception as e:
        print(json.dumps({'decision':'error','detail':str(e)[:650]}),file=sys.stderr)
        sys.exit(1)
