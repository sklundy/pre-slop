# Web checks

## First paint and largest content

Use any stricter project budgets. Otherwise aim for FCP at or below 1.8 seconds and LCP at or below 2.5 seconds for at least 75% of real visits, separately on mobile and desktop. Keep visible content in the initial HTML. Avoid hiding it behind scripts, entrance effects or unnecessary fonts. Make the likely LCP resource discoverable early, never lazy-load it and reserve intrinsic dimensions. Assign high priority only where justified. Defer offscreen work and avoid duplicate preloads.

Check the actual LCP element and request waterfall. Compare at least three equivalent cold runs of the production build when feasible, recording the device, network, build, median and range. Compare with the baseline even when under budget. Label lab observations and report field percentiles only from real data. Never invent real-user results or degrade imagery to meet timing targets.

## Image integrity

Keep source files. Compress losslessly only, preserve dimensions, color profile, orientation and transparency, including partially transparent edges and RGB under fully transparent pixels. Avoid automatic lossy conversion, flattening, palette reduction with changed pixels and unapproved resizing. Reuse the original if a verified alternative is larger or indistinguishability cannot be established. For a supported WebP candidate retain exact hidden colors and copy ICC data. Verify decoded RGBA against the original and verify the bytes served by any image service at the relevant viewport and pixel density. If the image is animated or high precision, verify every frame, timing, depth and profile with appropriate tooling or retain the original. A resized derivative is a separate asset.

## Accessibility and search

Build for WCAG 2.2 AA. Use native semantics, correct language and direction, explicit names and labels, informative alternatives or empty alt for decoration, visible focus, adequate target sizes and reduced motion. Check keyboard order, dialogs, errors and focus recovery. Test contrast, light and dark themes where supported, 200% zoom, reflow at 320 CSS pixels and representative mobile, tablet and wide screens. Run axe where available and exercise assistive technology. Record missing coverage without asserting conformance.

For public pages verify useful initial HTML, accurate titles, descriptive headings, normal crawlable links, response status, intended robots behavior and canonical URLs. Check localized alternates and truthful structured data where relevant. Compare markup against page content. Preserve intended private, authenticated, preview and noindex routes. Never expose them to improve an audit.

Use [LCP guidance](https://web.dev/articles/optimize-lcp), [FCP guidance](https://web.dev/articles/fcp), [WCAG 2.2](https://www.w3.org/TR/WCAG22/) and [Search Essentials](https://developers.google.com/search/docs/essentials) as references.
