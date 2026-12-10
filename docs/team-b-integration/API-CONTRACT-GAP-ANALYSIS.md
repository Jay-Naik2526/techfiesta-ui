# API contract gap analysis

Prepared 2026-12-10. Read-only analysis; nothing was run (no backend, no tests, no build). Evidence is cited as `file:line` or route. Where I could not verify something it says **not verified**.

Companion files: `TEAM-B-BACKEND-API-INVENTORY.md` (what the backend serves) and `FRONTEND-BACKEND-INTEGRATION-MATRIX.md` (page by page). Fork state: baseline `HEAD a839085` plus an in-progress working copy being rewritten by someone else at 18:26 IST (see matrix section 0). Section 6 reviews that in-progress code against the backend.

## 0. The ten gaps, ranked

| # | Gap | Severity for a demo | Where |
|---|---|---|---|
| G-1 | The backend is not deployed; a Vercel-hosted site can only reach it through a same-origin `/api` forward to a future public URL. Django has no `CSRF_TRUSTED_ORIGINS`, no CORS, and per-address rate limits that a proxy collapses | **Blocking** for a hosted demo | section 5 |
| G-2 | Registration, checkout, payments, passes, teams: **not implemented** in Team B (slices 4.5, 4.6a-f not built). The fork's Register page can only stay local | **High** (Register cannot be real) | section 4 |
| G-3 | Backend defaults assert unconfirmed facts: `fee_type FREE` with `fee_amount 0`, `participation_mode SOLO`, `capacity null` (unlimited), both participant types allowed, `base_coin_reward 0`. There is **no "configured" flag**, and `REGISTRATION_OPEN` does not require a fee to be set | **High** (can show "Free" or "Solo" as fact) | section 2.3 |
| G-4 | Events with no schedule: `slots` is `[]`, the event is absent from `/api/schedule`, and slots cannot even be entered until festival start and end dates are set. Several fork pages index `slots[0]` | **High** (page crashes or empty schedule) | section 2.4 |
| G-5 | Editorial fields (`art`, `pdx`, `koan`, `about`, `short`) are not in the API by design (FR-API-18). `Art` throws for an unknown key; new events need a fallback | **High** until handled (in-progress code uses a per-category art key) | section 3 |
| G-6 | Campus list is empty until an Admin adds campuses (OD-14: list not supplied) and `"Other"` is refused; if the frontend keeps its static campus list, **every NMIMS signup fails with a `campus` error** | **High** for signup | section 6, G-8 |
| G-7 | No public categories endpoint; categories are not seeded; publishing needs a category. No event-level venue. Public feed does not expose event `options` (Tech Arena games, FIFA singles/doubles) | Medium | sections 2.5, 2.6 |
| G-8 | `/api/fest` gives `start` as a **date** only; the fork turns it into midnight, so a countdown would assert a start time that nobody set. `edition` is free text but the UI prints `edition.slice(2)` | Medium | section 6 |
| G-9 | Static fallbacks in `fest.js` still carry last year's contact email and social links (`ambiora2026@gmail.com`, Ambiora handles), shown whenever the backend value is null | Medium (owner decision) | section 6 |
| G-10 | Description, FAQ answer and biography are **Markdown source**, never HTML. A frontend that prints them as plain text shows raw Markdown; one that injects HTML opens an XSS hole | Medium | section 3 |

---

## 1. What the fork's UI uses (read from the code)

Baseline `src/data/events.js` (11 events from last year; the SRS calls them "demonstration placeholders", SRS line 956): per event `slug, title, short?, pdx, category, by, art, slots[{day,start,end|null,label?,note?}], team [min,max]|null, koan, desc, about, eligibility?, games[{name,note,cap}]?`; derived `index`, `no`. Constants `CATEGORIES = ["Competition","Hackathon","Gaming","Workshop"]`.
`src/data/fest.js`: `name, edition ("2026"), theme, formerly, tagline, host, city, email, start (ISO datetime), dates{1,2,3}, provisional, socials[{label,href}], campuses[strings]`.
`src/data/faq.js`: `{q, a, k}`. `src/lib/auth.js` baseline: `signUp, logIn, logOut, updateProfile, updateAvatar, changePassword, getPasses, addPass`, returning `{ok, error, field}`.

