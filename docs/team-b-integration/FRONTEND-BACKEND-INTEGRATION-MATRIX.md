# Frontend to backend integration matrix

Prepared 2026-12-10. Frontend read: this fork (`techfiesta-ui`, files cited as `src/...`). Backend read: Team B repository on disk (`techfiesta-backend`), cited by file; route list in `TEAM-B-BACKEND-API-INVENTORY.md`. Nothing here was run, and the backend is not deployed.

## 0. Which version of the fork this describes (read first)

The fork was **being changed by someone else while I read it**. Two states exist:

| State | What it is | Network use |
|---|---|---|
| **Baseline**: git `HEAD a839085` ("Register: match site colours"), Team A's last commit, dated 2026-12-05 | Static data in `src/data/*.js` (last year's 11 events), `localStorage` accounts in `src/lib/auth.js`. `FRONTEND_IMPLEMENTATION_PLAN.md` line 7: "the frontend currently makes zero network requests" | none |
| **In-progress working copy**, snapshot 2026-12-10 about 18:26 IST (17 changed or new paths, files still being rewritten while I read) | New `src/lib/api.js`, `src/lib/publicApi.js`, `src/lib/catalogue.js`; rewritten `src/lib/auth.js`, `src/data/events.js` (15 confirmed titles, all else null), `src/data/fest.js` (applies `GET /api/fest`); Login, Signup (NMIMS and external, OTP step), Profile, Schedule, Events pages partly moved; `vite.config.js` has an `/api` dev proxy | `/api/auth/*`, `/api/fest`, `/api/events`, `/api/events/<slug>`, `/api/schedule` |

Section 1 below maps every page against the **baseline** (the stable reference); section 1.9 records how far the in-progress copy already goes. Line numbers cited are baseline lines unless stated. Compatibility findings on the in-progress code are in `API-CONTRACT-GAP-ANALYSIS.md` section 6. Re-check before relying on any row: files such as `EventDetail.jsx`, `Home.jsx`, `Register.jsx`, `Rooms.jsx` and `lib/mylist.js` still read the static `EVENTS` array and index `slots[0]` at that snapshot.

**Status words**
- **Backend ready**: endpoint exists and the shape fits.
- **Backend ready, shape differs**: endpoint exists; the frontend must adapt (how is stated).
- **Backend missing (slice)**: no endpoint; the planned slice is named.
- **Frontend-only**: no backend needed.

"Committed" or "uncommitted" is stated where it matters. All routes below are committed unless marked.

---

## 1. Page and workflow map

Priority order requested: auth and session; fest configuration; event list and detail; schedule; content; profile. Rows are ordered that way, then the rest.

### 1.1 Auth and session (`src/lib/auth.js`, pages Login, Signup, Profile, Nav)

| Frontend call / page | Today | Backend endpoint | Fields needed from the response | Status |
|---|---|---|---|---|
| Session on load (`useAuth`, Nav) | `localStorage` key `tf-session` | `GET /api/auth/me` | `account.{unique_user_id, name, email, phone, sap, campus, program, year, state, security_state, role, participant_type}`; also sets the `csrftoken` cookie (anonymous gets 401, expected) | Backend ready, shape differs (see 2.2) |
| `signUp(v, password)` (Signup page) | creates a local user and signs in at once | `POST /api/auth/signup/nmims` then `POST /api/auth/otp/verify` then `POST /api/auth/login` | signup 201 `{account:{state:"PENDING_OTP", email}}`; verify 200 `{account:{state, unique_user_id}}` (no session); login 200 `{account}` | Backend ready, **flow differs**: needs an email-code step the UI does not have, and a `consent` flag (2.1, gap G-2) |
| `logIn(id, password)` (Login page) | hashes locally | `POST /api/auth/login` body `{id, password}` | `{account}`; errors `{ok:false, field:"password", error, code:"INVALID_CREDENTIALS"}` | **Backend ready** (field names match Team A) |
| `logOut()` | clears local session | `POST /api/auth/logout` | `{ok:true}` | Backend ready (needs CSRF header) |
| `updateProfile(v)` (Profile) | local | `PATCH /api/auth/profile` | `{account, pending[]}`; `email` and `sap` changes are held until a code is verified (`POST /api/auth/otp/verify` with `purpose`) and need `current` password | Backend ready, shape differs, **INTERIM** (OD-38) |
| `changePassword(current, next)` (Profile) | local | `POST /api/auth/password/change` body `{current, next}` | `{message}`; error `field:"current"` | **Backend ready** (names match). Every session ends, including the current one: the UI must send the user to Sign in afterwards |
| Forgotten password | **no UI** | `POST /api/auth/password/reset/{request,verify,complete}` | `reset_token`, then `new_password` + `new_password_confirm` | Backend ready; **frontend page missing** |
| Email verify screen, resend code | **no UI** | `POST /api/auth/otp/verify`, `/otp/resend` | `{account:{state}}` | Backend ready; **frontend page missing** |
| External (non-NMIMS) applicant path | **no UI** | `POST /api/auth/signup/external` (multipart) | `state: PENDING_OTP`, then `PENDING_APPROVAL` after verify | Backend ready; **frontend page missing**; field names `institution`, `city`, `id_document` not compared with Team A (CONVENTIONS section 13) |
| Account-state screens (pending approval, rejected, suspended) | none | state and `security_state` on `/me` and the 403 gate codes | `state`, `security_state` | Backend ready; frontend routing missing |

