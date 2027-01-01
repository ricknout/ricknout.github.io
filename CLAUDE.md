# ricknout.dev

Nick Rout's personal site: one static page, served by GitHub Pages from the `master` branch at ricknout.dev
(`CNAME`). No build step, no dependencies: `index.html`, `styles.css`, `lens.js` and `images/`.

## Verify before every commit

- Use the `preview-site` skill: screenshot phone and desktop, light and dark, and reduced motion, and look at the
  PNGs. It also reports console errors and whether the font loaded.
- For anything that could affect loading, run Lighthouse as the skill describes. Every category is at 100 on
  mobile; keep it there.
- `npx html-validate index.html` must pass. CI (`.github/workflows/check.yml`) runs it and checks links with lychee.
  LinkedIn and X refuse automated requests, so they're excluded from the link check.

## Conventions

- US English. Commit messages: a short imperative subject, then a body explaining why.
- The subtitle is "Founder & Digital Product Builder", in title case, never lowercase.
- Call apps by their full names: "Lens Launcher", "Rugby Ranker", "ShortStories".
- Links elsewhere: email, GitHub, LinkedIn and X. No Bluesky.
- Keep `README.md` of the `ricknout/ricknout` profile repo in step with the page's words and links.

## Design system

The page follows Lens Launcher's settings design system (`lens-launcher/CLAUDE.md`, "Settings design system"),
translated to CSS in `styles.css`. Keep new work within it:

- **Three colors:** `--background`, `--primary` and `--secondary`, Lens Launcher's fallback palette (Android's
  default blue), light and dark by `prefers-color-scheme`. Never add another color; the lens's dots are secondary
  at low alpha (`--lens-dots`).
- **Two text styles:** Title (Google Sans Flex semi-bold, 112% width, 40/48) for headings, and Body (18/24) for
  everything else. The name in the hero is the one place Title is set larger (`.display`). The font comes from
  Google Fonts with only the width and weight axes, which keeps the Latin file at about 118 KB; it loads without
  blocking the first paint.
- **8px grid.** The page margin is 24px (48px from 720px wide), rows have 16px vertical padding, groups 40px above.
- **No containers** except pills. Pills are filled in secondary (profiles and Google Play), the logos' color, or
  stroked 2px in secondary (the email wave and app repos), never both; a stroked pill is backed with the page's
  background so the dots don't show through. On hover either darkens to primary.
- **Shadows:** only the photo and app icons, Lens Launcher's soft icon shadow (`--shadow`).
- Company logos are masks filled with secondary, like the subtitle: Thrif under Startups, linked, and Google,
  GoDaddy and Luno under Experience. They're SVGs, except Luno's: its site has the logo only as a PNG, so
  `images/luno.png` is a mask made from it, each pixel's opacity from how dark it was, so the paler rings stay paler.
  The favicon is the photo in a circle (`images/favicon.png`, 96px).
- App icons in `images/apps/` are SVGs converted from each app's adaptive icon vectors, in a circle.

## The lens (`lens.js`)

- A line-for-line port of Lens Launcher's bubble lens: `polarShift`, `polarMagnification`, `calculateGrid` and
  `fullGridCount` from `core/lens/.../LensCalculator.kt`, and `LensLayout.polarLayout` as `LensEngine` drives it
  (magnification grows from 1 with progress). Don't change the math here; port changes from there.
- Lens Launcher's bubble, stronger than its defaults so it reads behind the page, over the Pro screen's backdrop dots (`settings/pro/LensBackdrop.kt`): 12px dots
  four widths apart, magnification 2.5 (Lens Launcher's default), scale 2, and a radius of 320px, or 60% of a
  smaller screen's shorter side, drifting on a 40s figure-of-eight path when idle.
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
