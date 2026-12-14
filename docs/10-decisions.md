# 10 · Decisions log

Decisions made with the human after the kit was written. Newer entries win over older
docs; the affected doc is updated in the same change.

## 2026-12-13: kickoff interview

| Topic | Decision | Docs affected |
|---|---|---|
| Project location | Build inside this kit folder; git, one feature per commit | — |
| Tagline | **"Draw your card. Draw your blade."** | 09 (Q5 closed) |
| Fest dates | Not decided: placeholder in `data/site.json`, marked `placeholder: true` | 09 (Q1 open) |
| Sponsors, team, gallery, FAQ | No real content yet: marked placeholders everywhere | 09 (Q6–Q9 open) |
| Pace | One stage at a time, stop for review after each | 07 |
| Hero concept | **"Blade cuts the card"**: a giant playing card floats in fog; on scroll the katana is drawn and one slash splits the card, revealing SOLUTIONS 2K27 + tagline. Motion/loader technique from reference video 2 | 04, 05 |
| 3D models | **Made by Claude Code in Blender** (scripted with Blender Python, headless), then optimised with gltf-transform. Style: **stylised, clean low-poly**, good metal/lacquer materials | 05, 09 (Q12 closed) |
| Team page + lower home sections | Scroll/gallery technique from reference video 1 (not used for the hero) | 03 |
| Event card → event page | Transition technique from reference video 3, **only** for `/events` → `/events/[slug]`. All other routes keep the red `SlashTransition` | 04 |

## Reference videos

Screen recordings sit next to this kit (`../Screen Recording 2026-12-13 *.mp4`). Their
breakdowns live in `docs/reference/`. Use the technique only: never copy the
reference sites' branding, text or imagery.

| Video | Use for | Breakdown |
|---|---|---|
| `132400.mp4` | Team gallery, lower home scroll | `reference/video-1-team-gallery.md` |
| `132450.mp4` | Loader, hero, scroll-driven 3D | `reference/video-2-hero-scroll-3d.md` |
| `132632.mp4` | Card → event detail transition | `reference/video-3-event-transition.md` |

## 2026-12-13: hero flow and 3D models

| Topic | Decision | Docs affected |
|---|---|---|
| Home flow after the intro | Intro ends with the slash; then **4 suit chapters** (Stone ♠, Moon ♥, Water ♦, Wind ♣) carried by the same katana, chaptered-scroll technique from reference video 2 (pose change per chapter, text alternating sides, ghost numeral). Each chapter links to `/events?suit=x`. Replaces the static "rules of Borderland" cards on home | 03, 04 |
| Blender models | **Katana** (blade, sheath, tsuba, handle; ≤ 10k tris) and **playing card** (rounded, pre-split along the slash line; < 1k tris) + original seal card-back texture. Fog/leaves are code. Samurai = silhouette | 05 |
| Katana finish | **Dark steel blade with a bright temper line, gold tsuba, red-wrapped handle** | 05 |
| Timing | Models are built **after Stage 0 is reviewed**; renders shown to the human before they go into the site | 07 |
| Tooling | Blender 5.3.1 installed at `C:\Program Files\Blender Foundation\Blender 5.3\blender.exe` | — |

## 2026-12-13: Borderland world landing

| Topic | Decision | Docs affected |
|---|---|---|
| Landing page | Build the **scrollable animated landing now** (pulled forward from Stages 4–5), in parallel with Stage 1 | 07 |
| World | **Empty Tokyo skyline at night under a huge reddish moon**, with an original **airship (blimp)** hovering over the city; its side panel glows with the visa countdown | 01, 04, 05 |
| Story order | **World first**: fog → skyline + red moon + airship → giant card in the sky → standoff → katana draw → slash splits the card → SOLUTIONS 2K27 → 4 suit chapters | 04 |
| New Blender models | `city.glb` (stylised skyline in depth layers, crossing at origin, one generic lattice tower), `airship.glb` (with emissive `Panel`), `samurai.glb` (faceless low-poly silhouette), plus katana and card. Lite-tier image plates and a static key-art image are rendered from Blender | 05 |

## 2026-12-13: realism pass (client: "the whole world looks cartoonish")

The client's plan `tokyo-mini-city-steps.md` (repo root) is now the spec for the 3D world,
katana and samurai. It overrides the stylised low-poly decision above.

