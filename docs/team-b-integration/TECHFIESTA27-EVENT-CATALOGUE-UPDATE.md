# TechFiesta'27 event catalogue update

Preparation and demo readiness, not the formal Phase 5 integration. Rule applied everywhere: nothing from last year (Ambiora, ’26, Paradox theme, Shirpur venue, 2026 email) is presented as current TechFiesta'27 information. Backend values win; with no backend value the UI shows nothing or "Details to be announced".

## Old events removed from display
Last year's Ambiora 2026 list (Treasure Hunt, Pitch Your Own App, CineTech, Deep Fake Hisence, Tech Arena, Aspire Quest, Code Vyuh 26 and the rest, with their paradox/koan/about text) is not shown anywhere. It is kept unchanged as history in `src/data/archive/ambiora-2026-events.js` and imported nowhere. The old FAQ answers that named those events and the old local-only registration pass were also removed.

## The 15 confirmed events
Category "Technical and Main Events": Treasure Hunt – Decode the Unknown; Fly Race Conquer (Drone-O-Mania); Trade Rush – Buy. Sell. Outsmart.; Keystone – Flash the Keys. Escape the Room.; The Last Testcase – Algorithmic Survival; Ghost in the Packet – Trace. Exploit. Capture.; NMShark – Pitch. Negotiate. Dominate.; Hackathon – 24 Hrs.
Category "E-Sports Events": Valorant; Minecraft Bedwars; Minecraft Border Shrink PVP; BGMI; FIFA – Solo + Doubles; ARVR Games; F1 Racing.
More will be added.

## How to add an event
Admin Portal, Events, New event (it takes a title and a slug); set the category on the Details page; then Publish on the Lifecycle tab (Publish requires a category). It appears on /events, /events/:slug and the schedule with no code change (the site reads `GET /api/events`).

## Fields shown as "Details to be announced"
Description, organiser/club, dates and times, venue, rules, prizes. Fee, team size, capacity, participation mode and eligibility ("Open to") are shown only when the event has a registration window (opens or closes set), because the backend otherwise fills defaults (solo, free, unlimited, NMIMS and external) that are not facts. When shown, eligibility is humanised ("NMIMS students", "External participants"). Paradox, koan and about blocks are hidden (no data). Each event uses a neutral category-level diagram.

## Modes
- Default (backend): events from `GET /api/events` and `/api/events/:slug`; schedule `/api/schedule`; festival info `/api/fest`; FAQ `/api/faq`; sponsors `/api/sponsors`. Same-origin `/api`. A failure shows "Events could not be loaded. Please try again." with a retry; there is no silent fallback to fake data.
- Static: build with `VITE_CATALOGUE_SOURCE=static`. Uses `src/data/events.js` (the 15 names only), no schedule, a short neutral FAQ, no API calls.

## Festival defaults (src/data/fest.js)
Static defaults now carry no last-year facts: theme, host, city and email are null; campuses are `[]`; edition is 2027. Values from `GET /api/fest` overwrite them (the trailing `'27` is stripped from the name because the UI adds ’27 itself). Campuses come ONLY from the backend (owner decision OD-14), never from a built-in list; when the list is empty the NMIMS signup campus field says "Campus list not available yet" and the form cannot be submitted. `formerly: "Ambiora"` is kept as history. Everything that shows these values uses `useFest()` so it updates when `/api/fest` arrives. Footer, Contact and others hide host, city and email when null. The Contact campus photo is shown only when the backend has set a host (the photo itself is Team A's Shirpur picture; flagged for the owner).
Socials: backend socials are used when non-empty; otherwise Team A's existing Ambiora social accounts are kept (they are the festival's accounts, not event info). Flagged for the owner.

## Home page
- The "About the theme" block (Penrose-stair copy ending "It was Ambiora. Now it is …") is hidden while the backend theme is null; when a theme is set it shows with the backend theme name. The empty section keeps its camera stop.
- "Techfiesta in numbers": numbers are rendered in the DOM at their final value (live catalogue count; the "24-hour hackathon" clause only when an event title contains "24 Hrs"); the count-up only animates visually. Nothing is shown while the list loads.
- The 3D walk (Rooms, World, stop labels) is built at load from the static confirmed list in `src/data/events.js`, so a new Admin event appears on /events, event pages and the schedule but not in the 3D walk until that file is edited. Paintings use the short name before " – ". The floating word and the footer text use "TechFiesta" and ’27.

## Other
- Signup consent sentence is a placeholder ("I agree to the privacy notice."); the owner must supply the final text.
- Page titles come from the festival name and year; the site title is "NMIMS TechFiesta’27".
- Registration: not implemented in the backend (slices 4.6a/4.6b). /register shows "Registration is not open yet", no form, no pass. The old form is in git history.
- Event descriptions are Markdown source, shown as plain text (no markdown library added, raw HTML never inserted).
- Profile "Saved" panel uses `useSaved()` and the live catalogue, so saved events show by title without times.

## Copy to confirm and open owner items
- Copy kept as the festival's identity, to confirm: "the inter-NMIMS technical festival" (default tagline, index description); the Home premise sentence "It was Ambiora. Now it is …" (shown only when a theme is set); About page story text; sponsorship tier names (partnership details are now "shared on request").
- Last year's invented copy removed or neutralised: Schedule title is "Hour by hour, once announced"; sponsor perks removed; "this weekend" and "core team announced with registration" removed.
- The Unique User ID prefix "TF26-" is shown in the '27 edition (backend TB-53).
- `public/moments/sheet.jpg` (the photo strip) may depict last year's events.
- `/events` sorts by title within category, so the "Fig." numbering differs from the Home 3D walk, which follows the static confirmed list in `src/data/events.js`.
- Profile no longer shows passes: registration is not implemented; the panel says "Registration is not open yet" and the local `tf-passes` storage is not read.
- The Home "N events." line uses the live catalogue count; the 3D walk's "of 15" stays static.
- A development-only "Demonstration environment" note shows in the footer when `import.meta.env.DEV` is true.
- Static preview mode hides sign-in and sign-up ("Sign-in is not available in this preview") so no credential is posted to a backend-less origin.

## Gaps
- No venue field on the event itself; venue exists only on schedule slots.
- Backend returns empty strings for unset club and description; treated as not set.
- Theme, tagline, host, city are not yet set in the backend `/api/fest`.
- Home premise copy and Team A's Ambiora social links remain Team A content pending owner decisions.