New catalogue (working copy `src/data/events.js`, 15 titles: 8 under "Technical and Main Events", 7 under "E-Sports Events"; same list as `scripts/seed_demo_content.py` in the backend repo, which is untracked): only `slug`, `title`, `category`; everything else `null`.

---

## 2. Can the backend hold the 15 confirmed events with only a title and a category?

### 2.1 Short answer
**Yes.** Verified from code, not by running it.

| Question | Answer | Evidence |
|---|---|---|
| Required fields on create | `title` and `slug` only. Everything else is optional or defaults. `category_id` is optional on create | `backend/apps/events/service.py:193-195` (`for name in ("title","slug")` required when creating); `_category_problem` returns no error for a null category in DRAFT, `service.py:375-378` |
| Slug | **Required, supplied by the caller, not generated.** Lowercase letters/digits separated by single hyphens, at most 80 characters, unique, also unique against retired slugs | `events/slugs.py:23-24, 42-60`; `events/models.py:21-23` |
| What DRAFT to PUBLISHED needs | Readiness: the parent exhibit (if any) must not be archived, and **a category must be set**. Nothing else (no description, schedule, fee, capacity, team size, coordinator, venue) | `events/lifecycle.py:76-87` (`_publish_problems`) |
| Who can publish | Admin only (`lifecycle.transition` locks the actor with `roles={Role.ADMIN}`); body `to`, `expected_state`, and a mandatory `reason` | `lifecycle.py:156`, `events/views.py:260-275`; reason: `lifecycle.py:147` |
| Does publishing need a registration window, coordinator or fee | No. Those are only checked for the later move to `REGISTRATION_OPEN` (window dates, roster lock for teams, options, prerequisites) | `lifecycle.py:89-109` |
| Does the public feed show it | Yes once state is not DRAFT and it is not archived: `GET /api/events` and `GET /api/events/<slug>` | `events/public.py:15-16` |
| Categories exist? | **Not seeded.** The migration seeds only the settings row. An Admin creates categories first (`POST /api/admin/event-categories`, needs `reason`, response key `category`) | `festival/migrations/0001_initial.py:64-85` (seed is settings only); CONVENTIONS section 7 |
| Is this exercised? | The demo seed does exactly this through the real API (create event with `title`, `slug`, `category_id`, `reason`, then `POST .../transition` `to PUBLISHED`). The execution board records it "ran clean on the live stack". I did not run it | `scripts/seed_demo_content.py:180-207` (untracked file), `docs/phase-4/PHASE-4-EXECUTION-BOARD.md` section 6a |

The events from the confirmed list contain en dashes, parentheses and a full stop. Title limit is 200 characters; a slug is built by a mechanical rule (ASCII letters/digits, other runs become one hyphen). The backend seed and the fork's `slugify` use the same rule, so slugs agree **if the Admin enters them**; the backend never derives a slug itself.

### 2.2 What the public feed returns for such an event

`backend/apps/events/feed.py:_public_event` (from line 174) for an event created with only title, slug, category and then published:

| Public field | Value | Is this a fact? |
|---|---|---|
| `id` | `EV-XXXXXXXX` (generated reference) | system id |
| `slug`, `title`, `category` (name string) | as entered | **confirmed** |
| `parent_exhibit` | `null` | unset |
| `organising_club` | `""` | unset |
| `description` | `""` | unset |
| `participation_mode` | `"SOLO"` | **default, not confirmed** |
| `min_team_size`, `max_team_size` | `null` | unset (SOLO) |
| `fee_type` | `"FREE"` | **default, not confirmed** |
| `fee_amount` | `0` | **default, not confirmed** |
| `capacity`, `places_remaining` | `null` | unset; null means "uncapped" in the contract (CONVENTIONS 9b.1) |
| `base_coin_reward` | `0` | default |
| `slots` | `[]` | unset |
| `eligibility` | `participant_types ["NMIMS","EXTERNAL"]`, `years null`, `campuses []`, `programmes null`, `prior_events []` | **default "everyone allowed"** (`allow_nmims`, `allow_external` default True, `models.py:138-139`) |
| `registration_state` | `"PUBLISHED"` | real state |
| `registration_open` | `false` | real |
| `registration_opens_at`, `registration_closes_at`, `roster_lock_at` | `null` | unset |

