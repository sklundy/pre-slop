const {test}=require('node:test');
const {strict:assert}=require('node:assert');
const {spawnSync}=require('node:child_process');
const fs=require('node:fs'), path=require('node:path'), z=require('node:zlib');
const work = fs.mkdtempSync(path.join(require('node:os').tmpdir(),'pre-slop-image-'));
require('node:test').after(()=>fs.rmSync(work,{recursive:true,force:true}));
function u32(num){const b=Buffer.alloc(4);b.writeUInt32BE(num);return b;}
function chunk(tag,bytes) {
  const payload=Buffer.concat([Buffer.from(tag),bytes]);
  return Buffer.concat([u32(bytes.length),payload,u32(z.crc32(payload))]);
}
// Construct independent encoded test data. Includes hidden RGB, partial alpha and opaque pixels.
function png(name,{red=255,alpha=100,width=18,level=9,extra=[]}={}) {
 const raw=Buffer.concat(Array.from({length:15},()=>Buffer.concat([Buffer.from([0,red,45,56,0,90,142,18,alpha]),Buffer.alloc((width-2)*4,255)])));
 const out=Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',Buffer.concat([u32(width),u32(15),Buffer.from([8,6,0,0,0])])),...extra,chunk('IDAT',z.deflateSync(raw,{level})),chunk('IEND',Buffer.alloc(0))]);
 const where=path.join(work,name+'.png');
 fs.writeFileSync(where,out);
 return where;
}
const src=png('source',{level:0});
for(const [name,options,accepted] of [
 ['identical',{},true],['lost alpha',{alpha:255},false],['invisible RGB changed',{red:254},false],
 ['dimensions changed',{width:17},false],['different gamma',{extra:[chunk('gAMA',u32(45455))]},false],
 ['same size',{level:0},false],['alpha differs by one',{alpha:99},false]]){
 test(name,()=>{
   const p=spawnSync('python3',['skills/pre-slop/scripts/verify-image.py',src,png(name,options)],{encoding:'utf8'});
   const output=JSON.parse(p.stdout);
   assert.equal(p.status,accepted?0:1,p.stderr+p.stdout);
   if (accepted) assert(output.equivalent&&output.bytes_saved>0);
   else assert(output.keep_original);
 });
}
