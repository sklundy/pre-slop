'use strict';
const fs=require('node:fs'), path=require('node:path'), crypto=require('node:crypto');
const {execFileSync}=require('node:child_process');
const root=path.dirname(__dirname), gate=path.join(__dirname,'deploy.cjs');
process.chdir(root);
const {kind,input,output}=JSON.parse(fs.readFileSync('.pre-slop/build.json','utf8'));
const receipt='.pre-slop/receipt.json';
const copy=kind==='static';
if(!['static','framework'].includes(kind)||!['dist','dist/client','out','build','.output/public'].includes(output)) throw Error('Unsupported build profile');
if(copy && (output!=='build'||!['dist','dist/client','out','.output/public'].includes(input))) throw Error('Invalid static paths');
function scan(cwd){
 const result=JSON.parse(execFileSync(process.execPath,[gate],{cwd,encoding:'utf8',maxBuffer:16777216}));
 if(result.decision!=='pass'||!result.checked) throw Error('No successful scan');
 console.log('Pre-Slop',cwd,result.checked,'files',JSON.stringify(result.findings));
 return {checked:result.checked,digest:result.scannedSha256,ignored:result.ignored};
}
// TIMESTAMP START 2026-12-23T19:27:11-05:00 | REVISION R000017
function fingerprint(dir){
 const hash=crypto.createHash('sha256');
 const buffer=Buffer.allocUnsafe(65536);
 function visit(file){
  const s=fs.lstatSync(file);
  if(s.isDirectory())for(const n of fs.readdirSync(file).sort())visit(path.join(file,n));
  else if(s.isFile()){
   hash.update(JSON.stringify([path.relative(dir,file),s.size]));
   const fd=fs.openSync(file,'r');
   try{
    let n;
    while((n=fs.readSync(fd,buffer,0,buffer.length,null))>0)hash.update(buffer.subarray(0,n));
   }finally{fs.closeSync(fd);}
  }else throw Error('Unexpected file type '+file);
 }
 visit(dir);
 return hash.digest('hex');
}
const lock='.pre-slop/build.lock';
try{
 fs.mkdirSync(lock);
}catch(error){
 if(error && error.code==='EEXIST'){
  throw Error(`Build lock already exists at ${lock}. If another build is running, wait for it to finish. For stale-lock recovery, verify no build process is active, remove ${lock} (e.g. rmdir ${lock}), and re-run the build.`);
 }
 throw error;
}
// TIMESTAMP START 2026-12-23T19:58:11-05:00 | REVISION R000019
let stage, compiling=false, compileStarted=false, backup, priorReceipt, backupDir, restoreFailed=false, accepted=false;
// TIMESTAMP END 2026-12-23T19:58:11-05:00 | REVISION R000019
try{
 if(copy && fs.existsSync(output)){
  if(!fs.existsSync(receipt)||JSON.parse(fs.readFileSync(receipt,'utf8')).outputSha256!==fingerprint(output))throw Error('Preserve unexpected build/ contents before rebuilding');
  fs.rmSync(output,{recursive:true});
 }
 if(!copy && fs.existsSync(output)){
  if(fs.lstatSync(output).isSymbolicLink())throw Error('Refusing symlink output directory: '+output);
  if(!fs.existsSync(receipt))throw Error('Existing output cannot be verified (missing receipt); preserve or remove '+output+' before rebuilding');
  let raw, parsed;
  try{
   raw=fs.readFileSync(receipt,'utf8');
   parsed=JSON.parse(raw);
  }catch(_){
   throw Error('Existing receipt is unreadable or invalid JSON; preserve or inspect '+output+' before rebuilding');
  }
  if(parsed.outputSha256!==fingerprint(output))throw Error('Existing output does not match receipt; preserve or inspect '+output+' before rebuilding');
  priorReceipt=raw;
  backupDir=fs.mkdtempSync('.pre-slop/verified-');
  backup=path.join(backupDir,'output');
  fs.cpSync(output,backup,{recursive:true});
 }
 fs.rmSync(receipt,{force:true});
 const source=scan('.');
 let candidate=output;
 if(copy){
  const original=fingerprint(input);
  stage=fs.mkdtempSync('.pre-slop/candidate-');
  fs.cpSync(input,stage,{recursive:true});
  if(!fs.statSync(path.join(stage,'index.html')).isFile()||original!==fingerprint(stage))throw Error('Incomplete static copy');
  candidate=stage;
 }else{
  const manager=process.env.npm_execpath;
  if(!manager)throw Error('Use the project package manager to run build');
  compiling=!fs.existsSync(output);
  compileStarted=true;
  execFileSync(process.execPath,[manager,'run','pre-slop:compile',...process.argv.slice(2).length?['--',...process.argv.slice(2)]:[]],{stdio:'inherit'});
 }
 const outputSha256=fingerprint(candidate), final=scan(candidate);
 if(outputSha256!==fingerprint(candidate)||(copy&&outputSha256!==fingerprint(input)))throw Error('Output changed during review');
 if(copy)fs.renameSync(stage,output);
 stage=null;
 fs.writeFileSync(receipt,JSON.stringify({schema:1,source,final,outputSha256},null,2)+'\n',{flag:'wx'});
 // TIMESTAMP START 2026-12-23T19:58:11-05:00 | REVISION R000019
 accepted=true;
 // TIMESTAMP END 2026-12-23T19:58:11-05:00 | REVISION R000019
}catch(error){
 // TIMESTAMP START 2026-12-23T19:58:11-05:00 | REVISION R000019
 fs.rmSync(receipt,{force:true});
 // TIMESTAMP END 2026-12-23T19:58:11-05:00 | REVISION R000019
 if(compileStarted && fs.existsSync(output) && !fs.lstatSync(output).isSymbolicLink()){
  if(compiling){
   const isolated=fs.mkdtempSync('.pre-slop/rejected-');
   fs.renameSync(output,path.join(isolated,'output'));
   console.error('Rejected new output preserved outside the publishing directory:',isolated);
  }else if(backup && fs.existsSync(backup)){
   const isolated=fs.mkdtempSync('.pre-slop/rejected-');
   try{
    fs.renameSync(output,path.join(isolated,'output'));
    if(priorReceipt)fs.writeFileSync(path.join(isolated,'prior-receipt.json'),priorReceipt);
    fs.renameSync(backup,output);
    console.error('Rebuild failed; rejected output preserved outside the publishing directory:',isolated);
    console.error('Prior output restored for preservation ONLY. Active receipt was NOT restored; output is stale and must NOT be deployed until a clean checked build passes.');
   }catch(restoreError){
    restoreFailed=true;
    console.error('Failed to restore prior output; preserved backup retained at:',backupDir);
    // TIMESTAMP START 2026-12-23T20:05:45-05:00 | REVISION R000020
    console.error(fs.existsSync(output)?'Publishing path still exists and is unverified; preserve it before recovery:':'Publishing path is missing; recover only from the retained backup:',output);
    // TIMESTAMP END 2026-12-23T20:05:45-05:00 | REVISION R000020
    throw restoreError;
   }
  }else if(!copy){
   console.error('Rebuild failed; active receipt was removed. Existing unverified output was not removed and must not be deployed:',output);
  }
 }else if(compileStarted && backup && fs.existsSync(backup)){
  try{
   fs.renameSync(backup,output);
   console.error('Rebuild failed; prior output restored for preservation ONLY. Active receipt was NOT restored; output is stale and must NOT be deployed.');
  }catch(restoreError){
   restoreFailed=true;
   console.error('Failed to restore prior output; preserved backup retained at:',backupDir);
    // TIMESTAMP START 2026-12-23T20:05:45-05:00 | REVISION R000020
    console.error(fs.existsSync(output)?'Publishing path still exists and is unverified; preserve it before recovery:':'Publishing path is missing; recover only from the retained backup:',output);
    // TIMESTAMP END 2026-12-23T20:05:45-05:00 | REVISION R000020
   throw restoreError;
  }
 }
 throw error;
}finally{
 if(stage)fs.rmSync(stage,{recursive:true,force:true});
 // TIMESTAMP START 2026-12-23T19:58:11-05:00 | REVISION R000019
 if(backupDir && !restoreFailed && (accepted || !compileStarted || !backup || !fs.existsSync(backup)))fs.rmSync(backupDir,{recursive:true,force:true});
 // TIMESTAMP END 2026-12-23T19:58:11-05:00 | REVISION R000019
 fs.rmdirSync(lock);
}
// TIMESTAMP END 2026-12-23T19:27:11-05:00 | REVISION R000017
