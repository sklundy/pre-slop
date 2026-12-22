# Design before generating code

Treat each applicable Unslop remedy as an instruction for the first draft. Imagine the review finding before choosing markup, copy, controls or styling. Choose the compliant version now. Preserve project-specific decisions and the user's actual design. Do not add a feature merely to satisfy a rule.

Start with the [registration example](#example) or choose the area you’re working on in the table. The last column lists detector rule names. For example, the Motion row names the rule against animating every property. The instruction in the middle column tells you what to do instead.

For a file-specific list without the wide table, [set up the guard](guard.md#start-once-per-ui-task) and run the following from the project root. Replace `src/Form.tsx` with your proposed file. Each result pairs a rule ID with the action to take.

```sh
python3 "$GUARD" plan \
  --platform web \
  --files src/Form.tsx
```

| Area | First-draft decisions | Unslop rule IDs |
| --- | --- | --- |
| Task | Start with the user's primary action and actual content. Use a clear verb and object. Leave out generic greetings, narration, slogans and reassurance. | welcome-back, vague-button, narrated-ui, reassurance-note, staccato-slogan, buzzword-copy |
| Truth | Trace numbers, status, prices and claims to real sources. Separate missing data, stale data, empty results and outages. Show the actual value immediately. | unverified-claim, invented-stat, placeholder-content, count-up, static-badge |
| Controls | Give actions native buttons and destinations real links. Provide keyboard focus and a visible focus style alongside hover. Never require hover to reveal a task. | clickable-div, focus-removed, hover-no-focus, hover-only |
| Forms | Label fields permanently, keep the focused input visible above the keyboard and retain entered values after failure. Write the error and recovery action together. | placeholder-label, keyboard-cover, oops-error |
| Images | Specify the purpose and alternative text before selecting an image. Give decorative images empty alt text. Preserve source pixels and transparency. Reserve dimensions, prioritize the actual LCP resource, and defer offscreen media. | img-no-alt |
| Layout | Use the product's spacing scale and reading order. Let headings, spacing and dividers do the grouping. Use a container, badge or sequence number only when it carries meaning. | nested-cards, off-grid-spacing, edge-stripe, icon-tile, decorative-numbering |
| Brand | Start with the existing theme, type and real visual assets. Keep effects only where they serve a specific purpose. | slop-gradient, gradient-text, template-theme, default-font, glow-shadow, glass-everywhere, decorative-blob, accent-word |
| Icons | Use familiar platform symbols or product-specific artwork. Label state in words. Omit ornamental markers. | sparkle-icon, default-lucide, emoji-icon, status-dot |
| Type | Use a readable type scale that follows user preferences and works at 200% zoom. Choose weights and punctuation from the product's editorial style. | fixed-text-size, zoom-disabled, tracked-caps-label, heavy-weight, template-punctuation, em-dash |
| Motion | Render useful content without waiting for JavaScript or animation. Animate only meaningful changes. Specify the affected property and support reduced motion. | hidden-at-rest, entrance-everywhere, reduced-motion, transition-all, hover-scale, decorative-pulse, animate-layout |
| Navigation | Keep platform back behavior, safe areas, navigation conventions and logical layout direction. Use a virtualized list when a long collection requires it. | back-gesture, drawer-nav, breadcrumbs-in-app, safe-area-off, rtl-physical, unvirtualized-list |

## Example

For a registration form, choose visible labels and a native submit button at design time. Specify a preserved draft, a duplicate-submit guard and a recoverable error before creating fields. If availability is unknown, show that state and a retry action. Treat a sold-out event separately. Test keyboard completion and a failed request on the first working version.
