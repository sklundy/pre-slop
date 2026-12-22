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
