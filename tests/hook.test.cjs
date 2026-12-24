'use strict';
const {test} = require('node:test');
const {strict:assert} = require('node:assert');
const {spawnSync} = require('node:child_process');
const path = require('node:path');
const work = require('node:fs').mkdtempSync(path.join(require('node:os').tmpdir(),'pre-slop-hook-'));
require('node:test').after(()=>require('node:fs').rmSync(work,{recursive:true,force:true}));
const script = path.join(__dirname, '../skills/pre-slop/scripts/preflight.cjs');
const config = require('../hooks/hooks.json');

function check(changes, tool = 'apply_patch', env = process.env) {
  const input = JSON.stringify({tool_name:tool, cwd:work,
    tool_input:{command:'*** Begin Patch\n' + changes + '\n*** End Patch\n'}});
  const p = spawnSync(process.execPath, [script], {input,env,encoding:'utf8',timeout:10000});
  assert.equal(p.status, 0, p.stderr || String(p.error));
  if (!p.stdout) return {};
  const h = JSON.parse(p.stdout).hookSpecificOutput;
  assert.equal(h.hookEventName, 'PreToolUse');
  assert(!h.updatedInput);
  return h;
}
const add = (text, file = 'home.html') => '*** Add File: ' + file + '\n+' + text.replace(/\n/g,'\n+');
test('configuration matches only patch tools', () => {
  const match = new RegExp(config.hooks.PreToolUse[0].matcher);
  assert(match.test('apply_patch') && !match.test('Bash'));
  assert.deepEqual(check(add('<img>'), 'Bash'), {});
});
for (const [name, text, file, rule] of [
  ['missing alt', '<img src="rose.png">', 'home.html', 'img-no-alt'],
  ['zoom locked', '<meta name="viewport" content="user-scalable=no">', 'index.html', 'zoom-disabled'],
  ['lazy priority mismatch', '<img loading="lazy"\nalt="Rose" fetchPriority="high" src={rose}/>', 'App.tsx', 'lazy-high'],
  // TIMESTAMP START 2026-12-23T19:27:10-05:00 | REVISION R000016
  ['lazy priority braced JSX', '<img alt="Rose" loading={"lazy"} fetchPriority={"high"} src={rose}/>', 'App.tsx', 'lazy-high'],
  ['lazy priority arrow attr', '<img alt="Rose" onClick={() => log()} loading="lazy" fetchPriority="high" src={rose}/>', 'App.tsx', 'lazy-high'],
  // TIMESTAMP END 2026-12-23T19:27:10-05:00 | REVISION R000016
  ['second file in one patch', null, null, 'img-no-alt']
]) {
  test(name, () => {
    const result = check(text ? add(text,file) : add('<p>Home</p>') + '\n' + add('<img src="rose.png">','hero.liquid'));
    assert.equal(result.permissionDecision,'deny');
    assert(result.permissionDecisionReason.includes('[' + rule + ']'));
  });
}
for (const [name,patch] of [
  ['decorative image', add('<img src="border.png" alt="">')],
  ['visible primary image', add('<img alt="Rose" fetchpriority="high" src="rose.png">')],
  ['lazy secondary image', add('<img alt="Rose" loading="lazy" src="rose.png">')],
  ['unrelated context', '*** Update File: home.html\n@@\n <img src="a.png">\n-old\n+new'],
  ['fix old markup', '*** Update File: home.html\n@@\n-<img src="a.png">\n+<img src="a.png" alt="Rose">'],
  ['test fixtures', add('<img src="a.png">','tests/test.html')],
  ['documentation', add('<img src="a.png">','help.md')],
  ['delete file', '*** Delete File: old.html']
]) test(name, () => assert.deepEqual(check(patch),{}));
test('adds advisory feedback for non-native controls and script links', () => {
  const h = check(add('<div onclick="act()">Choose</div>\n<a href="javascript:void(0)">Open</a>'));
  assert(!h.permissionDecision);
  assert.match(h.additionalContext,/clickable-div/);
  assert.match(h.additionalContext,/script-link/);
});
const fs = require('node:fs');
function fire(name, params) {
  const env = {...process.env,PLUGIN_ROOT:path.resolve(__dirname,'..')};
  const input = JSON.stringify({hook_event_name:name,cwd:work,...params});
  const {command} = config.hooks[name][0].hooks[0];
  const p = spawnSync('/bin/sh',['-c',command],{input,env,encoding:'utf8',timeout:10000});
  assert.equal(p.status,0,p.stderr);
  return p.stdout ? JSON.parse(p.stdout).hookSpecificOutput : {};
}
test('uses the bundled detector even if the environment points elsewhere', () => {
  assert.equal(check(add('<img src="a.png">'),'apply_patch',{...process.env,UNSLOP_DETECTOR:__filename}).permissionDecision,'deny');
});
test('injects UI guidance before coding', () => {
  const h = fire('UserPromptSubmit',{prompt:'Build a new registration page.'});
  assert.match(h.additionalContext,/before the first edit/);
  assert.match(h.additionalContext,/first working build/);
  assert.equal(h.hookEventName,'UserPromptSubmit');
});
test('leaves unrelated prompts alone', () => {
  assert.deepEqual(fire('UserPromptSubmit',{prompt:'Summarize this passage'}),{});
});
test('plugin pre-edit command denies missing alt', () => {
  const h=fire('PreToolUse',{tool_name:'apply_patch',tool_input:{command:add('<img src="x">')}});
  assert.equal(h.permissionDecision,'deny');
});
test('post-edit command reads the full file for context', () => {
  fs.writeFileSync(path.join(work,'part.html'),'<img\n src="a.png"\n >');
  const h=fire('PostToolUse',{tool_name:'apply_patch',tool_input:{command:'*** Update File: part.html\n@@\n- src="b.png"\n+ src="a.png"\n*** End Patch'}});
  assert.match(h.additionalContext,/img-no-alt/);
  assert.equal(h.hookEventName,'PostToolUse');
  assert(!h.permissionDecision);
});
test('explicit unverified message for out-of-scope paths',()=>{
  const h=fire('PostToolUse',{tool_name:'apply_patch',tool_input:{command:add('<p>Hi</p>','../detect.js')}});
  assert.match(h.additionalContext,/skipped/);
});
test('no synthetic score when all checks are clean',()=>{
  fs.writeFileSync(path.join(work,'clean.html'),'<img src="a.png" alt="Rose">');
  const h=fire('PostToolUse',{tool_name:'apply_patch',tool_input:{command:add('<img src="a.png" alt="Rose">','clean.html')}});
  assert.doesNotMatch(h.additionalContext,/24\/24|img-no-alt/);
});
test('multi-hunk and multiple file coverage',()=>{
  const h=check('*** Update File: home.html\n@@\n-hello\n+world\n@@\n+<img src="hero.png">');
  assert.equal(h.permissionDecision,'deny');
});
// TIMESTAMP START 2026-12-23T19:27:10-05:00 | REVISION R000016
test('different old and new missing alt in same hunk does not silently pass',()=>{
  const h=check('*** Update File: home.html\n@@\n-<img src="old.png">\n+<img src="new.png">');
  assert.equal(h.permissionDecision,'deny');
  assert.match(h.permissionDecisionReason,/\[img-no-alt\]/);
});
test('incomplete multiline tag in hunk emits review note',()=>{
    // TIMESTAMP START 2026-12-23T19:58:11-05:00 | REVISION R000019
  const h=check('*** Update File: home.html\n@@\n+<img alt="Rose" src="hero.png"');
  assert.match(h.additionalContext || h.permissionDecisionReason,/Incomplete or multiline tag|\[img-no-alt\]/);
  // TIMESTAMP END 2026-12-23T19:58:11-05:00 | REVISION R000019
});
// TIMESTAMP END 2026-12-23T19:27:10-05:00 | REVISION R000016
// TIMESTAMP START 2026-12-23T19:27:11-05:00 | REVISION R000018
const lifecycleScript = path.join(__dirname, '../skills/pre-slop/scripts/lifecycle.cjs');
test('lifecycle reports structured diagnostic on malformed stdin JSON',()=>{
  const p = spawnSync(process.execPath, [lifecycleScript], {input:'{not valid json',encoding:'utf8',timeout:10000});
  assert.equal(p.status, 1);
  assert.equal(p.stdout, '');
  const diag = JSON.parse(p.stderr);
  assert.equal(diag.error, 'invalid-stdin-json');
  assert(!/SyntaxError|at JSON\.parse/.test(p.stderr));
});
test('lifecycle reports structured diagnostic on non-object stdin JSON',()=>{
  const p = spawnSync(process.execPath, [lifecycleScript], {input:'null',encoding:'utf8',timeout:10000});
  assert.equal(p.status, 1);
  assert.equal(p.stdout, '');
  const diag = JSON.parse(p.stderr);
  assert.equal(diag.error, 'invalid-stdin-event');
});
test('lifecycle preserves normal hook output on valid stdin JSON',()=>{
  const input = JSON.stringify({hook_event_name:'UserPromptSubmit',cwd:work,prompt:'Build a login form.'});
  const p = spawnSync(process.execPath, [lifecycleScript], {input,encoding:'utf8',timeout:10000});
  assert.equal(p.status, 0, p.stderr);
  const out = JSON.parse(p.stdout).hookSpecificOutput;
  assert.equal(out.hookEventName, 'UserPromptSubmit');
  assert.match(out.additionalContext, /before the first edit/);
});
// TIMESTAMP END 2026-12-23T19:27:11-05:00 | REVISION R000018

 // TIMESTAMP START 2026-12-23T19:58:11-05:00 | REVISION R000019
