# Frontend and backend test report (Team B fork of Team A's site)

**Date:** 10 December 2026, about 18:20 to 18:40 IST.

**Every result below was observed, not assumed:**
- in a real Chrome browser (Chrome DevTools automation);
- with `curl` through the fork's dev proxy;
- or by running a build.

The fork has **no automated test suite** (Team A's repository has none). That is a gap, not something these checks replace.

## 1. Environment

| Part | Where | Notes |
|---|---|---|
| Backend | `techfiesta-backend`, `bash scripts/test-isolated.sh serve` (run `20261210T182312-e3391b`) | A disposable PostgreSQL 17 and Redis 7 on loopback, with the real Django backend on `127.0.0.1:8000`. The data was loaded through the real API by `scripts/seed_demo_content.py`: the 15 confirmed events and fictional sample content |
| Public site (this fork) | `npx vite --host localhost --port 5174` | The `/api` proxy targets `127.0.0.1:8000`. Branch `team-b-integration`, uncommitted at test time |
| Admin Portal | `techfiesta-backend/admin-portal`, `npm run dev` on `127.0.0.1:5173` | Shares the same backend |

## 2. Builds

| Check | Result |
|---|---|
| `npm ci` from the lockfile | Passed. No dependency was added |
| `npm run build` (default, backend mode) | Passed (`built in 2.41s`) |
| `VITE_CATALOGUE_SOURCE=static npm run build` | Passed (`built in 2.33s`) |
| Last year's strings outside `src/data/archive/` | None presented as current. The remaining hits are comments, the "formerly Ambiora" history line, Team A's social links (flagged for the owner) and the premise text, which is hidden while no theme is set |
| The archive file imported anywhere | No |

## 3. Live checks against the real backend

| # | Check | How | Observed |
|---|---|---|---|
| 1 | The event catalogue comes from the backend | Browser `/events` | 15 events in two categories: "Technical and Main Events" (8) and "E-Sports Events" (7). Exact names with en dashes. Each card says "Details to be announced" |
| 2 | Titles are exact at the API | `GET /api/events?page_size=50` | `count: 15`. The en dash (U+2013) is present in the 8 titles that contain one |
| 3 | An event page with no schedule | Browser `/events/hackathon-24-hrs` | Renders without error. When, Team, Where and "Open to" (since the second fix round) say "Details to be announced" |
| 4 | Schedule | Browser `/schedule` | "The schedule will be announced" |
| 5 | Registration is not simulated | Browser `/register?event=valorant` | "Registration is not open yet … Nothing can be submitted on this page yet." No pass is created |
| 6 | Sign in (participant) | Browser `/login`, as `demo-participant@example.test` | Sign-in worked. The profile shows the name, SAP ID and Unique User ID from `GET /api/auth/me` |
| 7 | **Safe write: NMIMS sign-up and email code** | Browser `/signup` with fictional data (`sample.student1@example.test`, campus "Demo Campus North" from `/api/fest`); the code came from the disposable stack's email worker log | The account was created, verified and signed in. `/api/auth/me` returned `ACTIVE`, `PARTICIPANT`, `TF26-D0F81682` |
| 8 | Both frontends share one backend | Admin Portal, `GET /api/admin/accounts?role=PARTICIPANT` | `count: 2`, including "Sample Student One", `ACTIVE`, `TF26-D0F81682` |
| 9 | **Adding an event needs no code change** | As the Admin: create "Test event (temporary)", publish it, reload the public `/events`, then archive it | The site showed 16 events with the new one. After archiving, the public count was back to 15 |
| 10 | CSRF stays on | `POST /api/auth/login` with no CSRF token | **403** |
| 11 | Unauthenticated admin access is refused | Anonymous `GET /api/admin/config` | **401** `AUTHENTICATION_REQUIRED` |
| 12 | Participant cannot use admin endpoints | Participant `GET /api/admin/config` | **403** `FORBIDDEN` |
| 13 | Participant cannot post coin corrections | Participant `POST /api/admin/coins/adjust`, with CSRF | **403** `FORBIDDEN` |
| 14 | Participant reads own data | Participant `GET /api/coins/balance` | **200**, own balance only |
| 15 | Error state with the backend unreachable | A second dev server with `TF_BACKEND_URL=http://127.0.0.1:1` on `localhost:5175`, then `/events` | "Events could not be loaded. Please try again." with a **Try again** button. No static or fake events are shown |

## 4. Not tested, or not testable yet

- **Vercel deployment.** Nothing was deployed (it needs owner authorisation and a public backend URL, OD-04). The rewrite, `Host`, cookie and `X-Forwarded-For` behaviour are untested; see the Vercel guide.
- **External signup** with an ID document, the password reset flow, the profile edit and password change pages, and the `PENDING_APPROVAL` and `REJECTED` login messages: implemented and built, but **not yet clicked through in a browser**.
- **Mobile layouts** at 360 px and 1024 px, and screen readers: not checked tonight.
- **Event registration, passes and payments:** not implemented in the backend (planned slices 4.5 and 4.6a to 4.6f). The site says so instead of simulating it.

## 5. Independent reviews (10 December 2026, about 18:40 IST)

Both reviews were read-only. Their findings were then fixed by the event and UI agent and the coordinator. §6 records the re-check after the fixes.

**Agent D, security and authentication: SAFE AFTER FIXES. No High finding.**
- **Confirmed correct:**
  - The CSRF token is read fresh from the cookie and bootstrapped by `/auth/me`.
  - The one-retry-on-CSRF-403 is safe: the backend checks CSRF before any action, so there is no double signup.
  - No password, OTP, reset token or session id is stored or logged.
  - No backend data reaches `innerHTML`.
  - Account states follow CONVENTIONS §4.
  - Uploads go to the backend as multipart.
- **Fixed:**
  - **M1:** sign-out no longer reports success when the server kept the session.
  - **L1:** the `next=` check uses a same-origin URL parse.
  - **L2:** passwords are cleared from memory after use.
  - **L3:** backend links are rendered only when they are https.
  - **L7:** sign-in is hidden in static preview mode.
  - **L8:** the dev server binds to localhost only.
  - **L9:** the stray `VITE_API_BASE` override is removed.
  - **L6:** safe security headers in `vercel.json`.
- **Deployment guide items:**
  - **M2:** proxy trust is now marked a **blocker**.
  - **L4:** exact CSRF origins only, no `ALLOWED_HOSTS=*`, no `USE_X_FORWARDED_HOST`.
  - **L5:** `/api/admin/*` is excluded from the public rewrite.
  - Auth responses must not be cached.

**Agent H, adversarial: confirmed correct:**
- the 15 names are exact in the frontend data and in the backend seed (U+2013 dashes);
- the archive is imported nowhere;
- the response shapes match the backend for events, fest, FAQ, sponsors and auth;
- errors show a retry, not fake data;
- Register builds no pass.

**Agent H findings and fixes:**
- **B1, sample content shown as this year's facts on the public site:**
  - a development-only notice now says sponsors, FAQ and contact details are sample data;
  - the seeded FAQ answers were rewritten to claim no policy.
- **B2:** this section was claimed before the reviews existed. It is now written from the actual reviews.
- **S1, last year's invented copy:** "three days", the sponsor perks, "every NMIMS campus", "this weekend" and the core-team line are removed or marked "to be announced". "The inter-NMIMS technical festival" is kept and listed for owner confirmation.
- **S2:** the local "passes" mock was removed from Profile.
- **S3:** the Home event count is live.
- **S5:** the architecture audit was refreshed.
- **N10:** the "how to add an event" steps were corrected.
- **Verdicts before the fixes:** (a) catalogue replaced, (b) connected to the backend, (c) documented honestly: all three "partly supported".

**Remaining, by design or for the owner:**
- The 3D home walk follows the static confirmed list.
- Team A's social links (Ambiora-era accounts).
- The consent sentence on sign-up.
- The "TF26-" Unique User ID prefix in the '27 edition.
- `public/moments/sheet.jpg`, which may depict last year's events.
- `/events` is sorted by title.
- Hosting and proxy trust (OD-04).

## 6. Re-check after the review fixes (10 December 2026, about 19:05 to 19:15 IST)

Fresh demo stack `20261210T190448-92afbd`. Real browser unless stated.

| Check | Observed |
|---|---|
| Builds | `npm run build` and `VITE_CATALOGUE_SOURCE=static npm run build` both pass |
| Sign in as the demo participant | Lands on Profile. **No "Passes" or "Events registered"**; it shows "Registration is not open yet." |
| Sign out (M1) | Returns to `/login`. A fresh `GET /api/auth/me` then answers **401**, so the server session really ended |
| Development-only notice (B1) | The footer shows "Demonstration environment: sponsors, FAQ and contact details shown here are sample data." It only appears in `npm run dev` builds |
| Seeded FAQ (B1) | `GET /api/faq` answers claim no policy: eligibility, registration, coins and schedule all say "will be announced" |
| Home (S3) | "15 confirmed events so far, including a 24-hour hackathon"; the live count matches `/events` |
| Sponsors (S1) | The sponsorship perks are replaced by "Partnership details are shared on request." The sample sponsors are covered by the notice |
| Error state | See §3 row 15 |
