# ricknout.dev

Nick Rout's personal site: founder & digital product builder.

One static page on GitHub Pages, with no build step. Behind it, [Lens Launcher](https://github.com/ricknout/lens-launcher)'s
fisheye lens, ported to JavaScript, follows your pointer over a grid of dots.

## Develop

Open `index.html` through any static server, for example:

```bash
python3 -m http.server 8788
```

Then visit http://127.0.0.1:8788/. Pushing to `master` publishes the site.

## Check

CI validates the HTML and checks links on every pull request:

```bash
npx html-validate index.html
```
