# Pre-Slop for every UI, app and website task

Apply [Pre-Slop](https://github.com/sklundy/pre-slop) from the first design decision. Use the fixes from [Unslop Anything](https://github.com/erkamyaman/unslop-anything) by Erkam Yaman ([@erkamyaman](https://github.com/erkamyaman)) to decide what to write first. Aim for **24/24 on the first working build**.

## Set up new projects

After scaffolding an owned project, run the [project installer](https://github.com/sklundy/pre-slop/blob/main/skills/pre-slop/scripts/bootstrap.py) from the new project root. Use the full Pre-Slop checkout or installed skill so the installer can read its sibling scripts and license. Preview the changes and apply them within the authorized scope. Use the checked build before the first preview and each deployment. Verify that defective output stops packaging. Preserve existing project controls. Report any paths that bypass the checks.

## Before generating code or copy

Read the project instructions, design system, `.unslop-anything/chart.md`, pinned rules and applicable platform guides where available. With Pre-Slop installed, follow its setup and run `guard.py plan` on the intended paths before creating files. Otherwise use the [prevention guide](https://github.com/sklundy/pre-slop/blob/main/skills/pre-slop/references/prevention.md) and this checklist manually.

Define a test for 4/4 in each dimension before editing.

- **Task path** — Identify how a user starts, finishes and returns to the main task.
- **Truth** — Base content, claims, links and status messages on real data and outcomes.
- **Native fit** — Choose platform controls, navigation and input behavior that users expect.
- **States and input** — Plan loading, empty, invalid, failed and successful states. Let users retry without losing work.
- **Access** — Design for WCAG 2.2 AA from the start. Plan labels, keyboard order, visible focus, contrast, zoom and assistive access.
- **Specificity** — Use the product’s own language, visual hierarchy and components. Omit generic filler.

## As you build

Check proposed edits before writing them. Use Pre-Slop’s checked patch workflow where supported. Run Unslop and focused tests with each component. Exercise the real interaction and its failure paths.

For web work, apply these requirements from the first markup.

- Deliver useful HTML early, reserve image dimensions and defer noncritical work. Never lazy-load the likely LCP image. Target p75 LCP ≤2.5 s and FCP ≤1.8 s on mobile and desktop separately, or meet stricter project budgets.
- Keep image originals. Compress only losslessly. Accept a smaller replacement only after verifying identical dimensions, color profile and decoded pixels, including alpha and RGB under transparency. Check CDN output too. Keep the original if uncertain.
- Give public pages descriptive titles, meaningful headings, crawlable links, accurate canonicals and truthful metadata. Preserve private routes and intentional `noindex` settings.

## At first completion and again at delivery

When the task first works end to end, capture the build and [score all six dimensions](https://github.com/sklundy/pre-slop/blob/main/skills/pre-slop/references/rubric.md) **before making fixes**. Verify the rendered interface, keyboard and assistive technology. Check performance, image fidelity and SEO where applicable. Fix issues and rerun the full review under the same conditions even after a perfect first score.

Report first and final results separately with evidence. Distinguish lab measurements from field data. Identify missing tools, tests or measurements. Never reconstruct a missed first score or infer 24/24 from a scan.
