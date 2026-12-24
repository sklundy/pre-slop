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
  // TIMESTAMP START 2026-12-23T20:05:45-05:00 | REVISION R000020
  const openRe=/<(?:img|Image)\b/gi;
  const attrRe=/^\s*(loading|fetchpriority)\s*=\s*(?:"(lazy|high)"|'(lazy|high)'|\{\s*(?:"(lazy|high)"|'(lazy|high)'|\x60(lazy|high)\x60)\s*\})/i;
  for(let m; (m=openRe.exec(code));) {
    let i=m.index+m[0].length, depth=0, quote='', limit=Math.min(code.length,m.index+4096);
    let lazy=false, high=false, closed=false, boundary=false;
    const templates=[];
    while(i<limit) {
      const ch=code[i];
      if(!quote && depth===0 && (boundary || /\s/.test(ch))){
        const attr=code.slice(i,limit).match(attrRe);
        if(attr){const name=attr[1].toLowerCase(),value=attr.slice(2).find(Boolean)?.toLowerCase();if(name==='loading'&&value==='lazy')lazy=true;if(name==='fetchpriority'&&value==='high')high=true;}
      }
      boundary=false;
      if(quote) {
        if(ch==='\\'){i+=2;continue;}
        if(quote==='\x60' && ch==='$' && code[i+1]==='{'){
          templates.push(depth);depth++;quote='';i+=2;continue;
        }
        if(ch===quote){quote='';boundary=depth===0;}
      }else if(ch==='"'||ch==="'"||ch==='\x60'){
        quote=ch;
      }else if(depth>0 && ch==='/' && /(?:=>|[=(,:;!?&|{\[]|(?<![\w$])(?:return|throw|case))\s*$/.test(code.slice(m.index,i)) && !/\.\s*(?:return|throw|case)\s*$/.test(code.slice(m.index,i))){
        let j=i+1,inClass=false,finished=false;
        for(;j<limit;j++){
          const c=code[j];
          if(c==='\\'){j++;continue;}
          if(c==='\n'||c==='\r')break;
          if(c==='[')inClass=true;
          else if(c===']')inClass=false;
          else if(c==='/'&&!inClass){finished=true;break;}
        }
        if(!finished)throw Error('Unverified regular expression in image tag; inspect full tag.');
        i=j+1;continue;
      }else if(ch==='{'){
        depth++;
      }else if(ch==='}'&&depth>0){
        depth--;
        if(templates.length&&templates[templates.length-1]===depth){templates.pop();quote='\x60';}
        else boundary=depth===0;
      }else if(ch==='>'&&depth===0){
        i++;closed=true;break;
      }
      i++;
    }
    if(!closed && limit<code.length)throw Error('Image tag exceeds bounded review window; inspect full tag.');
    const tag=code.slice(m.index,i);
    if(lazy&&high){out.push({rule:'lazy-high', snippet:tag, fix:'Load the LCP image eagerly or remove high priority from offscreen media.'});}
  }
  // TIMESTAMP END 2026-12-23T20:05:45-05:00 | REVISION R000020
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
    // TIMESTAMP START 2026-12-23T19:27:10-05:00 | REVISION R000016
    const prior = new Map();
    for (const f of findings(d, before, file, config.ignoreRules)) {
      const key = JSON.stringify([f.rule, f.snippet ?? '']);
      prior.set(key, (prior.get(key) || 0) + 1);
    }
    for (const f of findings(d, after, file, config.ignoreRules)) {
      const key = JSON.stringify([f.rule, f.snippet ?? '']);
      if (prior.get(key)) {
        prior.set(key, prior.get(key) - 1);
        continue;
      }
      const list = block.has(f.rule) && !config.ignoreRules.includes(f.rule) ? errors : notes;
      list.add(JSON.stringify(file) + ' [' + f.rule + '] ' + f.fix);
    }
    if (/<(?:img|Image|meta)\b(?![^>]*>)/i.test(after)) {
      notes.add(JSON.stringify(file) + ' Incomplete or multiline tag in hunk; review full file after edit.');
    }
    // TIMESTAMP END 2026-12-23T19:27:10-05:00 | REVISION R000016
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
