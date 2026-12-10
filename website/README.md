# Crawlspace website

A static, dependency-free marketing site for Crawlspace: plain HTML, CSS and a little vanilla JavaScript. No build step.

```
website/
├── index.html            the whole page
├── assets/
│   ├── css/style.css     styles (the app's palette and fonts)
│   ├── js/main.js        demo player, lightbox, Ctrl+K palette, scroll effects
│   ├── clips/            8 screen recordings of the real app (.mp4) + poster images (.webp)
│   ├── img/              screenshots (.webp) and the social-preview image
│   ├── fonts/            self-hosted IBM Plex (no external requests)
│   └── favicon.svg
└── .nojekyll
```

## Preview locally

Open `index.html` in a browser, or serve the folder:

```bash
cd website && python -m http.server 8000     # http://localhost:8000
```

## Publish

**GitHub Pages** — add `.github/workflows/deploy-website.yml` (included next to this folder), then in the repo go to
*Settings → Pages → Build and deployment → Source* and choose **GitHub Actions**. Push to `main`; the site appears at
`https://<your-username>.github.io/<repo>/`.

**Vercel** — import the repo, set **Root Directory** to `website`, leave Framework Preset as *Other* and the build/output
fields empty, and deploy.

## Things to know

- All paths are relative, so it works under a sub-path (`/Crawlspace/`) as well as at a domain root.
- `index.html` has an absolute `canonical` and Open Graph URL for `https://siddarthan999.github.io/Crawlspace/`.
  If you publish somewhere else (a custom domain, Vercel), update those four lines near the top.
- The clips are recordings of the real app on a **fictional sample site**; the Search Console, Bing and PageSpeed numbers
  in them are sample data. The page says so next to the player.
- To replace a clip, keep the same file name (e.g. `assets/clips/crawl.mp4`) and its poster (`crawl.webp`).
- Repo links assume the default branch is reachable as `HEAD` and the repo is `Siddarthan999/Crawlspace`; search
  `index.html` and `assets/js/main.js` for that string if you rename it.
