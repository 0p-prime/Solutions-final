# Solutions 2K27 website: deployment handoff

For the team putting the site online. Repo: https://github.com/RITAKRAJPANDEY/Solutions-final
(branch `main`).

## What the site is

- A fully **static** site: Next.js 16 with `output: "export"`. `npm run build` writes
  plain HTML, JS, CSS, images and 3D models to `out/`. **No server, no database, no API,
  no backend secrets.** Registration links go to Unstop in a new tab.
- Build size: about **42 MB, 631 files**. The largest single file is about 3 MB (3D model).
- Any static host works. The project is set up for **Vercel** (`vercel.json`). Cloudflare
  Pages and Netlify also work with the small changes noted below.

## Build

| Setting | Value |
|---|---|
| Node | 22 LTS (tested on 22.14) |
| Install | `npm ci` |
| Build | `npm run build` (runs `postbuild` automatically) |
| Output folder | `out` |
| Environment variable | `NEXT_PUBLIC_SITE_URL=https://<final domain>` (used for the sitemap, robots.txt and share previews) |

Checks before each release: `npm run lint`, `npm run typecheck`, `npm run build`.

## Option A: Vercel (what the project was built for)

1. Import the GitHub repo in Vercel. Framework preset: **Next.js**. Vercel detects the
   static export and serves `out/`.
2. Set `NEXT_PUBLIC_SITE_URL` for Production.
3. Add the domain and point DNS at Vercel as its dashboard shows (an A record or a CNAME).
   HTTPS is automatic.
4. `vercel.json` already sets the cache headers (models and audio cached for 7 days).

Every push to `main` deploys to production. Pull requests get preview URLs.

**Plan:** Vercel's free Hobby plan is for **non-commercial** use only. A fest site that
shows sponsors is arguably commercial, so budget for **Pro**, at least for the months
around the fest. Confirm with Vercel's current terms.

## Option B: Cloudflare Pages (cheapest)

1. Connect the repo. Build command `npm run build`, output directory `out`, Node 22
   (set `NODE_VERSION=22`). Add `NEXT_PUBLIC_SITE_URL`.
2. Cloudflare does not read `vercel.json`. Add a file `public/_headers` with:

   ```
   /models/*
     Cache-Control: public, max-age=604800
   /audio/*
     Cache-Control: public, max-age=604800
   ```

3. Pages serve `events.html` at `/events` automatically. After the first deploy, test the
   deep links (`/events/robo-sumo`, `/gallery`, `/team`) and the 404 page.

Netlify works the same way: build `npm run build`, publish `out`, and the same `_headers` file.

## After the first deploy: checklist

- [ ] Home page: the loader closes in about 2 to 3 s, the intro plays when you scroll,
      and the katana follows the suit chapters.
- [ ] On a phone (real device, mobile data): the page loads, scrolls smoothly, and the
      menu and Register buttons work.
- [ ] Every Register button opens Unstop in a new tab.
- [ ] Deep links and refreshes work on every page; unknown URLs show the 404 page.
- [ ] `https://<domain>/sitemap.xml` and `/robots.txt` show the real domain.
- [ ] Share a link in WhatsApp: the preview image and title appear.
- [ ] No errors in the browser console.
- [ ] Lighthouse (mobile): Performance ≥ 80, Accessibility ≥ 95 (targets in
      `docs/05-3d-performance-assets.md`).

## Cache rule when replacing a 3D model

Models are cached in visitors' browsers for 7 days. If you replace a `.glb` file under the
same name, returning visitors keep the old one for up to a week. Either give the new file
a new name, or add or raise the `?v=` number on its URL in `lib/intro/assets.ts` (see
`SAMURAI_MOTION_URL`).

## Traffic estimate

| | Data per visit |
|---|---|
| First visit, laptop (full 3D) | about 7.6 MB |
| First visit, phone (light version) | about 2 to 3 MB |
| Repeat visit (cached) | under 0.5 MB |

Assume 25,000 visitors over the two months before the fest, 60% on phones, about 3 visits
each. That comes to roughly **140 GB over two months, about 70 GB a month at the peak**.

## Tentative budget (INR, 12 months)

Prices change; check each provider before paying. USD converted at about ₹87.

| Item | Option A: Vercel Pro | Option B: Cloudflare Pages |
|---|---|---|
| Hosting | $20 per member per month, about ₹1,750/month. 3 fest months ≈ ₹5,250 (full year ≈ ₹21,000). Includes 1 TB of transfer, well above the estimate | ₹0 (free plan, no bandwidth charge for static files) |
| Domain (`.in` or `.com`, 1 year) | ₹800 to ₹1,500 (₹0 for a college subdomain from AIT IT) | same |
| HTTPS certificate, DNS | ₹0 (included) | ₹0 |
| Analytics | ₹0 (Vercel basic analytics) | ₹0 (Cloudflare Web Analytics) |
| Uptime monitoring | ₹0 (a free monitor, e.g. UptimeRobot) | ₹0 |
| Contingency (about 20%) | about ₹1,300 | about ₹300 |
| **Total** | **about ₹7,500 for a 3-month fest window** (about ₹24,000 for a full year) | **about ₹1,100 to ₹1,800 a year** |

Our recommendation: Cloudflare Pages, unless the club wants to stay on Vercel. The site is
fully static, so the result is the same on either.

## What is NOT in the repo (and does not need to be, to deploy)

Everything the live site needs is in the repo: web-ready models in `public/models/`, images
in `public/images/`, content in `data/`. The folders below are left out on purpose
(`.gitignore`). They are only needed to **edit** a 3D model and export it again, not to
deploy. The project owner holds them. Store them in shared cloud storage (Drive or
OneDrive), not in git:

| Folder | Size | What it is |
|---|---|---|
| `assets-src/` | 169 MB | Blender sources (`.blend`) for the samurai, katana, film camera, airship, card and city; full-quality exports (`*.raw.glb`); texture PNGs; studio HDR; render plates |
| `world/data/` | 87 MB | City pipeline data (map, elevation, processed meshes, textures). Can be rebuilt from `world/` with its `Makefile` |
| `refs/**/*.jpg/png` | 7 MB | Reference images used during design. Sources are in `refs/*/SOURCES.md`. Not for publishing |

The `*.blend1` files in `assets-src/` are Blender's automatic backups and can be skipped.

## Content still to come from the club

Listed in `docs/09-open-questions.md`: dates, final events, sponsors and logos, team, gallery
photos, FAQ and contacts, and the domain. Content lives in `data/*.json` and images in
`public/`. See `docs/adding-images.md` for images. Changing content is a normal commit;
the host redeploys on push.