| Topic | Decision | Docs affected |
|---|---|---|
| Style | **Realistic, high detail, good colour** (PBR, baked maps), still night + red moon + airship | 05 |
| City | **Real Shibuya from OpenStreetMap + SRTM elevation**, 1.6 km box around the crossing, pipeline in `world/`. Used **only as the landing world** (no walk/fly page) | 03, 05 |
| Samurai | **Original armoured samurai** (ō-yoroi style from Met Open Access references, face hidden by helmet/mask, original crest). **Design sheet shown to the client before modelling** | 05 |
| Katana | Detailed per the plan (shinogi-zukuri blade, procedural hamon, real diamond wrap, saya with sageo). Keeps the client's finish: dark steel, **red silk wrap**, gold fittings, black lacquer saya | 05 |
| Budget | High tier intro assets **≤ 15 MB, streamed**: crossing (inner zone) first, outer tiles after. Phones keep the image-based Lite tier rendered from the realistic scene | 05 |
| Attribution | "Map data © OpenStreetMap contributors (ODbL). Elevation: NASA SRTM." on the credits page and README; Met Open Access references logged | — |

## 2026-12-13: city web chunk

| Topic | Decision | Docs affected |
|---|---|---|
| City on the site | The human likes the whole Shibuya model, but the website uses **only the smallest chunk that the intro camera sees**, in full detail. The full city (`inner.glb` + 16 outer tiles) is **kept, not deleted**, as the source and for renders | 05, reference/asset-contract |
| Camera path | The intro stays close to the crossing (crane down from 160 m above the street behind it, then hero, street, standoff); the wide flyover from 900 m out is dropped because it would need the whole city | 04, reference/asset-contract |

## 2026-12-13: build stages 2-6 in one go

| Topic | Decision | Docs affected |
|---|---|---|
| Pace | The human asked for **Stages 2 through 6 back to back**, without stopping for review between stages. Each stage still passes its quality gate before the next starts; one review at the end. Stage 7 (launch) is not included | 07 |
| Missing club content | Built on the marked placeholders in `data/` (dev-only `PlaceholderBadge`); nothing invented as fact | 09 |
| Schema additions | Event `faq`; site `venue`; sponsors `becomeSponsor`; team `domain`, `suit`, `rank` and group `head`; gallery `width`, `height`, `caption` (all optional, defaults in `lib/data.ts`) | 06 |
| Card → event transition | Built with the **clone path** from `docs/reference/video-3` (fixed clone of the card face flies onto `[data-event-hero]` over an ink backdrop), not the View Transitions API: works in every browser and does not fight the GAME START entrance. Only from `/events`; other routes use the slash cut | 04 |
| Route transition | Global capture-phase link handler (`components/layout/SlashTransition.tsx`): blade line, ink halves close (300 ms), route swaps, halves split (350 ms); skipped for reduced motion, external/new-tab/hash links | 04 |
| Seal | Redesigned: a spade sliced by one blade stroke, upper half slipping along the cut (the old circle-and-bar read as a "prohibited" sign). Same drawing for the favicon set | 02 |
| Sound | All sounds original, synthesised by `scripts/audio/make_sounds.py`. Howler loads only after the visitor turns sound on; one delegated UI tick for links/buttons | 04 |
| About copy | `site.json` `about` added with **placeholder** copy about the Technical Board (club to confirm) | 03, 09 |
| Display font | Shippori Mincho B1 is **not preloaded**: next/font preloaded all 124 unicode-range slices (~6 MB per page); now only the Latin slices in use are fetched | 05 |
| Medium tier samurai | `samurai_v2_med.glb` (2048² textures) for Medium; variant chosen from the tier the canvas started on | 05 |
| Site URL | No domain yet (Q10): `NEXT_PUBLIC_SITE_URL`, else Vercel's production URL, else localhost, for metadataBase / sitemap / robots / OG | 06 |

## 2026-12-13: redesign and intro fixes (after the human viewed the site)

