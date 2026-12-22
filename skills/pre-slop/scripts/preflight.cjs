// Local Codex PreToolUse hook. No network or writes. Only inspects patch hunks.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');

function detector() {
  const file = path.join(__dirname, 'detect.cjs');
  const source = fs.readFileSync(path.join(__dirname,'../references/dependency.md'),'utf8');
  const lock = JSON.parse(source.split('\x60\x60\x60json\n')[1].split('\n\x60\x60\x60')[0]);
  const digest = createHash('sha256').update(fs.readFileSync(file)).digest('hex');
  if (digest !== lock.files['scripts/detect.cjs'].sha256) {
    throw Error('Unexpected detector version. Expected Unslop Anything ' + lock.tag + '.');
  }
  return require(path.resolve(file));
}

function* hunks(patch) {
  let file = '', before = [], after = [];
  for (const line of patch.replace(/\r\n/g, '\n').split('\n').concat('*** End Patch')) {
    if (line.startsWith('*** ') || line.startsWith('@@')) {
      if (file && before.join('\n') !== after.join('\n')) {
        yield {file, before: before.join('\n'), after: after.join('\n')};
      }
      before = [];
      after = [];
      if (line.startsWith('*** ')) {
        file = line.match(/^\*\*\* (?:Add File|Update File|Move to): (.+)$/)?.[1] || '';
      }
    } else if (file) {
      if (line.startsWith(' ') || line.startsWith('-')) before.push(line.slice(1));
      if (line.startsWith(' ') || line.startsWith('+')) after.push(line.slice(1));
    }
  }
}

function relevant(d, file) {
  return d.stackForFile(file) && !d.TEST_FILE.test(file) && !d.TEST_FILE_NATIVE.test(file) &&
    !file.split(/[/\\]/).some(part => d.TEST_DIR.test(part) ||
      /^(?:node_modules|dist|build|vendor|\.next|coverage|\.git|\.codex|Pods|__generated__)$/.test(part));
}

function findings(d, source, file, ignoreRules) {
  if (!source) return [];
  const stack = d.stackForFile(file);
  const kind = ['web','css'].includes(stack) ? 'web' :
    ['swift','kotlin','dart','xml'].includes(stack) ? 'mobile' : 'unknown';
  const out = d.scanSource(source, file, {kind, ignoreRules});
  if (!['web','js'].includes(stack)) return out;
  const code = d.blankComments(d.blankTemplateComments(source, file), d.stackForFile(file));
  for (const [tag] of code.matchAll(/<(?:img|Image)\b[^<>]*>/gi)) {
    if (/\sloading\s*=\s*["']lazy["']/i.test(tag) &&
        /\sfetchpriority\s*=\s*["']high["']/i.test(tag)) {
      out.push({rule:'lazy-high', fix:'Load the LCP image eagerly or remove high priority from offscreen media.'});
    }
  }
  if (/<a\s[^<>]*?\bhref\s*=\s*["']\s*javascript:/i.test(code)) {
    out.push({rule:'script-link', fix:'Use a real URL for navigation or a button for an action.'});
  }
  return out;
}

function inspect(event) {
  if (event.tool_name !== 'apply_patch' || !event.tool_input?.command) return;
  let d;
  const block = new Set(['zoom-disabled', 'img-no-alt', 'lazy-high']);
  const errors = new Set(), notes = new Set();
  for (const {file,before,after} of hunks(event.tool_input.command)) {
    d ??= detector();
    if (!relevant(d,file)) continue;
    if (before.length + after.length > 160000) {
      notes.add('Large hunk skipped. Check the changed file separately.');
      continue;
    }
    const root = path.resolve(event.cwd || process.cwd());
    const full = path.resolve(root,file);
    if (!full.startsWith(root + path.sep)) {
      notes.add('File outside the current directory. Review separately.');
      continue;
    }
    const config = d.loadConfig(path.dirname(full));
    if (d.ignoredPath(full, config)) continue;
    const prior = new Map();
    for (const f of findings(d, before, file, config.ignoreRules)) {
      prior.set(f.rule, (prior.get(f.rule) || 0) + 1);
    }
    for (const f of findings(d, after, file, config.ignoreRules)) {
      if (prior.get(f.rule)) {
        prior.set(f.rule, prior.get(f.rule) - 1);
        continue;
      }
      const list = block.has(f.rule) && !config.ignoreRules.includes(f.rule) ? errors : notes;
      list.add(JSON.stringify(file) + ' [' + f.rule + '] ' + f.fix);
    }
  }
  if (errors.size) return {permissionDecision:'deny', permissionDecisionReason:
    'Revise the proposed edit and retry. ' + [...errors].slice(0,6).join('\n')};
  if (notes.size) return {additionalContext:
    'Review these possible issues in context. ' + [...notes].slice(0,6).join('\n')};
}

module.exports = { detector, hunks, findings, relevant, inspect };

if (require.main === module) {
  let result;
  try {
    result = inspect(JSON.parse(fs.readFileSync(0,'utf8')));
  } catch (error) {
    result = {permissionDecision:'deny', permissionDecisionReason:'Pre-Slop could not verify the proposed edit. Check the installed detector. ' +
      String(error.message).split('\n')[0].slice(0,200)};
  }
  if (result) console.log(JSON.stringify({hookSpecificOutput:{hookEventName:'PreToolUse', ...result}}));
}
