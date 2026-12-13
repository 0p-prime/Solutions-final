# Credits

Every third-party asset and library used by the Solutions 2K27 website, with its licence.
Add a row the moment an asset enters the repo (CLAUDE.md rule 6).

## Fonts (SIL Open Font License 1.1, via Google Fonts, self-hosted by next/font)

| Font | Use | Licence |
|---|---|---|
| Shippori Mincho B1 | Display / headings | OFL 1.1 |
| Inter | UI / body | OFL 1.1 |
| JetBrains Mono | HUD / numbers / labels | OFL 1.1 |
| Noto Serif JP | Kanji accents | OFL 1.1 |

## Libraries

| Library | Licence |
|---|---|
| Next.js, React | MIT |
| Tailwind CSS | MIT |
| GSAP (ScrollTrigger, SplitText, CustomEase) and @gsap/react | GSAP Standard License (free, including commercial use) |
| Lenis | MIT |
| Howler.js | MIT |
| Zod | MIT |
| three, @react-three/fiber, @react-three/drei, @react-three/postprocessing | MIT |
| Playwright | Apache-2.0 |

## 3D models

Models are built in Blender by script (`scripts/blender/`), so they are original work.
Any sourced model must be listed here with title, author, URL and licence (CC0 / CC-BY).

| Asset | Author | Source URL | Licence |
|---|---|---|---|
| katana.glb (katana, sheath) | Solutions 2K27 Technical Board | scripts/blender/katana.py | Original, created for Solutions 2K27 (scripted in Blender) |
| katana_v2.glb (realistic katana and sheath; original procedural design, the hamon and the openwork are original) | Solutions 2K27 Technical Board | scripts/blender/katana_hero.py, scripts/blender/katana_game.py | Original, created for Solutions 2K27 (scripted in Blender). Proportions checked against Met Open Access references (IDs 21811, 21889; CC0), logged in refs/katana/SOURCES.md. Render lighting: Poly Haven `studio_small_09` HDRI by Greg Zaal (CC0) |
| card.glb (two-half card) | Solutions 2K27 Technical Board | scripts/blender/card.py | Original, created for Solutions 2K27 (scripted in Blender) |
| airship.glb | Solutions 2K27 Technical Board | scripts/blender/airship.py | Original, created for Solutions 2K27 (scripted in Blender) |
| samurai.glb | Solutions 2K27 Technical Board | scripts/blender/samurai.py | Original, created for Solutions 2K27 (scripted in Blender) |
| city.glb (city, tower, neon, road; old stylised city, replaced by `public/models/city/` once integrated) | Solutions 2K27 Technical Board | scripts/blender/city.py | Original, created for Solutions 2K27 (scripted in Blender) |
| public/models/city/* (realistic Shibuya tiles; geometry from OSM/SRTM, see above) | Solutions 2K27 Technical Board | world/scripts/build_city.py | Original build; map data ODbL (© OpenStreetMap contributors), elevation NASA SRTM |
| public/images/intro/* (plates, cut-outs, key art) | Solutions 2K27 Technical Board | scripts/blender/render_plates.py | Original, rendered from the models above |

## Map and elevation data

| Asset | Author | Source URL | Licence |
|---|---|---|---|
| Building footprints, roads, rail, water, parks, trees of Shibuya (in `public/models/city/*.glb`, rebuilt by `world/`) | OpenStreetMap contributors | https://www.openstreetmap.org/copyright (via the Overpass API) | ODbL 1.0. On screen (site footer) and in the README: "Map data © OpenStreetMap contributors (ODbL)." |
| Ground elevation of Shibuya (terrain in `public/models/city/*.glb`) | NASA SRTM 30 m, served by OpenTopoData | https://www.opentopodata.org (dataset `srtm30m`) | Public domain data. Credit: "Elevation: NASA SRTM." |

Facade, window, sign and road textures of the realistic city are generated procedurally by
`world/scripts/textures.py` (original work, no third-party texture files). The glowing signs use
abstract glyph shapes, no real brands or logos.

## Images and textures

| Asset | Author | Source URL | Licence |
|---|---|---|---|
| (none yet) | | | |

## Samurai v2 (armoured samurai, `public/models/samurai_v2.glb`)

| Asset | Author | Source | Licence |
|---|---|---|---|
| MPFB2 (MakeHuman Plugin for Blender) 2.0.18, used headless for the base body and the game_engine rig. Its targets and base mesh produce CC0 output | Joel Palmius and the MakeHuman community | https://extensions.blender.org/add-ons/mpfb/ , https://github.com/makehumancommunity/mpfb2 | Add-on code GPL-3.0-or-later; generated characters CC0 |
| Armour references (study only, no pixels used): Met Open Access IDs 22506, 35694, 23025, 35770, 22674, 22158, 27588, 22097, 22520, 24168, 22602, 35721, 894753, 22606, 24975 | The Metropolitan Museum of Art | `refs/armour/SOURCES.md` | CC0 (Open Access) |

All armour plates, lacing, helmet, mask, crest, scarf and textures are original procedural work
(`scripts/blender/samurai_v2_*.py`). No HDRIs or third-party textures are used for the samurai.

Moon surface in the Blender renders (not shipped): NASA/GSFC/Arizona State University LRO LROC colour mosaic via NASA SVS (https://svs.gsfc.nasa.gov/4720), public domain.

## Sound

All sounds are original, synthesised procedurally by `scripts/audio/make_sounds.py`
(numpy + scipy, fixed seed): no third-party recordings.

| File | Use |
|---|---|
| `public/audio/ambient.wav` | Wind and distant city hum loop (12 s) |
| `public/audio/draw.wav` | Katana draw |
| `public/audio/slash.wav` | The slash |
| `public/audio/flip.wav` | Card flip |
| `public/audio/tick.wav` | UI tick |
| `public/audio/start.wav` | GAME START sting |

## Share images

`assets/fonts/` holds Latin-only subsets of Shippori Mincho B1 Bold and JetBrains Mono
Medium (both SIL OFL 1.1, from github.com/google/fonts), read at build time by `lib/og.tsx`
to draw the Open Graph cards. They are never sent to visitors.

## Samurai showcase stills

`public/images/showcase/beat-{1,2,3}.webp` are captured from the site's own studio-lit samurai scene (`components/three/ShowcaseCanvas.tsx`, three.js RoomEnvironment), so they are original renders of the models above.
