# Pre-Slop

**Apply Unslop’s fixes before Codex writes the first draft.**

**Pre-Slop is free.** No, I don’t have a crypto coin under this name or any other name. There are no premium features. No BS. If someone asks you to buy a Pre-Slop coin or pay to unlock features, it’s a scam. It’s just free.

Pre-Slop is an independent Codex plugin built on [Unslop Anything](https://github.com/erkamyaman/unslop-anything) by Erkam Yaman ([@erkamyaman](https://github.com/erkamyaman)). Unslop supplies the detector, suggested fixes, platform guides and scoring rubric. Pre-Slop turns those fixes into decisions a coding agent can make **before it generates a screen, component or line of copy**.

Give Pre-Slop the paths you plan to edit, even if the files don’t exist yet. It selects relevant rules for the stack. The agent uses them to plan the interaction, checks proposed changes as it builds, then reviews the first working interface and the final result separately. For websites, the plan also covers loading speed, lossless images with transparency, accessibility and search visibility.

For example, if a checkout form needs an email address, start with a visible label, a native email input, a useful error message and a way to retry without losing the address. Check that path by keyboard on the first working build. Then repeat the review after the last change.

## Give this to your coding agent

Start a task with this prompt, then describe what to build.

```text
Use Pre-Slop before the first edit. Follow the instructions at
https://github.com/sklundy/pre-slop/blob/main/AGENT-INSTRUCTIONS.md
Read the project’s Unslop chart, pinned rules and platform guidance where
available. For each likely finding, decide what to write instead and how
to test it. Plan failure and recovery now. Aim for 24/24 on the first
working build. Check each component as you write it. Record the first
score before fixes, rerun the full review at the end and report both
scores with evidence and any gaps.
```

For every task in a project, append the [complete instructions](AGENT-INSTRUCTIONS.md) to its [Codex `AGENTS.md`](https://developers.openai.com/codex/guides/agents-md/), [Claude Code `CLAUDE.md`](https://code.claude.com/docs/en/memory) or equivalent project rules. Keep existing instructions. You can also paste the full text into the first message of a session.

The complete instructions work as a manual checklist without the plugin. They include the six scoring criteria, web performance targets, image verification, accessibility and SEO. [Install the plugin](#install-in-codex) for rule selection and automated checks in Codex.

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

## Set up checks before the first build

Pre-Slop 1.5.0 tells coding agents to install the checks as soon as a new project has a scaffold. The installer works before the first page exists. To run it yourself, open the **new project’s root** and point the command at your trusted Pre-Slop checkout.

```sh
SETUP=/path/to/pre-slop/skills/pre-slop/scripts/bootstrap.py
python3 "$SETUP" --github
python3 "$SETUP" --github --apply
npm run build
```

The first Python command previews the changes. The second installs them. Omit `--github` outside GitHub. For plain HTML add `--static` to both installer commands, put your page in `dist/index.html` and publish only `build/`. If your framework writes somewhere other than `dist/`, see the [setup options](skills/pre-slop/references/deployment.md).

The checked build scans the source, runs the compiler or copies the static files, and scans the output. Publish only after a successful build. Direct uploads can bypass this process. A scheduled recovery service is separate from this plugin.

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

## Check each deployment

Pre-Slop includes a [deployment check and project installer](skills/pre-slop/references/deployment.md). From the candidate project root, run `node /path/to/pre-slop/skills/pre-slop/scripts/deploy.cjs -- npm run deploy` to check the source before starting that command. Check the built UI before upload too. The installer can add project instructions, a GitHub workflow and npm checks. Direct uploads outside these paths still require a separate check.

## With gratitude

My heartfelt thanks to [Erkam Yaman](https://github.com/erkamyaman) for creating [Unslop Anything](https://github.com/erkamyaman/unslop-anything) and sharing it so generously. His work got me thinking about how to bring that same care to the very first draft. That’s how Pre-Slop began.... let's see how it goes!

To my friend Zachary, thank you for introducing me to Erkam’s work. I’m so glad you did.

To everyone who finds their way here, I hope Pre-Slop helps you build something you’re proud of. Wishing you all the best.
