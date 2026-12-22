# Pre-Slop

Pre-Slop helps Codex plan a UI before the first draft. This independent plugin uses [Unslop Anything](https://github.com/erkamyaman/unslop-anything) to catch problems like missing alt text **before Codex writes the file**.

**Pre-Slop is free.** No, I don’t have a crypto coin under this name or any other name. There are no premium features. No BS. If someone asks you to buy a Pre-Slop coin or pay to unlock features, it’s a scam. It’s just free.

[Install in Codex](#install-in-codex), [update the plugin](#update-a-git-marketplace-install) or [install from a local checkout](#install-from-a-local-checkout). You can also [try a sample edit](#try-it-from-a-checkout) or [use the manual checklist](AGENT-INSTRUCTIONS.md).

## Install in Codex

Use Git, a POSIX shell and a Codex CLI with plugin support. Local hooks and examples need Node.js 20+. Examples run from a cloned repository also need Python 3.10+.

```sh
codex plugin marketplace \
  add sklundy/pre-slop
codex plugin add \
  pre-slop@pre-slop
codex plugin list \
  --marketplace pre-slop
```

Look for `pre-slop@pre-slop` and its installed version. The commands above follow the repository’s default branch. This README covers **1.5.0**. The [v1.3.0 release](https://github.com/sklundy/pre-slop/releases/tag/v1.3.0) predates the project installer.

Review the [hook definitions](hooks/hooks.json) and their scripts before approving hooks in **Settings → Hooks** or `/hooks`. An enabled plugin alone doesn’t prove a hook ran. [Cloud-orchestrated Codex tasks](https://learn.chatgpt.com/docs/plugins) use the skill without local hooks. Edits from other tools, shell commands and generators still need review.

### Update a Git marketplace install

```sh
codex plugin marketplace \
  upgrade pre-slop
codex plugin add \
  pre-slop@pre-slop
codex plugin list \
  --marketplace pre-slop
```

Check the version and review changed hooks. Project files installed earlier need separate review.

**Still on 1.3.0?** An upgrade follows the configured Git ref. If you pinned `v1.3.0`, a successful upgrade keeps that version. To try the project installer without changing the pin, [use a separate checkout of the default branch](#try-it-from-a-checkout).

### Install from a local checkout

If the marketplace download fails, stop at that command and check your connection. If you have a complete, trusted checkout, you can use it as a local marketplace. From the checkout root, run these commands in a fresh Codex configuration.

```sh
codex plugin marketplace \
  add "$PWD"
codex plugin add \
  pre-slop@pre-slop
codex plugin list \
  --marketplace pre-slop
```

If the CLI says the marketplace is “not configured as a Git marketplace”, update the local checkout. Repeat the last two commands above to refresh the installed copy and confirm its version.

## Try it from a checkout

Start in the directory where you want the checkout and run `git clone https://github.com/sklundy/pre-slop.git`. If you already have a checkout, start in its parent directory and adjust `cd pre-slop` below to match its folder name. Use the same shell for the rest of the examples. You can try them without installing the plugin.

```sh
cd pre-slop
skill=skills/pre-slop
S="$PWD/$skill/scripts"
GUARD="$S/guard.py"
SETUP="$S/bootstrap.py"
python3 "$GUARD" verify
python3 "$GUARD" plan \
  --platform web --files \
  src/Checkout.tsx \
  src/checkout.css
```

`verify` should report 19 verified files. `plan` lists fixes for the proposed paths even if the files don’t exist yet. In another project, run the plan from that project’s root so it sees the project’s ignores.

### Check a proposed change

[Set `GUARD` in your shell](#try-it-from-a-checkout) first. Use a directory without `example.html` and make sure the Codex `apply_patch` command is on your `PATH`.

```sh
python3 "$GUARD" check \
  <<'PATCH'
*** Begin Patch
*** Add File: example.html
+<img src="orchard.png">
*** End Patch
PATCH
```

Expect `deny`, `img-no-alt` and exit 2. For a photo of apple blossoms, retry with a description.

```sh
python3 "$GUARD" check \
  <<'PATCH'
*** Begin Patch
*** Add File: example.html
+<img src="orchard.png"
+  alt="Apple blossoms">
*** End Patch
PATCH
```

Expect `pass`, `"applied": false` and exit 0. Neither check writes the file. Use `apply` only when you intend to write it.

Exit 1 means the check couldn’t complete. If `command -v apply_patch` prints nothing, use a Codex environment that supplies it or follow the [guard guide](skills/pre-slop/references/guard.md) for checking a separate draft.

The guard blocks new missing alt text, disabled zoom and lazy loading combined with high image priority. Review other findings in context. Markdown is outside the detector’s coverage.

## Give this to your coding agent

Use this prompt to test a checkout form with the [six review criteria](#what-counts-as-success).

> Use Pre-Slop before the first edit. Build a checkout form with a visible email label. Keep the address on a failed request and offer a retry. Test invalid input, slow requests and keyboard navigation. Score the first working form out of 24 before fixes and repeat the review at the end. Explain each score and any gaps.

For manual use, paste the [complete instructions](AGENT-INSTRUCTIONS.md) into a session or append them to your project’s [Codex `AGENTS.md`](https://developers.openai.com/codex/guides/agents-md/) or [Claude Code `CLAUDE.md`](https://code.claude.com/docs/en/memory). Keep existing instructions. The checklist works without hooks. For the skill alone, copy the entire `skills/pre-slop` directory with its [skill instructions](skills/pre-slop/SKILL.md) into a supported skills directory.

## Set up checks before the first build

Keep the [project installer](skills/pre-slop/scripts/bootstrap.py) with the other files in the same release’s `scripts/` directory. It can change build scripts and add project instructions. Preview changes in the **target project** before applying them. Both examples use npm. First, [set the installer path in your shell](#try-it-from-a-checkout) using the `SETUP` variable.

### Try a static site in a new folder

Start with an empty temporary directory outside the repository.

```sh
demo=$(mktemp -d) &&
  cd "$demo" &&
  python3 "$SETUP" --static
```

Confirm you’re in the new directory. If the preview says `static`, install the checks and give the build a page to check.

```sh
python3 "$SETUP" --static \
  --apply &&
mkdir dist &&
echo '<h1>Orchard</h1>' \
  > dist/index.html &&
npm run build
```

Expect source and output checks, `build/index.html` and `.pre-slop/receipt.json`. Publish only `build/`. Keep the receipt with the matching source. Your shell is now in the demo directory.

### Use an existing npm build

From the root of a project with a `build` script that writes to `dist/`, run the preview first. For a GitHub project, include `--github` on both installer commands to add a read-only workflow. Omit it elsewhere.

```sh
python3 "$SETUP" --github
```

If you see `custom`, stop here. There’s no generated build script. For plain HTML without a build script, preview again with `--static`. Otherwise connect checks to your own build and upload steps.

Continue only for `framework`. Check that the preview names the folder your compiler writes. For a different directory, check the [supported output paths](skills/pre-slop/references/deployment.md) and set `--output` in both commands before the first installation. If the preview still shows the old directory, stop and [review the saved build profile](skills/pre-slop/references/deployment.md#check-the-output-directory). For `dist/`, continue below.

```sh
python3 "$SETUP" --github \
  --apply &&
npm run build
```

If `postbuild` changes the generated files, the receipt describes the earlier output. [Check the finished directory](skills/pre-slop/references/deployment.md#check-the-output-directory) before packaging.

### When a build stops

- **No supported files checked** means the scan found nothing it could check. Confirm the working directory, input files and ignores. In the static example, check that `dist/index.html` exists.
- **A blocked file** appears in the scan’s JSON. Run `node .pre-slop/deploy.cjs` in the project root for a direct source report. For `img-no-alt`, describe the image or use `alt=""` for decoration. Fix the source and rerun the build.
- **A conflict or unexpected output** needs inspection. Preserve local changes before retrying. If the compiler’s output failed a check, inspect the rejected files and fix the source or compiler. An old receipt cannot certify a failed build.

## Check each deployment

Run the [deployment check](skills/pre-slop/references/deployment.md) on the source and on the finished UI files. Run the project tests before upload. Direct uploads can bypass checks. The wrapper’s `--` option starts the command you supply after a passing scan. Omit it for a scan alone.

## How Pre-Slop uses Unslop Anything

Erkam Yaman ([@erkamyaman](https://github.com/erkamyaman)) created [Unslop Anything v4.0.0](https://github.com/erkamyaman/unslop-anything/releases/tag/v4.0.0). Pre-Slop bundles the detector, platform guides, scoring rubric and MIT license. No separate Unslop install is needed.

- The [pinned source](https://github.com/erkamyaman/unslop-anything/tree/8d23bbf9f3dbe877ebd1f934147da6d534c17b06/skills/unslop-anything) and [dependency manifest](skills/pre-slop/references/dependency.md) identify the 19 files and their SHA-256 checksums.
- Pre-Slop adds [first-draft guidance for all 55 rules](skills/pre-slop/references/prevention.md), proposed-edit checks, web measurements and lossless image verification. See [attribution](THIRD_PARTY_NOTICES.md).
- Run `python3 "$GUARD" prepare` to check for a newer upstream release. With a complete local snapshot, `python3 "$GUARD" prepare --offline` checks the detector without checking release freshness. New versions go through [review and testing](CONTRIBUTING.md#updating-unslop-anything).

### Read a finding in context

Open the file and line in the report. The [web guide](skills/pre-slop/references/unslop/web.md#the-web-floor) quotes settings that prevent zoom so you can recognize and avoid them. The [rule index](skills/pre-slop/references/prevention.md) names the patterns it checks. A scan of rendered guides can flag that text. Inspect the actual page and keep the original finding. A blocked deployment still stops.

Some links in the bundled workflow expect the original folder layout. For those links, open the [workflow in its original repository](https://github.com/erkamyaman/unslop-anything/blob/8d23bbf9f3dbe877ebd1f934147da6d534c17b06/skills/unslop-anything/SKILL.md).

## What counts as success

Design for **24/24 on the first working build**. Record the first score before fixes and rerun the same review on the final build. Give up to four points each for task path, truth, native fit, states and input, access, and specificity. [Score from observed evidence](skills/pre-slop/references/rubric.md). Mark unverified outcomes explicitly. A clean detector scan cannot award a score.

Track these separately from the score.

- **Performance.** Target p75 LCP ≤2.5 seconds and FCP ≤1.8 seconds for mobile and desktop separately, or stricter project budgets. Report lab measurements separately from field data.
- **Images.** Keep originals. Accept smaller lossless replacements only after verifying dimensions, color metadata and decoded pixels, including alpha and hidden RGB.
- **Accessibility.** Design for WCAG 2.2 AA. Exercise keyboard, focus, screen readers, contrast and zoom.
- **SEO.** Check the intended public pages for useful HTML, titles, headings, crawlable links, canonicals and accurate metadata. Preserve private routes and intentional indexing restrictions.

See [web checks](skills/pre-slop/references/web.md) and [optional tools](skills/pre-slop/references/tools.md) for Playwright and Pillow examples.

## Contributing and license

Start with a small example that contains no private data. Follow the [contributor guide](CONTRIBUTING.md) to run the tests. Original Pre-Slop code is [MIT licensed](LICENSE). The bundled upstream files retain [Erkam Yaman's MIT license](skills/pre-slop/scripts/LICENSE-unslop.txt).

## With gratitude

My heartfelt thanks to [Erkam Yaman](https://github.com/erkamyaman) for creating [Unslop Anything](https://github.com/erkamyaman/unslop-anything) and sharing it so generously. His work got me thinking about how to bring that same care to the very first draft. That’s how Pre-Slop began.... let's see how it goes!

To my friend Zachary, thank you for introducing me to Erkam’s work. I’m so glad you did.

To everyone who finds their way here, I hope Pre-Slop helps you build something you’re proud of. Wishing you all the best.
