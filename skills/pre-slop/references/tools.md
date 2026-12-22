# Running the checks

Paths below start at the skill directory. Use absolute paths when running commands in the project. Do not copy customer data, visit restricted pages or upload assets to external analyzers for these checks.

## During coding

Run `node scripts/detect.cjs --platform web --json path/to/changed/file` for web files. Use the correct platform for native or shared code. The [dependency manifest](dependency.md) pins the MIT-licensed detector and its guides to the same GitHub commit. Use [the guard](guard.md) before applying edits. Findings can produce exit 2 and need contextual review. Preserve the chart and agreed ignores. Report unreadable or skipped files.

Where enabled and trusted, the plugin's Codex hooks add UI guidance when a relevant prompt begins. They check proposed apply_patch hunks, then review complete changed files inside the current working directory. They skip oversized inputs, unsupported paths and common build or test files. New missing alt, locked zoom and lazy plus high-priority image findings can reject a patch. Other findings are advisory. Hooks require Node.js 20 or newer. A missing hook, warning or silent result is never evidence of compliance.

## Images

Use `python3 scripts/verify-image.py original.png candidate.webp` with Pillow. This read-only verifier accepts a smaller lossless still PNG or WebP when dimensions, orientation, supported color metadata and every decoded channel match. It also accepts a JPEG as a reference. It conservatively rejects unsupported precision, animation and metadata changes. If it cannot verify equivalence keep the original. Check the delivered file too.

## Rendered web pages

In a trusted Playwright test, load the module with `const check = require('/absolute/path/to/scripts/page-check.cjs')`. Navigate through the project's normal test setup. Wait for the actual page to settle, then run `await check(page, {publicPage: true})` before interacting. Omit the option for nonpublic pages. Repeat at the relevant sizes. The helper does not navigate or install dependencies. It reports DOM clues, provisional paint timing and any results from an already-loaded axe instance. A null result means unavailable. Verify the actual response status, headers, crawlability, content, assistive output and keyboard behavior separately. This snapshot cannot establish field percentiles or award an Unslop score.
