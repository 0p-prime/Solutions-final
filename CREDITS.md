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
| GSAP (ScrollTrigger, SplitText, CustomEase, Flip) and @gsap/react | GSAP Standard License (free, including commercial use) |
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
| card.glb (two-half card) | Solutions 2K27 Technical Board | scripts/blender/card.py | Original, created for Solutions 2K27 (scripted in Blender) |
| airship.glb | Solutions 2K27 Technical Board | scripts/blender/airship.py | Original, created for Solutions 2K27 (scripted in Blender) |
| samurai.glb | Solutions 2K27 Technical Board | scripts/blender/samurai.py | Original, created for Solutions 2K27 (scripted in Blender) |
| city.glb (city, tower, neon, road) | Solutions 2K27 Technical Board | scripts/blender/city.py | Original, created for Solutions 2K27 (scripted in Blender) |
| public/images/intro/* (plates, cut-outs, key art) | Solutions 2K27 Technical Board | scripts/blender/render_plates.py | Original, rendered from the models above |

## Sounds

| Sound | Author | Source URL | Licence |
|---|---|---|---|
| (none yet) | | | |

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
