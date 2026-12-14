# Adding photos, team pictures and sponsor logos

A guide for anyone adding images to the Solutions 2K27 website. You don't need to know
React. Each image is one file in a folder plus a few lines in a `.json` file.

Repo: https://github.com/RITAKRAJPANDEY/Solutions-final

## The three rules

1. **Shrink every image before adding it.** The site serves images exactly as you add them.
   A 6 MB phone photo stays 6 MB and slows the site down for everyone. Use
   https://squoosh.app (free, works in the browser): pick **WebP**, quality **80**, and
   resize to the size in the table below.
2. **File names:** lowercase, hyphens, no spaces. Write `robo-sumo-final-2k26.webp`, not
   `IMG_2041 (1).JPG`.
3. **Only add photos the club is allowed to publish.** Every recognisable person in a
   gallery photo should be fine with it being online.

| Image | Folder | Size | Format | Target file size |
|---|---|---|---|---|
| Gallery photo | `public/gallery/` | longest side 2000 px | WebP, quality 80 | under 400 KB |
| Team photo | `public/team/` | 800 × 800 px, square, face centred | WebP, quality 80 | under 120 KB |
| Sponsor logo | `public/sponsors/` | SVG if the sponsor has one; otherwise PNG with a transparent background, 600 px wide | SVG or PNG | under 100 KB |

Create a folder if it doesn't exist yet.

## Gallery photos

1. Put the photo in `public/gallery/`, e.g. `public/gallery/robo-sumo-final-2k26.webp`.
2. Note its width and height in pixels. Squoosh shows them; on Windows, right-click the
   file → Properties → Details.
3. Open `data/gallery.json`. In `"items"`, add one block per photo:

   ```json
   {
     "id": "2k26-robo-sumo-final",
     "kind": "photo",
     "src": "/gallery/robo-sumo-final-2k26.webp",
     "width": 2000,
     "height": 1333,
     "alt": "Two robots pushing each other at the edge of the ring in the Robo Sumo final",
     "edition": "2K26"
   },
   ```

   - `id`: unique, lowercase, hyphens.
   - `src`: starts with `/gallery/`. Leave out `public`.
   - `width` / `height`: the real pixel size of the file you added.
   - `alt`: one plain sentence saying what is in the photo, for people using screen
     readers. Don't start with "Image of".
   - `edition`: e.g. `"2K26"`, `"2K25"`. Photos are grouped by edition on the page.
4. Remove the old stand-ins once real photos are in:
   - Delete the `"placeholder-…"` items (the ones with `"src": null`) as soon as the first
     real photos are in.
   - The 3D ring needs **14** pictures. Until there are 14 real photos, the site fills the
     gap with renders (`"kind": "render"`). Once you have 14 or more, delete the
     `"render-…"` items too.
5. Watch the commas: every block in the list is followed by a comma except the last one.
   If the site build fails, a missing or extra comma is the usual cause. Paste the file
   into https://jsonlint.com to find it.

## Team photos

1. Put the photo in `public/team/`, e.g. `public/team/ananya-sharma.webp`.
2. In `data/team.json`, find the person's entry (or replace a `"placeholder-…"` one) and
   fill it in:

   ```json
   {
     "id": "ananya-sharma",
     "name": "Ananya Sharma",
     "role": "Convenor",
     "group": "core",
     "photo": "/team/ananya-sharma.webp",
     "links": {
       "linkedin": "https://www.linkedin.com/in/…",
       "instagram": "https://www.instagram.com/…",
       "github": "https://github.com/…"
     }
   },
   ```

   - `group` is one of `"faculty"`, `"core"`, `"coordinator"`.
   - Remove `"placeholder": true` from any entry you fill in.
   - `links` are optional; leave out any the person doesn't want shown.
   - With `"photo": null`, the card shows a drawn ink portrait instead, which is fine.

## Sponsor logos

1. Ask the sponsor for their official logo file (SVG preferred). Don't redraw or recolour it.
2. Put it in `public/sponsors/`, e.g. `public/sponsors/acme.svg`.
3. In `data/sponsors.json`, fill in the entry (or replace a `"placeholder-…"` one):

   ```json
   {
     "id": "acme",
     "name": "Acme Corp",
     "tier": "gold",
     "logo": "/sponsors/acme.svg",
     "url": "https://acme.example"
   },
   ```

   - `tier` is one of `"title"`, `"gold"`, `"silver"`, `"partner"`.
   - Remove `"placeholder": true`.
   - Logos sit on a light plate, so dark or coloured logos both work.

## How to send your changes

**Easiest (no software needed): on GitHub in the browser**

1. Open the repo, go to the folder (e.g. `public/gallery`), and choose **Add file → Upload
   files**. Drop the images in.
2. At the bottom, choose **Create a new branch** and give it a name (e.g. `gallery-2k26`),
   then **Propose changes**.
3. On that branch, open the `.json` file, click the pencil icon, make your edits, and
   commit to the same branch.
4. Open a **Pull request**. The site owner reviews it, and the site updates after it is
   merged.

**If you have the project on your computer**

```
npm ci
npm run dev
```

Open http://localhost:3000 and check your images on the Gallery, Team or Sponsors page.
Then commit on a branch and open a pull request.

## Before you send it: checklist

- [ ] Every image went through Squoosh and is under the size limit.
- [ ] File names are lowercase with hyphens.
- [ ] The paths in the `.json` start with `/gallery/`, `/team/` or `/sponsors/`, without `public`.
- [ ] `width` and `height` match the real file (gallery only).
- [ ] Every gallery photo has a real `alt` sentence.
- [ ] The `.json` file passes https://jsonlint.com.
- [ ] Placeholders you replaced are deleted, and `"placeholder": true` is removed from
      filled-in entries.
