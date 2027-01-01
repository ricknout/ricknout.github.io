# ricknout.dev

Nick Rout's personal site, served by GitHub Pages from the `master` branch at ricknout.dev (`CNAME`). No build
step, no dependencies: `index.html`, `styles.css`, `lens.js` and `images/`, plus each app's privacy policy at
`<app>/privacy/index.html` (Lens Launcher, Rugby Ranker and ShortStories), which their Play listings link to: keep
those URLs working.

## Verify before every commit

- Use the `preview-site` skill: screenshot phone and desktop, light and dark, and reduced motion, and look at the
  PNGs. It also reports console errors and whether the font loaded.
- For anything that could affect loading, run Lighthouse as the skill describes. Every category is at 100 on
  mobile; keep it there.
- `npx html-validate index.html */privacy/index.html` must pass. CI (`.github/workflows/check.yml`) runs it and checks links with lychee.
  LinkedIn and X refuse automated requests, so they're excluded from the link check, as is ricknout.dev itself:
  its canonical and Open Graph links name the live site, where a new page doesn't exist until it merges.

## Conventions

- US English. Commit messages: a short imperative subject, then a body explaining why.
- The subtitle is "Founder & Digital Product Builder", in title case, never lowercase.
- Call apps by their full names: "Lens Launcher", "Rugby Ranker", "ShortStories".
- Links elsewhere: email, GitHub, LinkedIn and X. No Bluesky.
- Keep `README.md` of the `ricknout/ricknout` profile repo in step with the page's words and links.
- An app gets a Google Play pill only while it's on Play: ShortStories has only GitHub until 2.0 is released.
- Policy pages use `main.policy`, link with relative paths (lychee checks them as files; add a new page to
  check.yml), and state what the app actually does: check its merged manifest, network use, stored data and backup
  rules before changing one, and update it when a release changes any of them. Align each line's first letter with
  `.stem`, `.ess` or `.tee` (see `styles.css`) and check with `ink.mjs <repo> /<app>/privacy/`.

## Design system

The page follows Lens Launcher's settings design system (`lens-launcher/CLAUDE.md`, "Settings design system"),
translated to CSS in `styles.css`. Keep new work within it:

- **Three colors:** `--background`, `--primary` and `--secondary`, the colors in Lens Launcher's Play
  screenshots (the store emulators' system palette, not Lens Launcher's own fallback), light and dark by
  `prefers-color-scheme`. The dark tones are derived from that palette, as `styles.css` notes. If the screenshots'
  colors change, sample them again and match. Never add another color; the lens's dots are secondary
  at low alpha (`--lens-dots`).
- **Two text styles,** in Inter, as in Lens Launcher and ShortStories: a Helvetica-like grotesk, as on
  stefanvitasovic.dev, which inspired the type. Title (semi-bold, tracked −0.02em, 40/48) for headings, and Body
  (medium, tracked −0.01em, 18/24) for everything else. Inter's optical size follows the font size, so titles get
  its display cut. The name in the hero is the one place Title is set larger (`.display`). The name and
  section titles are lowercased in CSS, so the markup keeps their capitals for search and screen readers; the
  subtitle stays in title case. The font comes from Google Fonts with only the optical size and weight axes; it
  loads without blocking the first paint.
- **8px grid.** The page margin is 24px (48px from 720px wide), rows have 16px vertical padding, groups 40px above.
- **Text starts on the margin to the pixel.** Each text style is pulled left by its first letter's side bearing, in
  em (`styles.css`), so its ink lines up with the photo, pills and logos; app names line up with their descriptions
  and pills beside the icon. After changing a title, first letter, size or the font, measure with the
  `preview-site` skill's `ink.mjs`.
- **No containers** except pills. Every pill is stroked 2px in secondary, never filled, and backed with the page's
  background so the dots don't show through. On hover its stroke darkens to primary.
- **Shadows:** only the photo and app icons, Lens Launcher's soft icon shadow (`--shadow`).
- Company logos are SVG masks filled with secondary, like the subtitle: Thrif under Startups, linked, and Google,
  GoDaddy and Luno under Experience. Luno's is the current wordmark from Wikimedia Commons (`File:Luno_logo.svg`),
  its main layer only: the file's other layers are light fringes left by tracing it from an image.
  The favicon is the photo in a circle (`images/favicon.png`, 96px).
- App icons in `images/apps/` are SVGs converted from each app's adaptive icon vectors, in a circle.

## The lens (`lens.js`)

- A line-for-line port of Lens Launcher's bubble lens: `polarShift`, `polarMagnification`, `calculateGrid` and
  `fullGridCount` from `core/lens/.../LensCalculator.kt`, and `LensLayout.polarLayout` as `LensEngine` drives it
  (magnification grows from 1 with progress). Don't change the math here; port changes from there.
- Lens Launcher's bubble, stronger than its defaults so it reads behind the page, over the Pro screen's backdrop
  dots (`settings/pro/LensBackdrop.kt`): 12px dots four widths apart, magnification 2.5 (Lens Launcher's default),
  scale 2, and a radius of 320px, or 60% of a smaller screen's shorter side, drifting on a 40s figure-of-eight
  path when idle.
- It follows the pointer (mouse, pen or finger) with Lens Launcher's low-bouncy spring, grows in on load with the
  medium-bouncy one, and returns to its path 3s after the pointer stops or leaves.
- Under `prefers-reduced-motion` it draws once, still, and doesn't animate. It stops while the tab is hidden.
- The canvas is fixed behind the page at `100lvh`, so mobile address bars showing and hiding don't regrid it.

## Motion

- The hero rises in with a CSS animation from the first paint. Don't gate it on JavaScript: that held back the
  largest paint and cost Lighthouse performance.
- Later sections (`data-reveal`) rise in as they scroll into view, each child 80ms after the last. Without
  JavaScript they show at once (the `.js` class gates the hidden state).
- Reduced motion drops the movement and keeps only quick fades.

## Images

- The photo is resized from a very large original (not in the repo) to 320, 480 and 960px JPEGs, plus a 180px
  `apple-touch-icon.png`. Re-encode it by redrawing into a new bitmap, so no camera or location metadata from the
  original ends up on the site. The 960px one is also the Open Graph image.
