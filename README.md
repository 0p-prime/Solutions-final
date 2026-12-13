# Solutions 2K27 website kit

The starting kit for building the Solutions 2K27 website ("Borderland: Way of the
Blade") with Claude Code, in stages.

## What's inside

- `CLAUDE.md`: rules Claude Code reads automatically: theme, golden rules, skill map,
  definition of done.
- `docs/`: the full spec: theme, design system, pages, motion, 3D/performance,
  architecture, staged roadmap, quality gates, open questions.
- `data/events.json`: all 23 events from Solutions 2K26 with Unstop links and
  proposed suits/ranks (to be updated for 2K27).
- `.claude/skills/`: 33 agent skills Claude Code loads automatically:
  - GSAP (official, GreenSock): core, timeline, ScrollTrigger, React, frameworks,
    plugins, performance, utils
  - Three.js / R3F (cloudai-x): fundamentals, R3F, loaders, asset pipeline, textures,
    materials, lighting, shaders, geometry, animation, interaction, postprocessing,
    performance
  - Three.js visuals (scottstts): camera direction, procedural VFX, bloom, colour
    grading, visual validation
  - Anthropic: frontend-design, webapp-testing
  - Vercel: vercel-react-best-practices, vercel-composition-patterns,
    vercel-react-view-transitions,
    web-design-guidelines, deploy-to-vercel

## How to use

1. Create an empty folder (or a new GitHub repo) for the website and unzip this kit
   into it, so `CLAUDE.md` and `.claude/` sit at the root.
2. Open Claude Code in that folder and start with:
   > Read CLAUDE.md and all docs, then do Stage 0 from docs/07-roadmap.md.
3. Review the screenshots and the report, give feedback, then ask for the next stage.
4. Meanwhile, collect the answers in `docs/09-open-questions.md` from the club and
   tell Claude Code to update `data/` when you have them.

## Skill sources and licences

- greensock/gsap-skills (MIT)
- cloudai-x/threejs-skills (MIT)
- scottstts/Threejs-Awesome-Graphics-Agent-Skills (MIT)
- anthropics/skills (see each skill's LICENSE.txt)
- vercel-labs/agent-skills (see the repository)

Downloaded 13 December 2026. To update a skill, re-download it from its repository.

## Development

```bash
npm install
npm run dev         # http://localhost:3000
npm run lint
npm run typecheck
npm run build       # static export to ./out
npm run format
```

- `/styleguide` shows every design token (colours, type, spacing, radii, eases).
- In development a small HUD (bottom right) shows the performance tier and live FPS.
  Force a tier with `?tier=high|medium|lite|static`.