### 1.2 Fest configuration (`src/data/fest.js`)

Consumers: Home, Footer, Contact, About, EventDetail, Schedule, Register, Nav, Countdown, Ask, Sponsors.

| `FEST` field | Backend field in `GET /api/fest` -> `fest` | Differs how | Status |
|---|---|---|---|
| `name` | `name` | nullable until an Admin sets it | Backend ready |
| `edition` ("2026") | `edition` | free text. The UI does `FEST.edition.slice(2)` to print `’26` (Footer, Home, Register, Nav). An edition such as "2027 Edition" prints "27 Edition" | Backend ready, shape differs |
| `theme`, `tagline`, `host`, `city` | same names | nullable | Backend ready |
| `formerly` | `former_name` | rename | Backend ready |
| `email` | `email` | nullable | Backend ready |
| `socials[{label, href}]` | `socials[{label, url}]` | `href` becomes `url`; https only | Backend ready, shape differs |
| `campuses` (array of strings) | `campuses[{id, name}]` | **objects, not strings**; only active campuses; list is empty until an Admin adds campuses (OD-14 list not supplied) | Backend ready, shape differs |
| `start` (ISO datetime with time, e.g. `2027-03-05T10:00:00+05:30`) | `start` (`"YYYY-MM-DD"` or null) | **date only, no start time**. `Countdown` and the calendar export use a time (`src/components/Countdown.jsx`, `EventDetail.jsx:11`); there is no festival start-time field | Backend ready, shape differs; start time **missing** |
| `dates {1:"5 March",...}` / `dayLabel(d)` | `days[{day, label, date}]` | `label` nullable; `date` is ISO. The UI hardcodes three days (`Schedule.jsx:10`, `Register.jsx:146`); the API supports a configurable count (FR-API-16) | Backend ready, shape differs |
| `provisional` | `provisional` | same meaning | Backend ready |
| `end`, `day_count` | new | not used by the UI | Backend ready |

ETag and 304 are supported; the UI needs no special handling.

### 1.3 Event list and detail (Home, Events, EventDetail, Register, Rooms/World, Profile, My list)

Source today: `src/data/events.js` (11 events from last year; `slug, title, short, pdx, category, by, art, slots[], team, koan, desc, about, eligibility, games[]`). Backend: `GET /api/events`, `GET /api/events/<slug>` (committed, `apps/events/feed.py`).