test('quoted alt text is not mistaken for image attributes',()=>{
  const h=check(add(`<img alt="contains loading='lazy' fetchpriority='high' as text" src="rose.png" />`,'view.tsx'));
  assert.notEqual(h.permissionDecision,'deny');
});
test('oversize image tag cannot silently pass',()=>{
  const h=check(add('<img alt="'+'x'.repeat(4200)+'" loading="lazy" fetchPriority="high" />','view.tsx'));
  assert.equal(h.permissionDecision,'deny');
  assert.match(h.permissionDecisionReason,/bounded review window/);
});
 // TIMESTAMP END 2026-12-23T19:58:11-05:00 | REVISION R000019

// TIMESTAMP START 2026-12-23T20:05:45-05:00 | REVISION R000020
for(const [name,tag,file] of [["regex", "<img alt=\"Rose\" onChange={e => /['\"}]/.test(e.target.value)} loading={\"lazy\"} fetchPriority={\"high\"}/>", "view.tsx"], ["adjacent", "<img alt=\"\"loading=\"lazy\"fetchpriority=\"high\">", "view.html"], ["property division", "<img alt=\"Rose\" width={obj?.return / 2} loading={\"lazy\"} fetchPriority={\"high\"}/>", "view.tsx"], ["nested template", "<img alt=\"Rose\" className={`a-${cond ? `b-${\"}\"}` : \"b\"}`} loading={\"lazy\"} fetchPriority={\"high\"}/>", "view.tsx"]]){
  test('focused review: '+name,()=>{const h=check(add(tag,file));assert.equal(h.permissionDecision,'deny');assert.match(h.permissionDecisionReason,/\[lazy-high\]/);});
}
// TIMESTAMP END 2026-12-23T20:05:45-05:00 | REVISION R000020
