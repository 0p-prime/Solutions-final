# Solutions 2K27 Website: instructions for Claude Code

You are building the official website for **Solutions 2K27**, the annual tech fest of the
Technical Board, Army Institute of Technology (AIT), Pune. The theme is
**"Borderland: Way of the Blade"**: the empty, deadly game-world of *Alice in Borderland*,
entered by a lone samurai whose katana, stances and duels come from the world of *Ghost of
Tsushima*. It must feel **cinematic, interactive and smooth, and still professional**,
like an Awwwards-level studio site and not a fan page.

Read this file fully before every task. Then read the docs that the task touches.

## The docs (source of truth)

| File | Read it when |
|---|---|
| `docs/01-vision-and-theme.md` | Always before visual work. Story, tone, what to avoid |
| `docs/02-design-system.md` | Any UI: colours, type, spacing, components, tokens |
| `docs/03-pages.md` | Building or changing any page |
| `docs/04-motion-and-interaction.md` | Scroll intro, transitions, cursor, sound, loader, easter egg |
| `docs/05-3d-performance-assets.md` | Anything in WebGL, models, textures, performance tiers |
| `docs/06-architecture.md` | Project setup, folders, data flow, conventions |
| `docs/07-roadmap.md` | Picking the next stage and its acceptance criteria |
| `docs/08-quality-gates.md` | Before you say a stage is done |
| `docs/09-open-questions.md` | Things the club still has to decide; never invent answers |
| `docs/10-decisions.md` | Decisions made with the human since the kit; newer than other docs |
| `docs/reference/` | Breakdowns of the reference videos (technique only) |
| `docs/11-handoff.md` | Current state and next steps; read first in a new session |
| `tokyo-mini-city-steps.md` | The client's plan for the realistic city, katana and samurai |
| `data/events.json` | All event content. The only place event data lives |

If the docs and a request disagree, ask the human. If you change a decision, update the
doc in the same change.

## Golden rules

1. **Work in stages.** Do one stage from `docs/07-roadmap.md` at a time. Finish it,
   pass its quality gate, and stop for review. Do not start the next stage unasked.
2. **Professional first, theme second.** Every themed effect must keep text readable,
   navigation obvious and the Register button one tap away. If an effect fights clarity,
   tone it down.
3. **Smooth or nothing.** Target 60 fps on a mid-range laptop and a steady 30+ fps on a
   ~₹15k Android phone. If an effect can't hit that, it gets a lighter fallback (see
   performance tiers in doc 05). Never ship jank.
4. **Respect the user.** Honour `prefers-reduced-motion` (everything works with motion
   off). Sound is **muted by default**. Every interaction works with keyboard and touch.
   The site works without WebGL (2D fallback).
5. **Data-driven content.** Pages read from `data/events.json` and other files in
   `data/`. Never hard-code event names, prizes or links in components.
6. **No copyrighted franchise assets.** No Netflix/Sony/Sucker Punch logos, fonts,
   screenshots, character likenesses, music or the shows' exact UI. We use the *ideas*
   (cards, suits, visas, katana, wind, ink) in our own original designs. 3D models only
   with licences that allow it (CC0/CC-BY with credit), logged in `CREDITS.md`.
7. **Register goes to Unstop.** There is no backend, no forms that collect data, no
   payments. Every Register button opens the event's `registerUrl` in a new tab.
8. **Use the skills.** Load the matching skill from `.claude/skills/` before writing that
   kind of code (map below). Follow them unless this file says otherwise.
9. **Verify visually.** After visual work, run the site, take screenshots at desktop
   (1440×900) and mobile (390×844), check them, check the console for errors, and fix
   before reporting. See doc 08.
10. **Small, reviewable commits** with clear messages, one feature per commit.

## Skill map (`.claude/skills/`)

| Task | Load these skills |
|---|---|
| Overall look and feel, any new UI | `frontend-design`, `web-design-guidelines` |
| React structure, components, Next.js | `vercel-react-best-practices`, `vercel-composition-patterns` |
| Page-to-page transitions | `vercel-react-view-transitions`, `gsap-react` |
| Any GSAP animation | `gsap-core`, `gsap-timeline`, `gsap-react` |
| Scroll-driven scenes, pinning | `gsap-scrolltrigger`, `gsap-plugins`, `gsap-performance` |
| GSAP + Next.js setup, cleanup | `gsap-frameworks`, `gsap-utils` |
| 3D scene in React | `threejs-react-three-fiber`, `threejs-fundamentals` |
| Loading models and textures | `threejs-loaders`, `threejs-asset-pipeline`, `threejs-textures` |
| Materials, lights, shaders | `threejs-materials`, `threejs-lighting`, `threejs-shaders` |
| Glow, grading, film look | `threejs-postprocessing`, `threejs-bloom`, `threejs-exposure-color-grading` |
| Camera moves, the intro shot | `threejs-camera-direction`, `threejs-animation` |
| Slash trails, petals, sparks | `threejs-procedural-vfx`, `threejs-geometry` |
| Hover/click on 3D objects | `threejs-interaction` |
| FPS, draw calls, mobile | `threejs-performance`, `gsap-performance` |
| Checking renders look right | `threejs-visual-validation`, `webapp-testing` |
| Deploying | `deploy-to-vercel` |

Some Three.js skills mention sibling skills that are not included (for example
`threejs-temporal-stability`). Ignore those references.

## Stack (fixed)

Next.js (App Router, TypeScript, static export where possible) · Tailwind CSS v4 ·
React Three Fiber + drei + postprocessing · GSAP (ScrollTrigger, SplitText, CustomEase)
via `@gsap/react` · Lenis smooth scroll · Howler.js for sound · deployed on Vercel.
Do not add another animation or UI library without asking.

## Definition of done (every stage)

- The stage's acceptance criteria in `docs/07-roadmap.md` all pass.
- `docs/08-quality-gates.md` checklist passes: lint, types, build, Lighthouse targets,
  reduced-motion check, mobile check, no console errors.
- Screenshots taken and reviewed by you. Report what you built, what you checked, and
  anything that is still rough.