| UI field | Backend field | Differs how | Status |
|---|---|---|---|
| `slug` | `slug` | the join key (FR-API-18/19) | Backend ready |
| `title` | `title` | none | Backend ready |
| `short` | none | **editorial: Team A keeps it by slug** (FR-API-18, FR-CFG-8) | Frontend-only |
| `pdx`, `koan`, `about`, `art`, `no` | none | **editorial, Team A keeps by slug**. `Art` calls `ART[k]()` (`src/components/Art.jsx`) and throws for an unknown key, so every API event needs an editorial entry or a fallback (gap G-5) | Frontend-only (but required) |
| `category` (one of "Competition", "Hackathon", "Gaming", "Workshop") | `category` (name string or null; Admin-managed list) | the fixed `CATEGORIES` array no longer applies; **no public categories endpoint**, derive the filter set from the event list | Backend ready, shape differs |
| `by` (club) | `organising_club` | empty string by default | Backend ready, shape differs |
| `desc` | `description` | **Markdown source** (render with raw HTML disabled, https and mailto links only); empty string by default | Backend ready, shape differs |
| `slots[{day, start, end, label}]` | `slots[{day, date, start, end, starts_at, ends_at, venue, note}]` | `end:null` = "onwards" (same as Team A, FR-API-14); `label` has no field, `note` is the nearest (free text, not verified to be intended for this); **`slots` is `[]` for an event with no schedule** and the UI indexes `slots[0]` (gap G-4) | Backend ready, shape differs |
| `team` `[min,max]` or null | `participation_mode` + `min_team_size` + `max_team_size` | SOLO has both null | Backend ready, shape differs |
| `eligibility` ("Third-year students only") | `eligibility{participant_types, years, campuses, programmes, prior_events}` | structured; year "3" not text. Register checks `f.year !== "3rd year"` (`Register.jsx:76`) | Backend ready, shape differs |
| `games[{name, note, cap}]` (Tech Arena tournaments) | none in the public feed | the admin event has `options` (`EventOption`, `option_required`), but `GET /api/events` does **not** expose them (`feed._public_event`) | **Backend missing**: public options; registration is slice 4.6a/4.6b |
| fee, capacity, places remaining | `fee_type`, `fee_amount` (paise), `capacity`, `places_remaining` | the UI shows no fee or capacity today; defaults are not facts (gap G-3) | Backend ready |
| registration status | `registration_state`, `registration_open`, `registration_opens_at`, `registration_closes_at` | the UI has no per-event state | Backend ready (advisory; the server decides at submission) |
| "Where" (EventDetail:57 uses `FEST.host`) | slot `venue` | per-slot, nullable; no event-level venue | Backend ready |
| prev/next event (`EVENTS[(i±1)]`) | none | derive from list order (ordered by exhibit then title, `feed._exhibit_order`) | Frontend-only |
| Home 3D world, `Rooms` (`EVENTS.length`, art, `pdx`) | event list | all editorial from `slug` | Frontend-only plus list |
| `EventDetail` calendar download (`.ics`) | `slots[].starts_at/ends_at` (ISO with +05:30) or festival start + `day` | works only when festival dates are set; the code reads `FEST.start` | Backend ready, shape differs |
| My list (`src/lib/mylist.js`, Events, Profile) | none | `tf-mylist` in `localStorage`; filters to slugs found in `EVENTS` and indexes `slots` | Frontend-only (adapt to the loaded list) |
| Clash detection (`mylist.clashes`) | none | the SRS records that no clash logic is built on either side (SRS line 1347) | Frontend-only |

### 1.4 Schedule (`src/pages/Schedule.jsx`)

| UI | Backend | Differs how | Status |
|---|---|---|---|
| Day tabs `[1,2,3]`, `dayLabel(d)` | `GET /api/schedule` -> `days[{day,label,date,slots[]}]` (same `days` as `/api/fest`) | tabs must be driven by `days` (FR-API-16). With festival dates unset, `days` is `[]` | Backend ready, shape differs |
| Rows built from `EVENTS[].slots` | `days[].slots[{start,end,starts_at,ends_at,venue,note,event:{id,slug,title,category}}]`, already sorted | slot-centric; an event with no slots is absent | Backend ready, shape differs |
| `provisional` banner | `provisional` | same | Backend ready |
| Slots need festival dates | A `ScheduleSlot` references a day row that exists only while festival start and end dates are set | No schedule can be entered before the dates | Backend ready, **prerequisite**: dates set |

### 1.5 Content: sponsors, speakers, FAQ

| UI | Backend | Differs how | Status |
|---|---|---|---|
| Sponsors page tiers and perks (`src/pages/Sponsors.jsx`) | none | marketing text for prospective partners ("Title partner", perks); a different concept from the backend's actual sponsor tiers | Frontend-only |
| Sponsors "This edition's partners" logo wall (8 empty slots) | `GET /api/sponsors` -> `tiers[{name,description,sponsors[{name,website_url,logo{url,width,height}}]}]` | `logo.url` is a path under `/api/content/images/<name>`: works only if `/api` is same-origin or proxied | Backend ready |
| Speakers / judges | `GET /api/speakers?kind=&event=` | **no speakers page exists in the fork** | Backend ready; frontend page missing |
| FAQ (`src/data/faq.js`: `{q, a, k}`) on Contact and the "Ask" assistant (`Ask.jsx`, `answer()`) | `GET /api/faq` -> `{question, answer, keywords[], category}` | `q`->`question`, `a`->`answer` (**Markdown**), `k` string -> `keywords` array (join with spaces for the matcher). Static answers use `${FEST.host}` template text; stored answers must be literal | Backend ready, shape differs |
| Contact form / sponsor "Talk to us" (`mailto:`) | none | optional endpoint, SRS section 15.7 item 13 | Frontend-only (no backend needed) |
| About (`FEST`, club list from events) | `/api/fest`, `/api/events` | club list from `organising_club` | Backend ready, shape differs |