The backend deliberately has **no** prize, rules, coordinator, venue, or description-required concept: there is no field for prize or rules at all (`EVENT_COLUMNS`, `service.py:64-84`: `exhibit_id, title, slug, category_id, organising_club, description, participation_mode, min/max_team_size, fee_type, fee_amount, capacity_limit, base_coin_reward, winner_coin_reward, registration_*, roster_lock_at, requires_sidequest_linkage, option_required`, plus `options`, `eligibility`). A coordinator is an `EventStaffAssignment` (admin-only data, never in the public payload). Prize and rules would have to go into the Markdown `description` (max 10,000 characters) until a field is added (not planned in any slice I read; not verified against all plans).

### 2.3 Defaults that would assert something unconfirmed, and how the frontend must treat them

There is no flag meaning "this value was set by a person". A value of `FREE`/`0`, `SOLO`, `null` capacity cannot be told apart from a deliberate setting.

| Backend default (published event) | Wrong reading | Frontend rule |
|---|---|---|
| `fee_type "FREE"`, `fee_amount 0` | "Free entry" | Do not show a fee until the event has a registration window (or a later explicit signal). Show "Fee to be announced" |
| `participation_mode "SOLO"`, team sizes null | "Individual event"; the fork treats `team: null` as "Announced with registration" in the baseline but SOLO could read as fact | Do not show mode or team size until the registration window exists; for FIFA "Solo + Doubles" or Valorant, never infer from the default |
| `capacity null` / `places_remaining null` | "Unlimited places" | Show nothing, or "Places to be announced". Never "unlimited" |
| `base_coin_reward 0` | "no coins" | Do not show |
| `eligibility.participant_types ["NMIMS","EXTERNAL"]`, `years null` | "open to everyone" | Do not show eligibility until announced. (Aspire Quest "third year only" was last year's text) |
| `registration_state "PUBLISHED"`, `registration_open false` | accurate: not open | Safe to show "Registration opens soon" only if the organisers agree; otherwise "Details to be announced" |
| `description ""`, `slots []`, `organising_club ""` | accurate: empty | Show "Details to be announced"; do not substitute last year's text |

**Residual risk even with a registration window.** `_open_problems` (`lifecycle.py:89-109`) checks the two window dates, a team's roster lock, required options, archived prerequisites and campus/external consistency. It does **not** check that a fee or a participation mode was chosen, so an event can be `REGISTRATION_OPEN` with the default `FREE`/`SOLO`. A rule "show the fee only when a window exists" (the in-progress `catalogue.js:131` does this) is a good heuristic but not a guarantee. A real fix is a Team B change (for example an explicit "fee confirmed" requirement before opening); that is an owner/backend decision, I am not proposing a field.

### 2.4 Schedule and venue gaps

| Item | Finding | Evidence |
|---|---|---|
| Slots need festival days | `ScheduleSlot.day` is a foreign key to `festival.FestivalDay`; day rows exist only while **both** festival start and end dates are set; `day_count` is 0 until then | `events/models.py:276-293`, `festival/days.py:56-60`, `festival/public.py:21-24` |
| Public schedule while dates unset | `days: []`; each day carries only events that have slots | `events/feed.py:274-` (`schedule()`) |
| An event with no slots | absent from `/api/schedule`; `slots: []` on the event | `feed.py` |
| Venue | **No event-level venue.** Only `ScheduleSlot.venue` (nullable, 200 chars). The fork's "Where" line (`EventDetail.jsx:57`) uses `FEST.host`, which is the host campus, not a venue | `events/models.py:290` |
| `slots[]` indexing in the fork | `slots[0]` is read without a guard in baseline `EventDetail.jsx:38,55`, `Events.jsx:27,75`, `Profile.jsx:109`, `Register.jsx:150-156`, `components/Rooms.jsx:69`, `lib/mylist.js:16` | read from the files |
| Slot "label" ("Workshop", "Competition") | no field; `note` (300 chars, nullable) is the nearest | `events/models.py:291` |

### 2.5 Categories (Admin-managed)
- `festival.EventCategory`: `name` (case-insensitively unique), `display_order`, `is_active`. Create/edit via `GET/POST /api/admin/event-categories`, `PATCH /api/admin/event-categories/<id>`; no delete (deactivate); every change needs a `reason`; Admin only.
- **No public list of categories.** The feed carries only `category` as a name string, and no `display_order`. The frontend must derive the filter set from the events it received (the in-progress `categoriesOf` does this) and cannot show a category with zero published events.
- A newly chosen category must be active; an event that already has an inactive category keeps it, and the public feed still prints the name (`service.py:375-384`, `feed.py` uses `event.category.name`).
- The fork's old fixed list ("Competition", "Hackathon", "Gaming", "Workshop") no longer fits the new two categories ("Technical and Main Events", "E-Sports Events"; names come from the seed, they are not a backend constant).

### 2.6 Activate, deactivate (archive), restore, and delete
- `POST /api/admin/events/<id>/archive` and `.../restore`, both needing `version` and `reason`, Admin only. Only a `DRAFT` or `PUBLISHED` event can be archived (`lifecycle.ARCHIVABLE_STATES`, line 52). An archived event leaves the public feed: detail answers 404, exactly like an unknown slug (`public.py`).
- There is **no delete route** (`events/urls.py`). The SRS capability table says "Create / delete events"; the code offers archive and restore only.
- Backward moves: `REGISTRATION_OPEN -> PUBLISHED` and `REGISTRATION_CLOSED -> REGISTRATION_OPEN` (FR-CFG-16). Moves from `LIVE` onward are refused ("arrives with a later release"), `lifecycle.py:123-130`.
- No timer moves any state (SD-103 O-3): opening and closing are explicit Admin actions.

### 2.7 Individual event pages and slugs
`GET /api/events/<slug>`; a retired slug answers with the event under its current slug (so old links keep working, FR-API-19, `public.py:resolve_public_slug`). A published slug can change only with `confirm_slug_change: true` and a reason (`slugs.py:28-33`). The fork's route is `/events/:slug`; the 3D home page opens `/events/${EVENTS[i].slug}` (baseline `Home.jsx:57`) from the **static** list, so the static slug and the Admin-entered backend slug must be identical or the link gives 404.

### 2.8 Registration status
Per event: `registration_state` (one of the 8 states), `registration_open` (state is `REGISTRATION_OPEN` and the window is currently open, `feed.py:_public_event`), `registration_opens_at`, `registration_closes_at`, `roster_lock_at`. The advice from CONVENTIONS 9b.1: use `registration_open` for a Register button; the server decides at submission. No registration endpoint exists (section 4).

### 2.9 Future additions (how they would arrive)

| Future content | How it is entered (Admin Portal, existing API) | How the fork receives it |
|---|---|---|
| Description, club, team size, fee, capacity, eligibility, coin reward | `PATCH /api/admin/events/<id>` | same public fields; frontend must render Markdown safely and format paise |
| Dates and times | festival start/end via `PATCH /api/admin/config`, then `PUT /api/admin/events/<id>/schedule` | `/api/fest` days, `/api/events` slots, `/api/schedule` |
| Venue | per slot (`venue`) | `slots[].venue` |
| Registration open | window dates, then transition to `REGISTRATION_OPEN` | `registration_open` |
| Sub-games (Tech Arena style: Valorant 5, BGMI 4, FIFA singles/doubles) | `options` on the event (`option_required`) | **not in the public feed**; options are exposed only on the admin payload (`serializers.py:option_payload`). Modelling choice for the owner: separate events, options, or an exhibit grouping (`parent_exhibit` exists) |
| Speakers/judges linked to events | `/api/admin/speakers` with `event` | `GET /api/speakers?event=<slug>` |
| Editorial flourish (paradox, hook, art, short title) | **never in Team B** (FR-CFG-8, FR-API-18) | frontend keeps it keyed by slug |
| Registration, payment, passes, results, coins spending | later slices (4.5, 4.6a-f, 4.11, 4.10, 4.12) | no endpoint yet |

---

## 3. Editorial fields and rendering

| Fork field | Backend | Gap |
|---|---|---|
| `art` (key into `ART` map) | none | `Art.jsx` runs `ART[k]()` and throws if `k` is unknown. Every API event needs an art key. In-progress code uses `artFor(category)` (a neutral diagram per category), so a missing key cannot occur for known categories; a new category falls back to `"theseus"` (`events.js`). `"theseus"`, `"tower"` and `"wheel"` all appear in `src/data/art.js` |
| `pdx`, `koan`, `about`, `short` | none (FR-API-18 forbids them in the payload) | New events have none: the UI must not show last year's paradox text for them |
| `desc` | `description`, **Markdown source** | Render with raw HTML disabled; links only https or mailto; no images (CONVENTIONS 9b.1). Same for FAQ `answer` and speaker `biography` |
| other text | plain | escape; never `dangerouslySetInnerHTML` (the fork already uses it for its own `ART` markup only: `Art.jsx`) |

---

## 4. Planned, not available (do not present as working)

| Fork feature | Backend status | SRS area or slice |
|---|---|---|
| Register page: submit, team members, pass `TF26-XXXX` | none. Pass ids are made in the browser (baseline `Register.jsx:93-95`) | registration and capacity 4.6a-4.6b; teams 4.6c-4.6e (FR-REG, FR-TEAM); `DUPLICATE_REGISTRATION`, `EVENT_FULL`, `CHECKOUT_BLOCKED` are reserved codes only |
| Fees, payment, receipts | none | 4.5 payments (plan written, OD-01 gateway undecided) |
| "My registrations", passes on Profile | none | 4.6 |
| Aspire Quest "3rd year only" check, clash detection | client-side only; the SRS says no clash logic is built (SRS line 1347); eligibility is enforced server-side at registration (FR-API-30) in 4.6 | 4.6 |
| Profile email or SAP change | backend ready (held until verified, `PATCH /api/auth/profile` + `POST /api/auth/otp/verify` with `purpose`), UI not built | INTERIM (OD-38) |
| Avatar | no backend field | none planned in the SRS (not found) |
| Contact / sponsor enquiry form | none; SRS marks optional | SRS section 15.7 item 13 |
| Announcements, accommodation, analytics, SideQuest, predictions, redemption | none | 4.7b, 4.13, 4.14, 4.8, 4.10, 4.12 |

---

## 5. Deployment gaps (Vercel and a not-yet-deployed backend)

**Facts from the backend code**
- No CORS library or setting; **no `CSRF_TRUSTED_ORIGINS`**: searched `backend/config` and `backend/apps`, no match. The API assumes same-origin or one registrable domain (OD-04 recommendation in `docs/OPEN_DECISIONS.md` line 30; OD-04 is **open**, Phase 7).
- `ALLOWED_HOSTS` comes from env `DJANGO_ALLOWED_HOSTS` (`config/settings/base.py:19`); dev default `127.0.0.1,localhost` (`dev.py:7`).
- Cookies: Django defaults `sessionid`, `csrftoken`; `SESSION_COOKIE_SAMESITE = "Lax"` (`base.py:155`), no `*_COOKIE_DOMAIN`, so host-only cookies; both `Secure` in production (`prod.py:38-39`).
- Production refuses plain HTTP with 403 (`RejectInsecureRequestMiddleware`, `core/middleware.py`); `SECURE_PROXY_SSL_HEADER` is trusted **only if** `TF_TRUSTED_PROXY_COUNT >= 1` (`base.py:109-121`, `prod.py:15-19`). That variable is mandatory in production.
- Rate limits are per client address as seen through the trusted proxy count. CONVENTIONS 11 and OD-04 note: if a site relays API calls through its own server, every user shares one address (one shared bucket and the wrong audit source address). Defaults that matter: `signups_per_ip` 50 per 60 minutes, `login_failures_per_ip` 100 per 15 minutes, `public_reads_per_ip` 6000 per minute (`festival/models.py:127-137`).

**What this means for Vercel** (Vercel behaviour stated from its documentation unless marked "not verified")
1. A Vercel project can forward `/api/...` to an external backend with a `rewrites` entry, and the first matching rewrite wins, so the `/api/:path*` rule must come **before** the existing `"/(.*)" -> "/index.html"` catch-all. The fork's `vercel.json` currently has only the catch-all (checked at 18:26). The destination must be a public HTTPS backend URL; none exists yet.
2. The browser sees one origin (the Vercel domain), so no CORS is needed and the session/CSRF cookies are first-party host-only cookies for that domain. Whether Vercel passes `Set-Cookie` through a rewrite unchanged: **not verified**; test it.
3. **CSRF Origin/Referer check (not verified end to end).** Django's CSRF middleware compares the request's `Origin`/`Referer` with the host it sees, plus `CSRF_TRUSTED_ORIGINS`. If the backend receives its own hostname as `Host` (as with a typical proxy) while the browser's `Origin` is the Vercel domain, every unsafe request (login, signup, logout) would be refused 403 "CSRF verification failed." because the Vercel origin is not trusted and there is no setting for it. The Vite dev proxy avoids this by keeping the browser's own `Host` (`changeOrigin: false`, the in-progress `vite.config.js` comment says so). Resolution options are all Team B decisions outside this assignment: add `CSRF_TRUSTED_ORIGINS` for the Vercel origin, or forward the original `Host`. I changed nothing.
4. **`ALLOWED_HOSTS`** must contain whichever host the backend actually receives (the backend domain or the Vercel domain; which one Vercel sends upstream is **not verified**).
5. **Client address.** All visitors may reach the backend from Vercel's egress addresses, collapsing per-address limits (50 signups per hour for the whole fest would be a demo-time failure). The backend needs `TF_TRUSTED_PROXY_COUNT` set to match the real proxy chain, and the proxy must supply a trustworthy `X-Forwarded-For`; whether Vercel's rewrite does so is **not verified**.
6. **HTTPS.** Prod requires `X-Forwarded-Proto: https` trust (point above); the backend host must terminate TLS or sit behind a proxy that overwrites that header.
7. Public JSON answers carry ETag and `Cache-Control: no-cache`; any response that sets a cookie becomes `private, no-store` (`core/middleware.py`). Do not cache `/api/auth/*`.
8. **Quick local demo path** already in the fork: `scripts/share.sh` serves `vite preview` through a Cloudflare tunnel; the preview proxies `/api` to the local backend (`vite.config.js`, `preview: { proxy }`). Over a tunnel the browser origin is `https://<tunnel>`, the backend (dev settings) sees `http` and the tunnel `Host`; the same CSRF Origin comparison and `DJANGO_ALLOWED_HOSTS` apply. **Not verified.**
9. The setup-link base URL `TF_SETUP_LINK_BASE_URL` points staff at `/setup-password` on the front end (`base.py:138`, default `http://127.0.0.1:5173/setup-password`); the participant site has no such page and staff use the Admin Portal, so this does not affect the public fork.
10. Email: OTP codes are emailed by a Celery worker; in development they print to the worker console (`dev.py`). A hosted demo needs a real SMTP provider (OD-02, open) or the demo owner reading codes from the console. No real email was sent for this analysis.

---

## 6. Review of the in-progress fork code against the backend (snapshot 18:26 IST)

Compared with CONVENTIONS and the code listed above. These are observations for the people editing the fork; I changed nothing.

| ID | Observation | Evidence | Backend fact |
|---|---|---|---|
| OK-1 | `api.js` follows the contract: CSRF from cookie fresh per call, `credentials: "include"`, `GET /auth/me` bootstrap, 429 `Retry-After`, a 401 `INVALID_CREDENTIALS` is not treated as a session end (`call()` only clears on `AUTHENTICATION_REQUIRED`) | `src/lib/api.js:13-63`, `auth.js:52-57` | CONVENTIONS 2, 3.1, 6.4 |
| OK-2 | Signup sends `consent: true`, maps year labels to `"1".."5","PG"`, sends `campusOther` only for "Other", multipart for external with `institution, city, id_document`, verifies OTP before login, logs out a held session first | `auth.js:92-109, 18-22`, `Signup.jsx:35-57` | CONVENTIONS 6.2, 4.1, OD-37 |
| OK-3 | Login ends pending/restricted sessions and routes by `state`/`security_state`; staff roles are told to use the Admin Portal | `auth.js:126-141` | CONVENTIONS 4, 4.1 |
| OK-4 | Normaliser hides fee, team, capacity and mode until `registration_opens_at` or `registration_closes_at` exists | `catalogue.js:131-143` | Addresses G-3 partly (see residual risk in 2.3) |
| OK-5 | The vite `/api` proxy keeps `changeOrigin: false` so Django sees the browser's Host and Origin | `vite.config.js` | consistent with the CSRF check |
| **G-8** | `applyFest` keeps the static campus list (including `"Other"`) when `/api/fest` returns an empty `campuses` list. Backend campuses are empty until an Admin creates them, and `campus` must match an active campus name; "Other" is always refused (SD-54). The signup would offer choices the server rejects | `fest.js` `applyFest`: `if (f.campuses?.length) ...`; `auth.js:93-94`; CONVENTIONS 6.2 notes | OD-14: owner list not supplied. The demo seed adds placeholder campuses "Demo Campus North/South" only |
| **G-9a** | `FEST.start = f.start + "T00:00:00+05:30"` invents a start time of midnight when the backend only has a date; a countdown would count to 00:00 of day 1 | `fest.js` `applyFest` | `GET /api/fest` `start` is `"YYYY-MM-DD"`; no start-time field exists |
| **G-9b** | `edition` printed as `’{FEST.edition.slice(2)}` (Nav, Footer, Loader, Register). With a backend edition like "2027 Edition" (what the demo seed sets) the brand reads "27 Edition" | `Nav.jsx:17`, `Footer.jsx:10` | `edition` is free text, max 40 characters |
| **G-9c** | Static fallbacks for `email` and `socials` still hold last year's Ambiora contact details whenever the backend value is null (backend: `email`, `socials` are null/empty until set) | `fest.js` static `FEST` | owner decision whether to show them |
| **G-9d** | `name` falls back to "Techfiesta"; the demo backend name is "NMIMS TechFiesta'27"; `theme` falls back to "Paradox" (last year's) while the backend theme is unset in the demo seed | `fest.js`; `seed_demo_content.py` (identity: name, edition, email only) | confirm with the owner |
| **G-4b** | At the snapshot, `EventDetail`, `Rooms`, `Register`, `Profile`, `mylist` still index `slots[0]`/`slots` on the static list whose `slots` is now `null` | `EventDetail.jsx:15,38,55,82`, `Rooms.jsx:69`, `Register.jsx:150`, `mylist.js` | will throw until updated |
| **G-3b** | `EventDetail.jsx:56` still prints "Team: Announced with registration" and a static "Bring your college ID. Team leaders register for the whole team." as facts for every event | `EventDetail.jsx:56,92` | generic statements, not backend data; confirm wording |
| G-1b | `vercel.json` has no `/api` rewrite yet | `vercel.json` | section 5 |
| Note | Home 3D world opens `/events/${EVENTS[i].slug}` from the **static** list (build-time); static and backend slugs must match | baseline `Home.jsx:57`; `events.js` `slugify` vs `scripts/seed_demo_content.py:173-177` | the two slug rules produce the same text for the 15 titles (compared by reading; not run) |

---

## 7. Open contract decisions (for the owner; not decided here)

| Decision | State | Source |
|---|---|---|
| Production origin, cookie domain, SameSite, CORS, and the proxy topology (`TF_TRUSTED_PROXY_COUNT`) | **Open** (OD-04, Phase 7) | `docs/OPEN_DECISIONS.md` line 30 |
| Authoritative NMIMS campus list; whether free-text "Other" is allowed | **Open** (OD-14, SD-13, SD-54 interim) | `OPEN_DECISIONS.md` lines 40, 111, 475 |
| Whether a pending or rejected signed-in account may verify OTP or resubmit without logging out first | **Open** (OD-37) | CONVENTIONS 4.1 |
| Profile rules P-2, P-3 (INTERIM); no notice to old address on email change (OD-42) | **Open** | CONVENTIONS 6.7, 12 |
| Email provider for hosted OTP delivery | **Open** (OD-02) | `base.py:219` comment |
| Payment gateway | **Open** (OD-01) | execution board section 5 |
| Whether Team B adds an explicit "fee/mode confirmed" gate before an event can open registration, or a public "details confirmed" signal (G-3) | **Not raised anywhere I read** | this document |
| Whether the public feed should expose event `options` (sub-games) | **Not raised anywhere I read** | `events/feed.py` |
| Whether event categories need a public list with display order | **Not raised anywhere I read** | `events/urls.py` |
| Whether the festival start time (not just the date) is configurable | **Not raised anywhere I read** (`festival_start_date` is a plain date, DP-8) | `festival/models.py:148` |
| Shape stability: CONVENTIONS is "v1 DRAFT, not yet shared with Team A"; items marked LIVE-PENDING (public feed, content, coins) may change | Open | CONVENTIONS header and section 12 |
| Registration/payment contracts | **Not designed in the API yet** (no shapes promised) | CONVENTIONS section 13 |
