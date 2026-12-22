const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const {spawnSync} = require('node:child_process');
const root=path.resolve(__dirname,'../skills/pre-slop/scripts');
test('deployment checks run before command and fail closed',t=>{
  const cwd=fs.mkdtempSync(path.join(os.tmpdir(),'gate-'));
  t.after(()=>fs.rmSync(cwd,{recursive:true,force:true}));
  const file=name=>path.join(cwd,name);
  const gate=path.join(root,'deploy.cjs');
  function run(command=gate,code='process.exit(9)'){
    const r=spawnSync(process.execPath,[command,'--',process.execPath,'-e',code],{cwd,encoding:'utf8'});
    return r.status;
  }
  assert.equal(run(),1);
  for(const html of ['<img src="a">','<meta name="viewport" content="user-scalable=no">','<img alt="" loading="lazy" fetchpriority="high">']){
    fs.writeFileSync(file('index.html'),html);
    assert.equal(run(),2,html);
  }
  fs.writeFileSync(file('index.html'),'<img alt="Tree" src="a">');
  assert.equal(run(),9);
  assert.equal(run(gate,'process.exit(0)'),0);
  fs.copyFileSync(gate,file('deploy.cjs'));
  fs.writeFileSync(file('detect.cjs'),'throw Error("corrupt")');
  assert.equal(run(file('deploy.cjs')),1);
});
