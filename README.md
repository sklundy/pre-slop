# Pre-Slop

**Apply Unslop’s fixes before Codex writes the first draft.**

Pre-Slop is an independent Codex plugin built on [Unslop Anything](https://github.com/erkamyaman/unslop-anything) by Erkam Yaman. Give it the paths you intend to edit and it can suggest the relevant design choices before those files exist. It checks proposed edits and compares the first working interface with the finished version.

For example, if a checkout form needs an email address, start with a visible label, a native email input, a useful error message and a way to retry without losing the address. Check that path by keyboard on the first working build. Then repeat the review after the last change.

## How Pre-Slop uses Unslop Anything

| Dependency | What it provides |
| --- | --- |
| [Unslop Anything v4.0.0](https://github.com/erkamyaman/unslop-anything/releases/tag/v4.0.0) | The detector, its suggested fixes, platform guidance and six-part review rubric |
| [Pinned source](https://github.com/erkamyaman/unslop-anything/tree/8d23bbf9f3dbe877ebd1f934147da6d534c17b06/skills/unslop-anything) | A reproducible snapshot of 19 files, including the upstream MIT license |
| [Dependency manifest](skills/pre-slop/references/dependency.md) | The commit, source paths and SHA-256 checksums for every bundled upstream file |

The detector and guides ship with the plugin. A separate Unslop installation is optional. Pre-Slop adds [first-draft guidance for all 55 rules](skills/pre-slop/references/prevention.md), proposed-edit checks, web measurements and lossless image verification. See [attribution](THIRD_PARTY_NOTICES.md).

## Install in Codex

Use a recent Codex CLI with plugin support. The local hooks need Node.js 20 or later and a POSIX shell. The planning and verification commands use Python 3.10 or later.

```sh
codex plugin marketplace add sklundy/pre-slop
codex plugin add pre-slop@pre-slop
```

Review the [hook definitions](hooks/hooks.json) and their scripts. Approve the hooks you want in **Settings → Hooks** or with `/hooks` in the CLI. In a new task, try this prompt.

> Use Pre-Slop to build the checkout form. Plan for slow requests, invalid addresses and keyboard input before writing. Score the first working version and the final version separately.

If you already have the repository locally, replace the first command with `codex plugin marketplace add "$PWD"` from its root. To load only the [skill](skills/pre-slop/SKILL.md), install the entire `skills/pre-slop` directory in a supported skills directory. This leaves the local plugin hooks out.

## Try it from a checkout

Run these from the repository root. No browser or API key is needed for the first two commands.

```sh
GUARD="$PWD/skills/pre-slop/scripts/guard.py"
python3 "$GUARD" verify
python3 "$GUARD" plan --platform web --files src/Checkout.tsx src/checkout.css
python3 "$GUARD" prepare
```

- **verify** checks every bundled upstream file against its recorded digest.
- **plan** lists applicable remedies for the proposed files and respects the project's Unslop ignores. Run it from the project root when working in another project.
- **prepare** checks GitHub for a newer stable release. It retrieves a missing detector only from the pinned commit and verifies its digest. Use `prepare --offline` with a complete local copy. New versions go through [review and testing](CONTRIBUTING.md#updating-unslop-anything) before adoption.

### Check a proposed change

The following dry run needs the Codex `apply_patch` command on PATH. It should reject the proposed image with `img-no-alt` and exit 2. No project file is written.

```sh
python3 "$GUARD" check <<'PATCH'
*** Begin Patch
*** Add File: example.html
+<img src="orchard.png">
*** End Patch
PATCH
```

Give the image an accurate alternative, or use empty alt text for decoration. Repeat the check. Use `apply` instead of `check` when you intend to write the approved patch. Exit 1 indicates a tool or input error.

The checked path compares complete before and after files. It blocks new missing alt text, disabled zoom and conflicts between lazy loading and high image priority. Other findings need review. Use the [guard guide](skills/pre-slop/references/guard.md) for supported paths, patch formats and fallback checks.

[Cloud-orchestrated Codex tasks](https://learn.chatgpt.com/docs/plugins) do not run local plugin hooks. The skill directs those tasks through the checked path. Shell writes, generators, third-party tools and people can edit files independently. Review the rendered app and run the project tests as well.

## What counts as success

Design for **24/24 on the first working build**. Record the first score before fixes and rerun the same review on the final build. Give up to four points each for task path, truth, native fit, states and input, access, and specificity. [Score from observed evidence](skills/pre-slop/references/rubric.md). Mark unverified outcomes explicitly. A clean detector scan cannot award a score.

Track these separately from the score.

- **Performance.** Target p75 LCP ≤2.5 seconds and FCP ≤1.8 seconds for mobile and desktop separately, or stricter project budgets. Report lab measurements separately from field data.
- **Images.** Keep originals. Accept smaller lossless replacements only after verifying dimensions, color metadata and decoded pixels, including alpha and hidden RGB.
- **Accessibility.** Design for WCAG 2.2 AA. Exercise keyboard, focus, screen readers, contrast and zoom.
- **SEO.** Check the intended public pages for useful HTML, titles, headings, crawlable links, canonicals and accurate metadata. Preserve private routes and intentional indexing restrictions.

See [web checks](skills/pre-slop/references/web.md) and [optional tools](skills/pre-slop/references/tools.md) for Playwright and Pillow examples.

## Contributing and license

See [CONTRIBUTING.md](CONTRIBUTING.md) for the test suite and update process. Original Pre-Slop code is [MIT licensed](LICENSE). The bundled upstream files retain [Erkam Yaman's MIT license](skills/pre-slop/scripts/LICENSE-unslop.txt).
