// Pre-Slop 1.5.0. Run from the candidate root with Node 20+.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const {spawnSync} = require('node:child_process');
const version = '1.5.0';
const detector = path.join(__dirname, 'detect.cjs');
const digest = 'a8fe4a0348f0158965a4b9e61f8bb518059568c0276417b234c03bc4c8267258';
const skip = new Set(['.git','node_modules','.pre-slop','.venv','Pods','.gradle','.dart_tool']);
const deny = new Set(['img-no-alt','zoom-disabled','lazy-high']);
function* walk(dir) {
  for (const entry of fs.readdirSync(dir, {withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))) {
    const file = path.join(dir,entry.name);
    if (entry.isDirectory() && skip.has(entry.name)) continue;
    if (entry.isSymbolicLink()) throw Error('Resolve symlink before checking: '+file);
    if (entry.isDirectory()) yield* walk(file);
    else if (entry.isFile()) yield file;
  }
}
function run(args) {
  if (args[0]==='--version' && args.length===1) {console.log(version);return 0;}
  if (args.length && (args[0]!=='--' || !args[1])) throw Error('Usage: node deploy.cjs [-- command ...]');
  if (+process.versions.node.split('.')[0]<20) throw Error('Node 20+ required');
  if (createHash('sha256').update(fs.readFileSync(detector)).digest('hex')!==digest)
    throw Error('Unverified detector');
  const d=require(detector);
  const report={version, checked:0, ignored:[], blocked:[], findings:{}, examples:[]};
  const hash=createHash('sha256');
  const decoder=new TextDecoder('utf-8',{fatal:true});
  for (const file of walk('.')) {
    const stack=d.stackForFile(file);
    if (!stack) continue;
    const full=path.resolve(file), cfg=d.loadConfig(path.dirname(full));
    if(d.ignoredPath(full,cfg)) {report.ignored.push(file);continue;}
    const bytes=fs.readFileSync(file);
    const source=decoder.decode(bytes);
    hash.update(JSON.stringify([file,bytes.length])).update(bytes);
    report.checked++;
    const hits=d.scanSource(source,file,{ignoreRules:cfg.ignoreRules});
    if(['web','js'].includes(stack)) {
      const clean=d.blankComments(d.blankTemplateComments(source,file),stack);
      for(const m of clean.matchAll(/<(?:img|Image)\b[^<>]*>/gi)) {
        if(/\sloading\s*=\s*\{?\s*["']lazy["']/i.test(m[0]) &&
           /\sfetchpriority\s*=\s*\{?\s*["']high["']/i.test(m[0]))
          hits.push({rule:'lazy-high',line:clean.slice(0,m.index).split('\n').length});
      }
    }
    for(const {rule,line} of hits) {
      report.findings[rule]=(report.findings[rule]||0)+1;
      if(deny.has(rule)) report.blocked.push({file,line,rule});
      else if(report.examples.length<25) report.examples.push({file,line,rule});
    }
  }
  if (!report.checked) throw Error('No supported files checked. Check the working directory and ignore rules.');
  report.scannedSha256=hash.digest('hex');
  report.decision=report.blocked.length?'deny':'pass';
  console.log(JSON.stringify(report));
  if(report.blocked.length) return 2;
  if(!args.length) return 0;
  const child=spawnSync(args[1],args.slice(2),{stdio:'inherit',shell:false});
  if(child.error) throw child.error;
  return child.status ?? 1;
}
try {process.exitCode=run(process.argv.slice(2));}
catch(err){console.error(JSON.stringify({decision:'error',message:err.message}));process.exitCode=1;}
