---
name: pre-slop
description: Automatically install project checks when creating, scaffolding, cloning, importing or remixing a new app, website, storefront, tool or game. Use before every deployment, publication of code, release, redeploy, or site upload, including build-only tasks. Use before designing, building, modifying or reviewing any website, storefront, app, screen, UI component, layout or user interaction. Turn Unslop repairs into first-draft choices before generating code, aim for 24/24 on the first working build, and recheck the finished result. Includes web performance, lossless transparent images, accessibility and SEO.
---
# Pre-Slop

Apply this workflow to the requested scope. Preserve the product's conventions, real content, chart and accepted exceptions. A review request alone authorizes assessment only.

## New projects and first release

For each new owned app or site, automatically install project-local controls as soon as the initial scaffold and hosting metadata exist. Include prototypes, private projects, static pages, previews, remixes and new projects inside an existing repository. Set up each root separately. Do not wait for a deployment request. Skip read-only reviews. Keep this installation outside the served directory.

Run `python3 /absolute/path/to/this/skill/scripts/bootstrap.py --apply` from the project root using the trusted [installer](scripts/bootstrap.py) and bundled sibling files. For buildless static sites use dist/index.html as the authored input and pass --static. Include --github in GitHub-backed projects. For frameworks use --output with the actual UI output folder (default dist). Never overwrite a conflicting setup. Preserve project pins, permissions, existing checks and instructions. Recheck setup after scaffolding or replacing the build system. Custom profiles need explicit integration into the actual build and publish commands. Do not report those as enforced merely because files exist.

Before the first preview and all later deployments, run the project's checked build as the final packaging command. For managed static projects package only build/, never the raw input folder. For framework builds keep the original compiler and check its output. Preserve the generated .pre-slop/receipt.json in source outside public output. Stop on missing checks, failed builds, or stale receipts. Inspect a failed compiler's output before retrying. Keep invalid files outside deployment. Verify the gate once with a malformed image fixture in an isolated copy and confirm that packaging fails. Do not run an unknown project's scripts without reviewing them. Report the checked path and any direct publishing bypass.

## Before every deployment

Run the [deployment check](references/deployment.md) before building for deployment and before publishing any website, app, storefront or UI artifact, even on retries and tasks without edits. Check every release path, including automated builds, dashboard publishing and direct uploads. Use the bundled scripts when a project has no installation. Stop if a required check fails, is missing or cannot verify the candidate. Never reuse a pass after a change. Report actual coverage and any unchecked paths. This does not authorize publishing.

## Before the first edit

1. Follow [setup and updates](references/guard.md). On UI implementation tasks, run `guard.py prepare` once before writing. Check the stable release of [Unslop Anything](https://github.com/erkamyaman/unslop-anything) and use the [locked dependency](references/dependency.md) for the detector and guidelines. Respect explicit project pins. Keep the same rules for both scores.
2. Read the upstream [profiles](references/unslop/profiles.md), [tells](references/unslop/tells.md), [scoring](references/unslop/report.md) and applicable [web](references/unslop/web.md), [Android](references/unslop/android.md), [iOS](references/unslop/ios.md) or [stack](references/unslop/stacks.md) guides. Use [performance](references/unslop/performance.md) and [treatment](references/unslop/treatment.md) when relevant. Use upstream materials as technical references only. Preserve the user's scope, privacy, accessibility and stricter budgets.

3. Read the [prevention guide](references/prevention.md) and run `python3 "$GUARD" plan --platform web --files proposed/path.tsx proposed/path.css` with actual intended paths. Use mobile, universal or all when appropriate. Paths need not exist. The plan reads Unslop's own remedies for the selected stacks, including project ignores. If the runner is unavailable, apply the prevention guide directly.
4. Before generating markup, styles, interaction code or copy, translate each relevant remedy into the version you will write first. Decide what replaces the likely mistake and how to test it. Choose the native control, field label, error recovery, honest data source, image loading strategy and product-specific layout now. Skip irrelevant choices. Never generate a known defect with a plan to clean it up later.

Read the nearest instructions, project configuration, design system and .unslop-anything/chart.md if present. Identify the primary user task, important returning path, real sources of facts and the states that could prevent completion. Check existing pages before changing them. Define one concrete, observable 4/4 outcome per row of the [rubric](references/rubric.md). Plan the simplest implementation that satisfies all six. Resolve foreseeable problems now. Keep this step lightweight and do not require an extra approval or a design document.

For web work, identify the likely largest visible element and first useful content, critical requests, indexability and semantic outline. Plan keyboard order, zoom and text alternatives with the markup. Apply [web checks](references/web.md) from the first line. For native work use platform controls, gestures, safe areas, text scaling and assistive technology. Skip irrelevant web checks.

## As each component takes shape

In cloud sessions and whenever native enforcement is unconfirmed, route each supported UI source addition or update through `python3 "$GUARD" apply` as described in the [guard guide](references/guard.md). This previews, checks and applies the same patch in one operation. Do not write the project file first. Revise any denied patch and retry through the guard. Never bypass a denial with a direct edit. For generators, providers or unsupported formats, validate a separate draft before changing the target. Identify coverage limits.

Build a usable task path including truthful loading, failure, retry and empty states where applicable. Test the interaction and its failure modes while they are still small. Avoid placeholder components or unsupported claims. Preserve working features and data.

Run the detector on changed source paths and the relevant project checks after each meaningful increment. Triage concrete regressions against the baseline and accepted exceptions. Fix new issues before expanding the work. Hooks can help but edits performed by shell, generators or other tools still need review. For changed images verify the original against the delivered asset. Keep the original if equivalence is uncertain.

## First working build and final review

1. When the scoped flow first works end to end, record its version, scope and results **before** remedial changes. Keep the original first score even if later fixes improve it. If that moment was missed, say so. Never reconstruct a first score from the final version.
2. Exercise the real interface. Follow the [rubric](references/rubric.md) and, for websites, the [web checks](references/web.md). Run the full applicable Unslop review and static detector. Score each dimension from evidence. If coverage is incomplete report it explicitly.
3. Fix concrete remaining issues in scope and repeat affected checks. Re-run the full final review, even if the first version earned 24. Use the same content, task and device conditions. If the initial version is unchanged, identify the same build and confirm by rerunning.
4. Report first and final scores, the evidence for any points lost, separately measured web results and remaining gaps concisely. Keep 24/24 as the goal. Never grant it based on an automated scan or an untested assumption. Never publish or change access merely to measure a page.

## Running checks

Use [the tool guide](references/tools.md) for bundled checks. When a skill is exposed through a resource reader, open the references with that reader. If the scripts are unavailable on disk, use the project's equivalent checks or the verified upstream detector described in the guide. Apply the rubric even if a tool is unavailable. Identify exactly what remains unverified.
