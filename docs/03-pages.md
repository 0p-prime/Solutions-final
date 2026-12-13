# 03 · Pages

Sitemap (agreed with the club):

```
/                      Home (cinematic intro + overview)
/events                All games, grouped by suit
/events/[slug]         One event (generated from data/events.json)
/sponsors              Sponsors
/team                  Technical Board team
/gallery               Past editions
/faq                   FAQ + contact + venue
404                    GAME OVER
```

No schedule or prizes page for now (the club may add them later; see doc 09). Prize
amounts still appear on event cards and event pages.

Every page has: the nav, the slash route transition, the footer (seal, social links,
Unstop link, credits link, sound toggle), correct `<title>`/meta/OG image, and a mobile
layout designed on purpose, not just stacked.

---

## Home `/`

Goal: within 10 seconds a visitor feels the theme, knows the fest name, dates and that
there are 25+ games and a big prize pool, and can tap Register.

Sections, in order:
1. **Cinematic intro (scroll-driven)**: see the storyboard in doc 04. Ends with the
   Solutions title cut open by a slash. A "Skip intro" button is always visible.
2. **Visa / key facts strip**: `VisaTimer` to the fest start, plus 3 big numbers
   (games, prize pool, previous registrations). Values from `data/`.
3. **The four suits** (decided, doc 10): four scroll chapters carried by the intro's
   katana, one per suit, titled with its Borderland category (Physical ♠, Psychological ♥,
   Intelligence ♦, Teamwork ♣) and its rule. Each chapter changes the
   blade's pose, alternates the text side, explains the category
   with example events, and links to `/events?suit=x`. Technique: reference video 2.
   Lite/static tiers show the same chapters with a still katana image.
4. **Featured games**: the K (flagship) of each suit as large `PlayingCard`s that
   fan out on scroll.
5. **About the Technical Board / AIT**: short, plain text with an ink-wash image.
6. **Sponsors teaser**: logo strip, link to `/sponsors`.
7. **Final CTA**: "Your visa is running out." + Register (fest Unstop page).

## Events `/events`

Goal: find any event in under 5 seconds.

- Header: "Choose your game."
- Filter bar: suit (♠♥♦♣ / all), mode (online / offline), and a search box. State in URL
  query (`?suit=diamonds&mode=online`) so links are shareable.
- Grid of `PlayingCard`s grouped by suit, sorted by rank. Cards deal in with a short
  stagger. Hover: tilt and gleam. Click: GAME START transition to the event page.
- Mobile: horizontal swipe row per suit, with sticky filter chips.

## Event detail `/events/[slug]`

Goal: everything needed to decide and register, with Register always reachable.

- Hero "GAME START" screen: big card (rank + suit), event name, mono labels:
  `GAME: … · DIFFICULTY: ♦ K · CLEAR CONDITION: …`. Plays once, skippable, about 1.2s.
- Sticky info panel (desktop right column, mobile bottom bar): prize, mode, location,
  team size, dates, **Register on Unstop** button.
- Sections: About, Rounds (timeline with brush connectors), Rules, Coordinators
  (name + phone/WhatsApp link), FAQ for that event.
- Next/previous game navigation within the suit.
- Fields that are `null` in data are hidden, never shown as "TBA" spam. If a whole
  section is empty, omit it.

## Sponsors `/sponsors`

- Tiers (Title, Gold, Silver, Partners) from `data/sponsors.json`.
- Title sponsor gets a hero card; others in a clean logo grid on paper background
  (logos must stay true to brand colours; no theme filters on logos).
- "Become a sponsor" section with a contact email and a downloadable deck link
  (placeholder until the club provides one).

## Team `/team`

Layout and scroll technique: reference video 1 (`docs/reference/video-1-team-gallery.md`).
The same technique (adapted) drives the lower home sections (featured games onward).

- From `data/team.json`: faculty coordinators, core team, then heads by domain.
- Each person is a card: photo (duotone ink treatment, original photo on hover), name,
  role, optional LinkedIn/Instagram.
- Fun touch: each member gets a suit and rank chosen by the club.

## Gallery `/gallery`

- Past editions from `data/gallery.json` (images in `public/gallery/`, optimised).
- Masonry or horizontal "scroll painting" layout; images reveal with an ink wipe.
- Lightbox with keyboard and swipe navigation. Lazy-load everything.

## FAQ / Contact `/faq`

- Accordion FAQ from `data/faq.json` (general questions: eligibility, fees, travel,
  accommodation, certificates, refunds).
- Contact block: email, phone, Instagram, LinkedIn.
- Venue: AIT Pune address with a static map image linking to Google Maps (no heavy
  embedded map).

## 404: GAME OVER

- Black screen, a thin red laser line drops from the top, "GAME OVER" in display type,
  "This game does not exist." with buttons back to Home and Events.