### 1.6 Profile, avatar, passes

| UI | Backend | Status |
|---|---|---|
| Profile details (name, email, phone, SAP, campus, programme, year) | `/api/auth/me` and `PATCH /api/auth/profile` | Backend ready, shape differs (2.2); email and SAP changes need an emailed code |
| Avatar (`AvatarEditor`, `lib/avatar.js`, `lib/outfit.js`, `user.avatar` in `localStorage`) | none; no avatar field in any backend model or the SRS | **Frontend-only** (stays on the device; it will not follow the account across devices or after a cleared browser) |
| Registration passes (`getPasses`, `addPass`, `TF26-XXXX` ids generated in the browser, `Register.jsx:93-95`) | none | **Backend missing**: registration and passes are slice 4.6a/4.6b (not started, 4.6a at planning) |
| "My registrations" on Profile | none | **Backend missing** (4.6) |
| Coins balance/history | `GET /api/coins/balance`, `/coins/history` (committed) | Backend ready; **no coin UI in the fork** |

### 1.7 Registration (`src/pages/Register.jsx`)

| UI step | Backend | Status |
|---|---|---|
| Pick events, Tech Arena games, team members, review, submit | none | **Backend missing (slices 4.6a to 4.6f)**: capacity, duplicate check, eligibility, team rules, roster. The fork keeps its local-only behaviour (drafts in `localStorage`, pass generated in the browser). It must not be presented as a real registration |
| Fees and payment | none | **Backend missing (slice 4.5 payments; 4.6b checkout)**; OD-01 gateway undecided |
| Confirmation email/SMS | email templates exist for auth only | **Backend missing** |

### 1.9 Coverage already present in the in-progress working copy (snapshot 18:26 IST, not committed)

| Area | In the working copy | Backend match |
|---|---|---|
| Client (`api.js`) | same-origin `/api`, `credentials: "include"`, `X-CSRFToken` read fresh per unsafe call, `GET /auth/me` bootstrap, one retry on a CSRF 403, 429 `Retry-After` text, never throws | matches CONVENTIONS section 2 |
| Signup (NMIMS and external) + OTP step + auto sign-in after verify | `signUp`, `signUpExternal` (multipart `id_document`), `verifyOtp`, `resendOtp`, `consent`, year mapping `"3rd year"` to `"3"` | matches section 6.2 field names; campus caveat in gap analysis G-8 |
| Login, logout, held states (`PENDING_OTP`, `PENDING_APPROVAL`, `REJECTED`, `MUST_CHANGE_PASSWORD`, `FORCE_PASSWORD_RESET`, staff) | `logIn` ends pending/restricted sessions at once; staff roles told to use the Admin Portal | matches CONVENTIONS section 4 and 4.1 |
| Forgotten password | `requestReset`, `verifyReset`, `completeReset` with `new_password`, `new_password_confirm` | matches section 6.5 |
| Profile | direct fields only (`name, phone, program, year, campus`); email/SAP change not built; password change then forced sign-in | matches 6.7 and 6.4; email/SAP held-change flow (6.8) not built |
| `/api/fest` | `applyFest` overwrites `FEST` field by field | see gap analysis G-8, G-9 |
| `/api/events`, `/api/events/<slug>` | `catalogue.js` normaliser hides fee, team, capacity and mode until a registration window exists | see G-3 |
| `/api/schedule` | `Schedule.jsx` calls it | not reviewed in depth |
| Pages still on static data at 18:26 | `EventDetail`, `Home`/`Rooms`/3D world, `Register`, `Profile` (my events), `mylist.js` | pending (a null `slots` would throw on `slots[0]`) |
| Not covered | speakers page, sponsors logo wall, FAQ from API, categories filter from API (derived from events), email/SAP change verification, registration/passes (no backend) | |

### 1.8 Frontend-only (no backend needed)

