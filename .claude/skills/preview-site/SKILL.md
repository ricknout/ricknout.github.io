---
name: preview-site
description: Screenshot the site at phone and desktop widths in light and dark (and with reduced motion), check for console errors and the font, and run Lighthouse. Use to see a change before committing it.
---

# Preview the site

The page is static, so nothing needs building. Look at it before every commit that changes how it looks.

## Screenshots

Install Playwright's core (no browser download; it drives the installed Google Chrome) in the session's scratch
directory, never in the repo:

```bash
mkdir -p <scratch>/shot && cd <scratch>/shot && npm init -y >/dev/null && npm i playwright-core
node <repo>/.claude/skills/preview-site/scripts/shot.mjs <repo> <scratch>/site
node <repo>/.claude/skills/preview-site/scripts/shot.mjs <repo> <scratch>/privacy /shortstories/privacy/
```

It writes `<case>_top.png` (the first screen) and `<case>_full.png` (the whole page) for phone (390px) and desktop
(1440px) in light and dark, plus phone with reduced motion, and prints each case's console errors and whether
Inter loaded. Open the PNGs and look at them. In `_full` shots the lens covers only the first screen:
its canvas is fixed to the viewport, which a full-page capture doesn't scroll.

## Alignment

Text is pulled left by its first letter's side bearing so its ink starts on the same edge as the photo, pills and
logos. After changing a title, a first letter, a size or the font, measure it (from `<scratch>/shot`):

```bash
node <repo>/.claude/skills/preview-site/scripts/ink.mjs <repo>
node <repo>/.claude/skills/preview-site/scripts/ink.mjs <repo> /lens-launcher/privacy/   # a policy page
```

Every text line should read 0.00px, give or take a quarter pixel of antialiasing; the photo and app icons read
−1px from their shadow. If one is off, set its `margin-left` in `styles.css` to minus its offset divided by its
font size, in em.

## Lighthouse

Lighthouse needs a real server. Start one in the background, then:

```bash
python3 -m http.server 8788 --bind 127.0.0.1            # from the repo, in the background
CHROME_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  npx -y lighthouse http://127.0.0.1:8788/ --quiet --chrome-flags="--headless=new" --output=json --output-path=<scratch>/lh.json
```

Every category should stay at 100 (mobile). Stop the server you started when done.

## The lens in motion

To check the lens follows the pointer and drifts when idle, move the mouse with `page.mouse.move(x, y, { steps })`
in a Playwright script and screenshot before and after `IDLE_MS` (3s in `lens.js`).
