# Frontend architecture audit (Team A site, owner's fork)

Scope: preparation and demo-readiness against the real Team B backend. Not the formal Phase 5 integration.
Audited at fork HEAD `a839085` plus the work done since (public catalogue, FAQ, sponsors, fest, registration state, auth hardening). Refreshed to the current code.

## 1. Stack
- React 18.3, react-dom, react-router-dom 6.28 (BrowserRouter, `Routes`), Vite 5.4 with `@vitejs/plugin-react`, plain JSX (no TypeScript), plain CSS files (`src/styles/*.css`, no CSS-in-JS, no Tailwind).
- Runtime extras: `gsap` (+ ScrollTrigger), `lenis` (smooth scroll), `three` (the home page's 3D world, lazy-loaded), `@dicebear/*` (avatar rendering).
- No test runner, no linter config, no TypeScript, no state library, no data-fetching library. This work added **no** dependency.
- Scripts: `dev`, `build`, `preview`. `npm run build` passes (136 modules).

## 2. Structure
`src/main.jsx` (BrowserRouter) -> `src/App.jsx` (shell: Loader, PageBg, Nav, Curtain, Ask, TabBar, routes, Footer). `src/pages/*` one file per route, `src/components/*` shared UI, `src/lib/*` helpers and stores, `src/data/*` static content, `src/world/*` three.js, `public/` static assets (avatars, fonts, moments).

## 3. Routing
Client-side only: `/`, `/events`, `/events/:slug`, `/schedule`, `/register`, `/about`, `/contact`, `/sponsors`, `/login`, `/signup`, `/profile` (lazy), `*` 404. `/profile` redirects to `/login?next=...` when signed out; `/register` is a public "Registration is not open yet" page. `safeNext` resolves `?next=` with `new URL(n, location.origin)` and follows only same-origin targets (path, query, hash). `vercel.json` has the SPA rewrite `/(.*) -> /index.html` (owned by the owner; it must keep `/api` out of that rewrite and forward it to the backend).

## 4. State management
No library. Module-level stores read with `useSyncExternalStore`: `lib/auth.js` (account), `lib/mylist.js` (saved events, localStorage), `data/fest.js` (festival info from `GET /api/fest`, `useFest()`). Navigation context in `lib/app.jsx` (`go`, `back`, curtain, scroll restore). Component-local `useState` everywhere else.

## 5. API client and authentication
- **As cloned:** no API client, no `fetch` anywhere, no env vars. Authentication was a pure browser stand-in: accounts, salted SHA-256 password hashes and the session id lived in `localStorage` (`tf-users`, `tf-session`), duplicate checks ran against that local list. Nothing reached a server. A comment in the file said swapping in real calls would touch `auth.js` only, which held true.
- **Now:** `src/lib/api.js` is the one client (section 8). `src/lib/auth.js` keeps its old exports (`useAuth`, `logIn`, `logOut`, `signUp`, `updateProfile`, `changePassword`, `updateAvatar`, `campusOf`, `safeNext`) and now calls the backend. The local registration passes (`getPasses`, `addPass`, `tf-passes`) were removed. `lib/publicApi.js` (GET-only public reads) and `lib/catalogue.js` serve the public content.

## 6. Environment variables
None required. The API base is the fixed same-origin path `/api` (no override). Dev proxy target: `TF_BACKEND_URL` (read by `vite.config.js` at dev time only, never shipped to the browser, default `http://127.0.0.1:8000`). `VITE_CATALOGUE_SOURCE=static` (public, non-secret) makes a backend-less preview: static event names, no API calls, and the sign-in and sign-up UI is replaced by "Sign-in is not available in this preview". The dev server binds to `localhost` only. Nothing secret exists or is expected in `VITE_*`.

## 7. Forms and validation
All hand-written, controlled inputs, client validation then (now) server validation. Sign up (`ProfileFields` + password + consent), sign in, profile details, change password, contact form (opens a `mailto:` link, no server), "Ask" widget (local FAQ matcher). The client checks mirror the backend rules (phone 6-9 + 10 digits, SAP 8-12 digits, password >= 8); the server remains the authority and its field errors are shown on the matching input.

## 8. Mock and static data (every place a backend is faked)
| File / place | What it fakes | Status |
|---|---|---|
| `src/data/events.js` | the confirmed TechFiesta'27 event names only, used when `VITE_CATALOGUE_SOURCE=static` and by the 3D home walk | static fallback; the live catalogue is `GET /api/events` via `lib/catalogue.js` |
| `src/data/archive/ambiora-2026-events.js` | archived copy of last year's catalogue | history, imported nowhere |
| `src/data/fest.js` | festival defaults (theme, host, city, email null; campuses empty) | overwritten from `GET /api/fest`; campuses only from the backend; Ambiora social links kept as defaults |
| `src/data/faq.js` | FAQ for Contact and `Ask` | `GET /api/faq`; short neutral static list only in static mode |
| `src/data/moments.js`, `art.js` | photo strip, generated art | static content (`public/moments/sheet.jpg` may show last year's events) |
| `src/pages/Sponsors.jsx` | partner logo wall | `GET /api/sponsors`; the tier names are static text |
| `src/pages/Schedule.jsx` | schedule | `GET /api/schedule` |
| `src/lib/mylist.js` | saved events (starred) | local by design (no account needed) |
| `src/pages/Register.jsx` | none: shows "Registration is not open yet", no form, no pass | registration endpoints are a later backend phase |
| `src/lib/auth.js` avatar | avatar choice in localStorage `tf-avatars` | local; the backend has no avatar field |
| `src/pages/Contact.jsx` | form only builds a `mailto:` link | no backend contact endpoint in the contract |
| `src/components/Countdown.jsx` | counts to `FEST.start` | from `/api/fest` dates (null until set) |
| ~~`tf-users`, `tf-session` localStorage accounts~~ | **removed** (real auth) | done |

## 9. Pages and components
Pages: Home (3D world), Events, EventDetail, Schedule, Register, About, Contact, Sponsors, Login, Signup, Profile, NotFound. Components: Nav, TabBar, Footer, Loader, Curtain, Ask, Avatar/AvatarEditor, Countdown, ErrorBoundary, AuthFields, PageBg, TunnelCanvas, Rooms, Spiral, Art/LiveArt, TabBar, misc helpers.

## 10. Build and deploy
`vite build` -> `dist/`. Vercel project with `vercel.json` SPA rewrite only. No backend routing exists in the deploy config yet: for the site to work in production `/api/*` must be proxied to the backend before the SPA fallback (owner's file). Dev and `vite preview` proxy `/api` to `TF_BACKEND_URL` (added in `vite.config.js`).

## 11. Tests
None: no test runner, no test files, no CI config. By instruction none was added.

## 12. Feature classification
1 = implemented and functional, 2 = implemented with mock/static data, 3 = UI exists, backend integration missing, 4 = partial, 5 = not implemented.

| Feature | Class | Notes |
|---|---|---|
| Sign in (email / SAP / Unique User ID + password) | 1 | `POST /auth/login`; all account states routed |
| Sign out | 1 | `POST /auth/logout` |
| Current user on load | 1 | `GET /auth/me` |
| NMIMS sign up + email OTP + resend | 1 | needs the seeded campus list |
| External sign up with ID document | 1 | new toggle on the sign-up page; multipart |
| Forgot / reset password | 1 | new, three-step, in the Login page |
| Forced password change (temporary password) | 1 | restricted session -> change form |
| Profile view | 1 | from `/auth/me` |
| Profile edit (name, phone, programme, year, campus) | 1 | `PATCH /auth/profile`; direct fields only |
| Profile email / SAP change (OTP-held) | 5 | skipped on purpose; fields shown locked |
| Change password | 1 | `POST /auth/password/change`; signs the user out everywhere |
| Avatar | 2 | local per account |
| Saved events ("my list") | 2 | local by design |
| Event registration | 5 | not implemented in the backend; the site shows "Registration is not open yet" (wizard and local passes removed) |
| Events list / detail / schedule | 1 | `/api/events`, `/api/events/:slug`, `/api/schedule`; unconfirmed fields show "Details to be announced" |
| Sponsors (logo wall), FAQ | 1 | `/api/sponsors`, `/api/faq` |
| Fest info (name, dates, socials, email) | 1 | `/api/fest`, with static defaults when a value is unset |
| Countdown | 1 | `FEST.start` from `/api/fest` |
| Contact | 2 | mailto only |
| Ask widget | 2 | local FAQ |
| Home 3D world, nav, shell | 1 | no backend dependency |
| Payments, coins, SideQuest, vendors, leaderboards | 5 | not in this site |
| Automated tests | 5 | none |

## 13. Auth wiring (this work)
| Flow | Endpoint | Notes |
|---|---|---|
| bootstrap / current user | `GET /api/auth/me` | sets `csrftoken`; 401 = signed out; also re-run after sign in |
| sign in | `POST /api/auth/login` `{id, password}` | `INVALID_CREDENTIALS` shown under the form; 429 shows the wait from `Retry-After` |
| sign out | `POST /api/auth/logout` | local state cleared only on 200 or 401; otherwise the signed-in state is kept and "Couldn’t sign out. Please try again." is shown |
| NMIMS sign up | `POST /api/auth/signup/nmims` JSON `name,email,sap,phone,campus,campusOther?,program,year,password,consent` | field errors mapped to inputs; year sent as `"1".."5"`/`"PG"` |
| external sign up | `POST /api/auth/signup/external` multipart `name,email,phone,institution,city,year,program?,password,consent,id_document` | file checked client-side for the 5 MB default |
| verify email | `POST /api/auth/otp/verify` `{email, otp}` | anonymous; NMIMS then auto signs in with the password held in memory; external shows "waiting for approval" |
| resend code | `POST /api/auth/otp/resend` `{email}` | 30 s local cool-down; 429 shown |
| change password | `POST /api/auth/password/change` `{current, next}` | all sessions end; user lands on sign in with a message |
| forgot password | `POST /api/auth/password/reset/request`, `/verify`, `/complete` | reset token kept in memory only |
| profile edit | `PATCH /api/auth/profile` | only changed direct fields are sent |
| campus list | `GET /api/fest` (`campuses[].name`) | fetched once; the only source, never a built-in list |

Account states (CONVENTIONS section 4): `PENDING_OTP` at sign in -> session ended, OTP step shown (the pending-state allowlist omits `otp/verify`, OD-37, so the client logs out first); `PENDING_APPROVAL`, `REJECTED` -> session ended, explanatory screen; `MUST_CHANGE_PASSWORD` -> change form on the restricted session; `FORCE_PASSWORD_RESET` -> session ended, reset flow offered; `PENDING_PASSWORD_SETUP` / `TEMPORARY_PASSWORD_EXPIRED` / suspended -> the server's message is shown; staff roles -> told to use the Admin Portal and signed out. A 401 `AUTHENTICATION_REQUIRED` on any call while signed in clears the session with "Your session ended".

Security: no password, token or session value is written to storage. localStorage holds only avatar choices (`tf-avatars`), saved events (`tf-mylist`), none of which are credentials. The old `tf-users`, `tf-session` and `tf-passes` keys are no longer read; stale ones in a browser are harmless. Password state held for the automatic sign-in after the email code is cleared as soon as that sign-in has run or is not needed. Backend-provided links (socials, sponsor websites) are rendered as links only when they start with `https://`.

## 14. Notes and open questions for the owner
1. **Consent wording** on the sign-up page is a placeholder sentence ("I agree to the privacy notice."); the SRS/owner should supply the real text and a privacy link. The backend requires `consent: true`.
2. **Campus "Other"** is gone: the backend refuses any campus not on its Admin list (OD-14), so students from other colleges use the "Other college" (external, ID-document) path.
3. The user object: `id` is the Unique User ID, `year` is the display label ("2nd year"), `campusOf(user)` returns the institution for external users. `useAuth()` is `null` while the first `/me` check runs; Login and Profile wait on `useSession().status`. `/register` no longer needs a session.
4. **Profile "Member since"** was dropped (the API has no created date); "Unique ID" is shown instead.
5. **Email and SAP changes** need the held-change OTP flow (6.7/6.8); not built. `/me` does not return pending changes, so a reload cannot show them (CONVENTIONS 13).
6. **Production**: `/api` must be same-origin (OD-04 cookie domain, SameSite, CORS are OPEN in the contract). With Vercel, route `/api/*` to the backend before the SPA rewrite; a rewrite to an external host keeps cookies first-party for the browser.
7. **Dev proxy**: `changeOrigin: false` keeps `Host`/`Origin` consistent for Django's CSRF check; the backend must allow `localhost` / `127.0.0.1` in its host settings (it did in the live smoke test: `/auth/me`, a CSRF-protected `POST /auth/login` and `GET /fest` all worked through port 5199).
8. Backend OD-37: a signed-in `PENDING_OTP` account cannot verify; the client works around it by logging out before the OTP step, as the contract advises.
9. A development-only note ("Demonstration environment: sponsors, FAQ and contact details shown here are sample data.") appears in the footer when `import.meta.env.DEV` is true; it is never in a production build.
