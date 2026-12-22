'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const {execFileSync}=require('node:child_process');
const skill=path.resolve(__dirname,'../skills/pre-slop');
const {run}=require(path.join(skill,'scripts/lifecycle.cjs'));
const {detector}=require(path.join(skill,'scripts/preflight.cjs'));
const plan=(cwd,...args)=>JSON.parse(execFileSync('python3',['-B',path.join(skill,'scripts/guard.py'),'plan',...args],{cwd,encoding:'utf8'}));

test('every locked Unslop rule has a preventive choice and a remedy',()=>{
  const guide=fs.readFileSync(path.join(skill,'references/prevention.md'),'utf8');
  const rows=guide.split('\n').filter(line=>line.startsWith('| ')).slice(2);
  const ids=rows.flatMap(row=>row.split('|')[3].trim().split(', '));
  const upstream=detector().rules.map(r=>r.id).sort();
  assert.deepEqual(ids.sort(),upstream);
  const rules=plan(skill).rules;
  assert.deepEqual(rules.map(r=>r.id).sort(),upstream);
  assert(rules.every(rule=>rule.do && rule.do.length>10));
});

test('form guidance appears before the component exists',t=>{
  const root=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'pre-slop-plan-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const args=['--platform','web','--files','src/Checkout.tsx'];
  const {rules}=plan(root,...args);
  assert(rules.some(r=>r.id==='placeholder-label'));
  assert(!fs.existsSync(path.join(root,'src')));
  fs.mkdirSync(path.join(root,'.unslop-anything'));
  fs.writeFileSync(path.join(root,'.unslop-anything/config.json'),JSON.stringify({ignoreRules:['placeholder-label']}));
  assert(!plan(root,...args).rules.some(r=>r.id==='placeholder-label'));
});

test('prompt gives relevant first-draft guidance without waiting for a scan',()=>{
  const event=run({hook_event_name:'UserPromptSubmit',prompt:'Design a checkout form with a hero image'});
  const text=event.hookSpecificOutput.additionalContext;
  assert.match(text,/Label fields permanently/);
  assert.match(text,/alternative text/);
  assert.match(text,/native buttons/);
  assert.match(text,/guard.py plan/);
});

test('public plugin and marketplace refer to the same skill',()=>{
  const manifest=require('../plugin.json'), compat=require('../.codex-plugin/plugin.json');
  const entry=require('../.agents/plugins/marketplace.json').plugins[0];
  assert.equal(manifest.name,entry.name);
  assert.equal(manifest.version,compat.version);
  assert.equal(manifest.version,require('../package.json').version);
  assert.equal(manifest.repository,compat.repository);
  assert.equal(manifest.license,'MIT');
  assert(!manifest.author.email && !compat.author.email);
});
