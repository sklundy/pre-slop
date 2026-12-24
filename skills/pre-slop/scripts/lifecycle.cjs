'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {detector, findings, relevant} = require('./preflight.cjs');

function prompt(event) {
  if (!/\b(?:ui|ux|frontend|front[- ]end|web|websites?|sites?|pages?|apps?|screens?|themes?|templates?|shopify|landing|dashboards?|interfaces?|navigation|forms?|component[s]?|layouts?|mobile|android|swiftui|ios|react|vue|css|html|seo|a11y|accessibility|lcp|fcp|unslop|pre[- ]?slop)\b/i.test(event.prompt || '')) return;
  const areas = new Set(['Task', 'Truth', 'Controls']);
  const prompts = {
    Forms: /form|sign[ -]?(up|in)|input|checkout|registration|login/i,
    Images: /image|photo|hero|gallery|banner|shopify|lcp/i,
    Layout: /layout|dashboard|grid|cards?|page/i,
    Brand: /brand|style|theme|design|landing/i,
    Icons: /icon|symbol/i,
    Type: /font|typography|zoom|a11y|accessib/i,
    Motion: /animat|motion|transition/i,
    Navigation: /navigat|menu|mobile|android|ios|list/i
  };
  for(const [area,pattern] of Object.entries(prompts)) {
    if(pattern.test(event.prompt)) areas.add(area);
  }
  const guide=fs.readFileSync(path.join(__dirname,'../references/prevention.md'),'utf8');
  const advice=guide.split('\n').filter(row=>row.startsWith('| '))
    .map(row=>row.split('|').map(cell=>cell.trim()))
    .filter(row=>areas.has(row[1])).map(row=>row[2]);
  return [
    'For UI work use Pre-Slop before the first edit. Run guard.py plan for proposed paths. Apply Unslop remedies in the original design. Ignore this guidance for unrelated work.',
    ...advice,
    'Plan 4/4 for task path, truth, native fit, states and input, access and specificity. Account for WCAG 2.2 AA, LCP, FCP, lossless media with preserved alpha and public SEO. Check while building. Score the first working build before corrections and review the final version separately. Require evidence.'
  ].join('\n');
}

function post(event) {
  if (event.tool_name !== 'apply_patch' || !event.tool_input?.command) return;
  const root = fs.realpathSync(event.cwd || process.cwd());
  const d = detector();
  const paths = new Set();
  let image = false;
  // Include deletion-only hunks in updated files and follow explicit moves.
  for (const line of event.tool_input.command.split(/\r?\n/)) {
    const file = line.match(/^\*\*\* (?:Add File|Update File|Move to): (.+)$/)?.[1];
    if (!file) continue;
    if (/\.(png|webp|jpe?g|avif|gif|tiff?)$/i.test(file)) image = true;
    if (relevant(d,file)) paths.add(file);
  }
  if (!paths.size && !image) return;
  const notes = [];
  let unscanned = 0, scanned = 0, total = 0;
  for (const file of paths) {
    try {
      const full = fs.realpathSync(path.resolve(root,file));
      if (!full.startsWith(root + path.sep)) { unscanned++; continue; }
      const stat = fs.statSync(full);
      if (!stat.isFile() || stat.size > 500000 || scanned >= 20 || total + stat.size > 1500000) {
        unscanned++;
        continue;
      }
      const cfg = d.loadConfig(path.dirname(full));
      if (d.ignoredPath(full,cfg)) continue;
      total += stat.size;
      scanned++;
      const hits = findings(d,fs.readFileSync(full,'utf8'),file,cfg.ignoreRules);
      for (const f of hits) {
        if (notes.length >= 8) break;
        notes.push(JSON.stringify(file) + (f.line ? ' line ' + f.line : '') + ' [' + f.rule + '] ' + f.fix);
      }
    } catch {
      unscanned++;
    }
  }
  if (!(image || scanned || unscanned)) return;
  const report = ['Pre-Slop checked ' + scanned + ' complete file(s).'];
  if (notes.length) report.push('Review a sample of findings against the baseline and chart. Fix new issues in scope.', ...notes);
  if (unscanned) report.push('Check ' + unscanned + ' skipped, unavailable or oversized path(s) separately.');
  if (image) report.push('Check dimensions, profile and decoded RGBA against the original before replacing any asset.');
  report.push('For UI edits, verify the first working view and recheck the finished build. Static findings do not award points.');
  return report.join('\n');
}

function run(event) {
// TIMESTAMP START 2026-12-23T19:27:11-05:00 | REVISION R000018
  if (!event || typeof event !== 'object' || Array.isArray(event)) return;
// TIMESTAMP END 2026-12-23T19:27:11-05:00 | REVISION R000018
  const name = event.hook_event_name;
  if (!['UserPromptSubmit','PostToolUse'].includes(name)) return;
  let message;
  try { message = name === 'UserPromptSubmit' ? prompt(event) : post(event); }
  catch { message = 'Pre-Slop was unable to check the edit. Run the focused review separately.'; }
  if (message) return {hookSpecificOutput:{hookEventName:name,additionalContext:message}};
}

if (require.main === module) {
// TIMESTAMP START 2026-12-23T19:27:11-05:00 | REVISION R000018
  let event;
  try {
    event = JSON.parse(fs.readFileSync(0,'utf8'));
  } catch {
    console.error(JSON.stringify({error:'invalid-stdin-json',message:'Pre-Slop lifecycle hook received malformed JSON on stdin.'}));
    process.exitCode = 1;
    return;
  }
  if (!event || typeof event !== 'object' || Array.isArray(event)) {
    console.error(JSON.stringify({error:'invalid-stdin-event',message:'Pre-Slop lifecycle hook expected a JSON object on stdin.'}));
    process.exitCode = 1;
    return;
  }
  const output = run(event);
// TIMESTAMP END 2026-12-23T19:27:11-05:00 | REVISION R000018
  if (output) console.log(JSON.stringify(output));
}
module.exports = {run};
