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
function fingerprint(dir){
 const hash=crypto.createHash('sha256');
 function visit(file){
  const s=fs.lstatSync(file);
  if(s.isDirectory())for(const n of fs.readdirSync(file).sort())visit(path.join(file,n));
  else if(s.isFile())hash.update(JSON.stringify([path.relative(dir,file),s.size])).update(fs.readFileSync(file));
  else throw Error('Unexpected file type '+file);
 }
 visit(dir);
 return hash.digest('hex');
}
const lock='.pre-slop/build.lock';
fs.mkdirSync(lock);
let stage, compiling=false;
try{
 if(copy && fs.existsSync(output)){
  if(!fs.existsSync(receipt)||JSON.parse(fs.readFileSync(receipt,'utf8')).outputSha256!==fingerprint(output))throw Error('Preserve unexpected build/ contents before rebuilding');
  fs.rmSync(output,{recursive:true});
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
  execFileSync(process.execPath,[manager,'run','pre-slop:compile',...process.argv.slice(2).length?['--',...process.argv.slice(2)]:[]],{stdio:'inherit'});
 }
 const outputSha256=fingerprint(candidate), final=scan(candidate);
 if(outputSha256!==fingerprint(candidate)||(copy&&outputSha256!==fingerprint(input)))throw Error('Output changed during review');
 if(copy)fs.renameSync(stage,output);
 stage=null;
 fs.writeFileSync(receipt,JSON.stringify({schema:1,source,final,outputSha256},null,2)+'\n',{flag:'wx'});
}catch(error){
 if(compiling && fs.existsSync(output) && !fs.lstatSync(output).isSymbolicLink()){
  const isolated=fs.mkdtempSync('.pre-slop/rejected-');
  fs.renameSync(output,path.join(isolated,'output'));
  console.error('Rejected new output preserved outside the publishing directory:',isolated);
 }
 throw error;
}finally{
 if(stage)fs.rmSync(stage,{recursive:true,force:true});
 fs.rmdirSync(lock);
}