| Topic | Decision | Docs affected |
|---|---|---|
| UI base | The human found the UI "AI slop" and asked for Apple-style design on an open-source base: **shadcn/ui + Radix**, restyled with Apple-like restraint (rules at the top of docs/02). Custom cursor and paper grain removed | 02, 04 |
| Section colour | One continuous true-black background for every section; no cream/light bands | 02 |
| Samurai | Shown in a studio-lit **home showcase** right after the intro (turns with scroll, close-ups of the armour), because in the city's night lighting his textures don't read | 03, 04 |
| Katana | Motion follows **reference video 2**: the katana is big in frame, the persistent hero object that changes pose per chapter | 04 |
| Card | True 2.5:3.5 playing card; the cut is a thin blade-light streak and a hot seam, halves shear along the blade line | 04 |
| Fonts | JetBrains Mono and Noto Serif JP are no longer loaded on the site (no mono labels or kanji after the redesign); JetBrains Mono stays in `assets/fonts/` for the share images only | 02 |
| Intro chrome | Beat labels ("01 / Fog"…), HUD brackets and the progress rail removed; the intro speaks through the 3D scene and the title | 04 |
| Heavy work timing | One-off GPU/main-thread work (showcase canvas mount, texture uploads, raster shader builds) is done behind the loader or while the page is not scrolling (`lib/scroll-quiet.ts`), never mid-scroll. Hidden overlays that will fade in start at 1% opacity so they are rasterised early | 05 |
| City chunk | Occlusion-culled against the intro camera path (2.0 MB, 102k tris). **Changing the camera path, pointer parallax, sway or chapter lift in `Driver.tsx` means rebuilding the chunk** (`make -C world chunk`) | 05 |
| Display lettering | On the human's request ("the Borderland-themed font with the blood and rust effect"), the hero title, the four suit chapter titles and the 404 headline use **Anton** (OFL, heavy condensed caps; chosen over Big Shoulders 900, Barlow Condensed 800, Oswald, Bebas Neue, Saira Extra Condensed, League Gothic, Antonio; Rubik Distressed/Dirt and horror faces rejected) with an **original** rust-and-blood texture painted inside the glyphs (`display-rust` utility, `scripts/type/make_rust_texture.py`). Not the show's logo face or artwork (rule 6). Shippori Mincho stays on card faces, team ranks and the duel | 02 |
| Suit names | The Ghost-of-Tsushima-style stance names (Stone, Moon, Water, Wind) are replaced by the **Alice in Borderland suit rules**, on the human's request: Spades = physical, Hearts = psychological, Diamonds = intelligence, Clubs = teamwork, and the card's rank is its difficulty. Rule lines are our own wording (`suits[].rule`) | 01, 03 |

## 2026-12-13: gallery camera stage

| Topic | Decision | Docs affected |
|---|---|---|
| Gallery | The human asked for the **exact camera effect of reference video 1** on `/gallery`: a film SLR in a ring of frames, pinned, scroll drives orbit and a dolly into the lens. Built as an R3F stage (frames are planes in the same scene as the camera) instead of the DOM/CSS recipe in the breakdown; the plain grid stays below it | 03, 05 |
| Camera model | **Original 35 mm SLR** built by Blender script (`scripts/blender/camera.py`): black satin body, dark blood-red leatherette, knurled dials, prime lens with a real inner barrel and iris. No brand, no lettering | 05 |
| Interim frames | No real photos yet (Q8): the ring is filled with **original renders of the site's own 3D world** (`kind: "render"`, `placeholder: true`), never presented as photos of past editions; real photos take precedence automatically | 03 |
| Scroll after the intro | The human said that after the slash "nothing goes with the scroll": the page just scrolled. Every home section after the intro is now played by the scroll (scrubbed): a suit tracker in the chapters, counting stats, word-by-word about text, settling sponsor tiles, the closing headline. GSAP only, no new library | 04 |
| Katana through the chapters | The human asked for the katana to follow the scroll like reference video 2, and disliked the suit cards beside the chapter text ("look very AI"). The cards are gone. The hero katana stays on screen through the four suit chapters, one pose per chapter in the half the text leaves free, lit by its own studio map so the steel reads as polished metal. On phones it sweeps under the text | 04 |

## 2026-12-14: real deck cards and "the card opens a world"

| Topic | Decision | Docs affected |
|---|---|---|
| Game cards | On the human's request ("look very AI... use real deck cards which have a little rusty look and has thickness and follows the animation in the 3rd video"), `PlayingCard` is now a **printed card from a physical deck**: ivory stock, four-colour suit inks, corner indices, classic pip layouts, original court panels (crown, coronet, katana), the event name as a caption, an original procedural wear texture (rust tide-lines, foxing, edge grime, worn corners), a real-deck back (ivory margin, oxblood lattice, cut-spade motif) and visible thickness (sliding stacked edge on flat cards, real side walls in 3D). No franchise card art; no new font | 02 |
| Game card art | The human found the printed deck "generic" and asked, twice, for cards "as I gave you the reference image" (three art-deck screenshots). Faces now follow that fashion with original art only: giant red corner rank and black pip, one engraved plate filling the card (woodcut portraits of our samurai for K/Q/J; framed engravings of our world with data-driven inscriptions and a pip row for numbers), the event name in small type below, a more distressed stock. Plates are renders of the site's own 3D assets turned into ink prints by `scripts/cards/` (no tracing, no image models, no franchise or reference figures, text or marks) | 02 |
| Card click | Clicking any event card plays **"the card opens a world"** (about 1 s): lift and tilt, the others fall away, flight to the centre turning over to the back, a dive through the back with the suit colour flooding in, then the event page emerges and its entrance plays. Replaces the old clone-onto-hero morph and works from the home fan too, not only /events | 04 |
