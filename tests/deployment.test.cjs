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
  // TIMESTAMP START 2026-12-23T19:27:10-05:00 | REVISION R000016
  fs.unlinkSync(file('index.html'));
  for(const jsx of [
    '<img alt="Rose" loading={"lazy"} fetchPriority={"high"} src={rose} />',
    '<img alt="Rose" onClick={() => log()} loading="lazy" fetchPriority="high" src={rose} />',
    '<img alt="Rose" onClick={() => log()} loading={`lazy`} fetchPriority={`high`} src={rose} />'
  ]){
    fs.writeFileSync(file('App.tsx'),jsx);
    assert.equal(run(),2,jsx);
  }
  // TIMESTAMP START 2026-12-23T19:58:11-05:00 | REVISION R000019
  fs.writeFileSync(file('App.tsx'),`<img alt="contains loading='lazy' fetchpriority='high' as text" src="rose.png" />`);
  assert.equal(run(),9,'attribute-like text inside quoted alt is not an actual attribute');
  fs.writeFileSync(file('App.tsx'),'<img alt="'+ 'x'.repeat(4200)+'" loading="lazy" fetchPriority="high" />');
  assert.equal(run(),1,'long tag must fail closed, not silently pass');
  // TIMESTAMP END 2026-12-23T19:58:11-05:00 | REVISION R000019
  // TIMESTAMP START 2026-12-23T20:05:45-05:00 | REVISION R000020
  fs.unlinkSync(file('App.tsx'));
  for(const [name,tag,filename] of [["regex", "<img alt=\"Rose\" onChange={e => /['\"}]/.test(e.target.value)} loading={\"lazy\"} fetchPriority={\"high\"}/>", "view.tsx"], ["adjacent", "<img alt=\"\"loading=\"lazy\"fetchpriority=\"high\">", "view.html"], ["property division", "<img alt=\"Rose\" width={obj?.return / 2} loading={\"lazy\"} fetchPriority={\"high\"}/>", "view.tsx"], ["nested template", "<img alt=\"Rose\" className={`a-${cond ? `b-${\"}\"}` : \"b\"}`} loading={\"lazy\"} fetchPriority={\"high\"}/>", "view.tsx"]]){fs.writeFileSync(file(filename),tag);assert.equal(run(),2,name);fs.unlinkSync(file(filename));}
  fs.writeFileSync(file('App.tsx'),'<main>test</main>');
  // TIMESTAMP END 2026-12-23T20:05:45-05:00 | REVISION R000020
  fs.unlinkSync(file('App.tsx'));
  // TIMESTAMP END 2026-12-23T19:27:10-05:00 | REVISION R000016
  fs.writeFileSync(file('index.html'),'<img alt="Tree" src="a">');
  assert.equal(run(),9);
  assert.equal(run(gate,'process.exit(0)'),0);
  fs.copyFileSync(gate,file('deploy.cjs'));
  fs.writeFileSync(file('detect.cjs'),'throw Error("corrupt")');
  assert.equal(run(file('deploy.cjs')),1);
});