Loader, Curtain, 3D world (`world/*`), Art/LiveArt, Spiral, Countdown rendering, TabBar, Nav, Footer layout, NotFound, ErrorBoundary, Lenis scroll, page titles (`lib/app.jsx`), `PAGE_NAMES`, `scripts/share.sh` (Cloudflare tunnel helper, shell, Mac-specific).

---

## 2. Team A field-name contract the backend already honours

Source: `docs/api/CONVENTIONS.md` sections 1, 3, 6 and `docs/OPEN_DECISIONS.md` TB-38 (Approved 2026-12-06), FR-API-11. TB-38 reads: auth responses return the union `{ok, error, field, code, message, errors}`; payload field names follow Team A (`sap`, `phone`, `program`, `id` for the login identifier); the data model keeps `mobile` and `programme`.

### 2.1 Request names

| Team A | Backend request field | Note |
|---|---|---|
| `name, email, phone, sap, campus, campusOther, program, year` | identical | `campusOther` is accepted but **not stored**; `campus` must match an active campus name (case-insensitive) so `"Other"` is refused (SD-54, interim, OD-14) |
| `logIn(id, password)` | `id`, `password` | `id` accepts email, SAP ID or Unique User ID |
| `changePassword(current, next)` | `current`, `next` | |
| password at signup | `password` | 8 characters minimum. The UI's confirm field is client-side only |
| (not collected) | `consent: true` | **required** at NMIMS signup (JSON `true`); the Signup form has no consent control |
| `phone` | normalised | 10 digits starting 6-9; a leading 91 or 0 is dropped (the UI already keeps the last 10) |
| `year` "1st year" ... "Postgraduate" (`AuthFields.jsx:4`) | `"1"`..`"5"`, `"PG"` | **mapping required** |
| reset and setup flows | `new_password`, `new_password_confirm` | not Team A names; no Team A page exists |

### 2.2 Response and error shape

`/api/auth/*` errors: `{"ok": false, "error": "<message for the field>", "field": "<first field or null>", "code": "...", "message": "...", "errors": {...}}`. This is the union `{ok:false, field, error}` that `auth.js` returns, plus `code`, `message`, `errors`.

| `auth.js` case | Backend field value | Matches Team A? |
|---|---|---|
| duplicate email at signup | `field:"email"`, `errors.email` | yes (`auth.js:48`) |
| duplicate SAP | `field:"sap"` | yes (`auth.js:49`) |
| wrong login | 401 `INVALID_CREDENTIALS`, `field:"password"` | yes (`auth.js:65`) |
| wrong current password | 401 `INVALID_CREDENTIALS`, `field:"current"` | yes (`auth.js:88`) |
| "Not signed in." | 401 `AUTHENTICATION_REQUIRED`, `field:null` | partly: `field` is null, so code like `setServer({[r.field]: r.error})` (`Signup.jsx:25`) must guard a null `field` |
| success | `{ok:true, ...}` | yes; `auth.js` returns `{ok:true}` only, so the extra `account` is additive |

Differences in the **user object** the UI reads from `useAuth()` / `getUser()` (`Register.jsx`, `Profile.jsx`, `Nav.jsx`, `Avatar`):

| Team A user | Backend `account` | Differs |
|---|---|---|
| `id` ("u...") | `unique_user_id` | rename; null until activation (external: after approval) |
| `campusOther` | none | not returned |
| `avatar`, `createdAt` | none | not returned (avatar client-only) |
| `year` "3rd year" | `year` "3" | map back for display and for the Aspire Quest check |
| `sap` | `sap` (null for external) | external accounts have none |

Also not Team A names: `participant_type`, `state`, `security_state`, `role`, `permissions`.

---

## 3. Calling convention for the fork (one place, `src/lib/auth.js` plus a small `api.js`)

Required behaviour, from CONVENTIONS section 2:
1. Call `GET /api/auth/me` on load to obtain `csrftoken`; treat 401 as "anonymous".
2. Every request `credentials: "include"`; every POST/PATCH/PUT/DELETE sends `X-CSRFToken` read **fresh** from the cookie (login rotates it).
3. Branch on `code`, not `message`; handle 429 with `Retry-After`.
4. Use a relative base `/api` (same-origin). There is no CORS. At the baseline the Vite dev server has no proxy; the working copy adds an `/api` proxy to `vite.config.js` (dev and `vite preview`). `vercel.json` still only has the SPA rewrite (`/(.*)` to `/index.html`) at the 18:26 snapshot, so production needs an `/api` forward (see `API-CONTRACT-GAP-ANALYSIS.md` section 5).
