# Team B backend API inventory (for the Techfiesta fork)

Prepared 2026-12-10 from the Team B repository (`techfiesta-backend`, branch `phase-4/business-modules`) as read from disk. This is demo-preparation material, not the formal Phase 5 integration.

**How to read the status words**
- **Committed** = in a local commit (HEAD `7869c57`). Nothing is pushed to any remote.
- **Uncommitted** = present in the working tree only (slice 4.4b, the staff coin routes, and the demo seed). It may still change.
- Contract status words come from `docs/api/CONVENTIONS.md` (LIVE, LIVE-PENDING, INTERIM, OPEN, PLANNED). That document is itself marked "v1 DRAFT, not yet shared with Team A". Nothing here is a promise of final shapes.
- "Not verified" marks anything I could not confirm from a file. The backend was **not run** for this document; everything is read from source.

**The backend is not deployed anywhere.** The only runnable form is the owner's local disposable stack (`scripts/test-isolated.sh serve`, `http://127.0.0.1:8000`). Production origin, cookies and CORS are open (OD-04, Phase 7). See `API-CONTRACT-GAP-ANALYSIS.md` section 5.

---

## 1. Stack and Django apps

Django 5.2 + Django REST Framework, PostgreSQL, Redis (rate-limit store, Celery broker), Celery worker (emails, sweeps). Source: `backend/config/settings/base.py`, `backend/pyproject.toml`.

| App (`backend/apps/`) | Purpose | Key models |
|---|---|---|
| `core` | Health, error envelope, pagination, public-content caching/ETag, middleware | none |
| `accounts` | Signup (NMIMS, external), OTP, login/logout, passwords, profile, staff accounts, external approval | `Account`, `EmailOtp`, `CredentialSetupToken`, `PasswordResetToken`, `PendingProfileChange`, server-side session store |
| `access` | Roles to capabilities; named permission grants (Proctor, SideQuest) | `PermissionGrant` |
| `audit` | Append-only audit log, audit reading and CSV export | `AuditLog` |
| `festival` | Festival identity and dates, platform settings, campuses, event categories | `PlatformSettings` (single row, id 1), `FestivalDay`, `Campus`, `EventCategory` |
| `events` | Exhibits, events, schedule slots, lifecycle, staff assignment, public feed | `ParentExhibit`, `RegisterableEvent`, `ScheduleSlot`, `EventOption`, `EventEligibleCampus`, `EventPrerequisite`, `EventSlugAlias`, `EventStaffAssignment`, `EventConfigVersion`, `EventGate` |
| `content` | Sponsors, speakers, FAQ, images | `SponsorTier`, `Sponsor`, `Speaker`, `FaqEntry`, `ContentImage` |
| `ledger` | Coin ledger: balance, history, holds; staff adjustments/reversals (uncommitted) | `LedgerEntry`, `Hold`, `Balance` (+ correction request models, uncommitted) |
| `notifications` | Admin-editable email templates, email log | `EmailTemplateVersion`, `EmailLog` |

Source for the app list: `INSTALLED_APPS` in `backend/config/settings/base.py:21-34`. Model names from each `models.py`.

### Key relationships (events and festival)
- `RegisterableEvent.category` -> `festival.EventCategory` (nullable FK; required to publish). `RegisterableEvent.parent_exhibit` -> `ParentExhibit` (nullable). `backend/apps/events/models.py:101-152`.
- `ScheduleSlot.event` -> event; `ScheduleSlot.day` -> `festival.FestivalDay` (a festival day number). `FestivalDay` rows exist only while **both** festival start and end dates are set (`backend/apps/festival/days.py`, `events/models.py:276-293`). Slots carry `starts_at`, `ends_at` (null = "onwards"), `venue` (nullable), `note` (nullable).
- **There is no venue on the event itself.** Venue exists only per schedule slot (`ScheduleSlot.venue`).
- Eligibility is columns on the event (`allow_nmims`, `allow_external`, `eligible_years`, `eligible_programmes`) plus join rows for campuses and prerequisites.
- One `PlatformSettings` row holds festival identity (`festival_name`, `edition`, `theme`, `tagline`, `former_name`, `host`, `city`, `contact_email`, `social_links`, `festival_start_date`, `festival_end_date`, `provisional_timings`). `backend/apps/festival/models.py:110-162`. The seed migration creates the row but sets none of the identity fields (they are nullable); not verified against the live database.

---

## 2. Route inventory

87 named routes plus one `/api` catch-all = **88 entries**, matching the pinned inventory test (`backend/tests/security/test_route_registry.py`, "76 -> 88 entries"). Counts per app from `urls.py`: core 1, festival 6, ledger 2 + 12 (staff, uncommitted), events 16, content 15, accounts 23, access 3, audit 3, notifications 6. URL map: `backend/config/urls.py`. Every unrouted `/api/*` path answers 404 `NOT_FOUND` in the JSON envelope (`urls.py` last entry).

Common rules for every route (CONVENTIONS sections 1 to 3):
- All paths are under `/api`, JSON, no version prefix. Multipart only for `POST /api/auth/signup/external`; other content types are 415.
- **CSRF**: every unsafe method (POST, PATCH, PUT, DELETE) needs header `X-CSRFToken` matching the `csrftoken` cookie, **anonymous requests included** (`backend/apps/accounts/authentication.py`). Missing/wrong: 403 `FORBIDDEN` "CSRF verification failed." GET/HEAD are exempt.
- Rate limit column: "public reads" = per-IP, `public_reads_per_ip` default 6000 per `public_read_window_minutes` default 1 minute, images `public_image_reads_per_ip` 20000 (`festival/models.py:136-138`). Admin-configurable. If the limit store is down, public reads are served uncounted; every other limited scope fails closed with 503.

### 2.1 Health and public festival data (anonymous, GET/HEAD, committed)

| Method + path | Access | CSRF | Rate limit | Notes |
|---|---|---|---|---|
| `GET /api/health` | anonymous | no | none noted | `{"ok":true,"checks":{"database":"ok","broker":"ok"}}`; 503 if a dependency is down. `apps/core/urls.py` |
| `GET /api/fest` | anonymous (also answers signed-in PENDING/REJECTED accounts like anonymous, SD-103 O-1) | no | public reads | Slice 4.1. Strong ETag, `Cache-Control: no-cache`, 304 on `If-None-Match`. Body `fest`: `name, edition, theme, tagline, former_name, host, city, email, socials[{label,url}], campuses[{id,name}], start, end, provisional, day_count, days[{day,label,date}]`. `festival/public.py` |
| `GET /api/events` | anonymous | no | public reads | Slice 4.2b. Paged (`page`, `page_size`; default and max 500), plus `exhibits[{slug,title,description}]`. Only events past DRAFT and not archived. `events/feed.py` |
| `GET /api/events/<slug>` | anonymous | no | public reads | `{event}`; a retired slug returns the same event with its current slug; unknown/hidden: 404. |
| `GET /api/schedule` | anonymous | no | public reads | `{provisional, days:[{day,label,date,slots:[{start,end,starts_at,ends_at,venue,note,event:{id,slug,title,category}}]}]}`. Days are `[]` until festival start and end dates are set. |
| `GET /api/sponsors` | anonymous | no | public reads | Slice 4.2a. `tiers:[{name,description,sponsors:[{name,website_url,logo}]}]`; empty tiers omitted. |
| `GET /api/speakers?kind=SPEAKER\|JUDGE&event=<slug>` | anonymous | no | public reads | Paged: `kind,name,title,organisation,biography,photo,event,session_title,session_time`. |
| `GET /api/faq?category=` | anonymous | no | public reads | Paged: `question, answer (Markdown), keywords[], category`. |
| `GET /api/content/images/<name>` | anonymous | no | public images | `<name>` = 32 hex digits + `.jpg` or `.png`; any other path is 404. Sponsor `logo` and speaker `photo` objects are `{url,width,height}` with `url` a path on this API. |

Public caching: every JSON response carries a strong ETag; a response that sets a cookie becomes `private, no-store` (`apps/core/middleware.py`).

### 2.2 Authentication (`/api/auth/*`, committed)
Every error here also carries Team A's `error` and `field` (see section 4). Request names are Team A's (CONVENTIONS section 1, TB-38).

| Method + path | Access | CSRF | Rate limit | Request | Success |
|---|---|---|---|---|---|
| `GET /api/auth/me` | anonymous allowed | no (sets the cookie) | none noted | none | 200 `{ok, account{unique_user_id, role, permissions[], state, security_state, participant_type, name, email, sap, phone, campus, institution, city, program, year}}`; anonymous: **401** `AUTHENTICATION_REQUIRED` **and** a fresh `csrftoken` cookie |
| `POST /api/auth/signup/nmims` | anonymous | yes | per IP: `signups_per_ip` 50 per 60 min | JSON `name,email,sap,phone,campus,campusOther?,program?,year,password,consent` (`consent` must be JSON `true`) | 201 `{account:{state:"PENDING_OTP",email}}`; 6-digit code emailed. **No session is started.** |
| `POST /api/auth/signup/external` | anonymous | yes | same | **multipart**: `name,email,phone,institution,city,year,program?,password,consent("true"),id_document(file JPEG/PNG/PDF, <=5 MB default)` | 201 `{account:{state:"PENDING_OTP",email}}` |
| `POST /api/auth/otp/verify` | anonymous (signup purpose); signed-in for profile purposes | yes | per IP + cooling-off lock (5 wrong codes, 15 min) | `email, otp` (+ optional `purpose`) | 200 `{account:{state,unique_user_id}}`; NMIMS becomes `ACTIVE`, external becomes `PENDING_APPROVAL`. **No session started.** |
| `POST /api/auth/otp/resend` | anonymous | yes | 3 per 15 min per account, per IP | `email` | 200 `{message}`, identical for any email |
| `POST /api/auth/login` | anonymous | yes | `login_failures_per_account` 5 and per IP 100 per 15 min | `id` (college email, SAP ID or Unique User ID), `password` | 200 `{account}` + new `sessionid` cookie; CSRF token is **rotated**: re-read the cookie |
| `POST /api/auth/logout` | signed in | yes | none noted | empty | 200 `{ok:true}`; ends the current session only |
| `PATCH /api/auth/profile` | signed-in **participant** (staff 403) | yes | own limits | any of `name,phone,program,year,campus` (direct); `email`,`sap` (held until OTP) with `current` password | 200 `{account, pending[]}`. INTERIM (OD-38) |
| `POST /api/auth/password/change` | signed in | yes | wrong `current` counted | `current`, `next` | 200 `{message}`; **every session of the account ends**, including this one |
| `POST /api/auth/password/reset/request` | anonymous | yes | per account 3 / per IP 30 per 15 min | `id` | 200 `{message}`, same for every id, never faster than 500 ms |
| `POST /api/auth/password/reset/verify` | anonymous | yes | yes | `id, otp` | 200 `{reset_token, expires_at}` |
| `POST /api/auth/password/reset/complete` | anonymous | yes | yes | `reset_token, new_password, new_password_confirm` | 200 `{message}`; no sign-in |
| `POST /api/auth/password/setup` | anonymous | yes | yes | `setup_token, new_password, new_password_confirm` | 200 `{message}`; staff first-time password; no sign-in |

Defaults in the rate-limit column are the seeded `PlatformSettings` defaults in `festival/models.py:116-134`; they are Admin-editable.

### 2.3 Participant (signed in, role PARTICIPANT, committed)

| Method + path | Access | CSRF | Rate limit | Response |
|---|---|---|---|---|
| `GET /api/coins/balance` | signed-in participant (`VIEW_OWN_COINS`); other roles 403 | no | none noted | `confirmed_balance, active_holds, available_balance, coin_expiry_at, spending_closed` |
| `GET /api/coins/history?page=&page_size=` | same | no | none noted | Paged (50 default, 200 max): `transaction_id,type,effect,amount,balance_change,balance_after,available_after,shortfall,linked_transaction_id,source_type,created_at` (+ `reason` since 4.4b) |
| `GET /api/audit/mine` | any signed-in role | no | none noted | Own action history, `from`,`to`, paging |
| `PATCH /api/auth/profile`, `POST /api/auth/password/change`, `POST /api/auth/otp/verify` (profile purposes) | see 2.2 | yes | | |

There are **no** participant routes for registration, teams, passes, payments, predictions, redemption or SideQuest (section 7).

### 2.4 Admin and staff routes (not for the public site; listed for completeness)
All non-public: anonymous 401, wrong role 403 `FORBIDDEN`. All unsafe methods need CSRF. Staff routes have no rate limit (CONVENTIONS 9f). Capabilities are in `backend/apps/access/capabilities.py` (this file is **modified and uncommitted** because of the 4.4b coin capabilities).

| Group | Routes | Who |
|---|---|---|
| Festival config (4.1) | `GET/PATCH /api/admin/config`; `GET/POST /api/admin/campuses`, `PATCH /api/admin/campuses/<id>`; `GET/POST /api/admin/event-categories`, `PATCH /api/admin/event-categories/<id>` (no DELETE: deactivate with `is_active:false`) | Admin (`CONFIGURE_PLATFORM`) |
| Events (4.3) | `GET/POST /api/admin/events`; `GET/PATCH /api/admin/events/<id>`; `PUT .../<id>/schedule`; `POST .../<id>/transition`; `POST .../<id>/archive`, `.../restore`; `GET .../<id>/blockers`; `GET/POST .../<id>/staff`; `POST .../<id>/staff/<assignment>/remove` | Admin manages; Event Coordinator views assigned events, edits slots, assigns Volunteers |
| Exhibits (4.3) | `GET/POST /api/admin/exhibits`; `GET/PATCH /api/admin/exhibits/<id>`; `POST .../<id>/archive`, `.../restore` | Admin |
| Content (4.2a) | `/api/admin/sponsor-tiers[/<id>]`, `/api/admin/sponsors[/<id>][/logo]`, `/api/admin/speakers[/<id>][/photo]`, `/api/admin/faq[/<id>]`, `/api/admin/content/images/<name>` | Admin (`MANAGE_CONTENT`) |
| Accounts | `/api/admin/accounts`, `.../lookup`, `.../<id>/suspend`, `/reinstate`, `/role`, `/credential-setup`, `/force-password-reset`, `.../external`, `.../external/<id>/decision`, `.../<id>/id-document` | Admin; Event Coordinator for Volunteers only |
| Permission grants | `POST /api/admin/permissions/grant`, `/revoke`; `GET /api/admin/accounts/<id>/grants` | Admin, SideQuest Manager, Event Coordinator (Proctor only) |
| Audit | `GET /api/admin/audit`, `/api/admin/audit/export` | Admin |
| Email templates (4.7a) | `/api/admin/email-templates[/<key>][/reset|/preview|/versions]`, `GET /api/admin/email-log` | Admin |
| Coins, staff (4.4b, **uncommitted**) | 12 route names under `/api/admin/coins/...` (`adjust`, `adjustments[/<ref>/approve|reject|cancel]`, `reversals[...]`, `participants/<uid>[/history]`, `entries/<txn>`) | Admin and Coin Manager (`VIEW_COIN_LEDGER`, `ADJUST_COINS`); approve/reject Admin only; `Idempotency-Key` header required on adjust/reversal POSTs. `apps/ledger/staff_urls.py` is untracked |

---

## 3. Authentication and session lifecycle

Source: CONVENTIONS section 2, `base.py:150-157`, `prod.py:38-42`.

1. **Bootstrap.** `GET /api/auth/me` first. It always sets `csrftoken` (also on its 401 for anonymous callers).
2. **Cookies.** `sessionid` (HttpOnly, SameSite=Lax) and `csrftoken` (readable by JS; `CSRF_USE_SESSIONS=False`, not HttpOnly). Django default names, not configured. Both `Secure` in production only. Requests must use `fetch(..., {credentials: "include"})`.
3. **Unsafe requests** send `X-CSRFToken: <csrftoken cookie>`, anonymous included.
4. **Login rotates the session key and the CSRF token.** Re-read the cookie after login; never cache the token across a login.
5. **Server-side sessions** (`apps.accounts.session_store`, database-backed). Inactivity timeouts are Admin-set: staff 30 min, participant 1440 min by default. Sessions end on: inactivity, logout (this session only), password change/reset (all sessions), suspension, role change, permission revocation, forced reset, setup-link or temporary-password issue.
6. **Signup does not sign the user in.** The order is signup, then `otp/verify`, then `login`. A client that already holds a restricted or pending session cookie is gated on every route and must call `logout` first (OD-37, open).
7. **No CORS, by design.** There is no CORS package or setting and no `CSRF_TRUSTED_ORIGINS` anywhere in `backend/` (searched). The API is designed to be called **same-origin** (the Admin Portal) or under one registrable domain (OD-04 recommendation). A browser app on a different origin cannot call it with credentials. OD-04 is open.
8. **Production** (`config/settings/prod.py`): plain HTTP refused with 403 (not redirected), `SESSION_COOKIE_SECURE`, `CSRF_COOKIE_SECURE`, HSTS one year, `TF_TRUSTED_PROXY_COUNT` mandatory (per-address limits and the audit source address depend on it), `ALLOWED_HOSTS` read from `DJANGO_ALLOWED_HOSTS` (`base.py:19`). Dev defaults `127.0.0.1,localhost`.

## 4. Error envelope and status map

Every error (CONVENTIONS section 3): `{"ok": false, "message", "code", "errors": {field: message}}`. On `/api/auth/*` only, also `"error"` (the first field's message, or `message`) and `"field"` (first key of `errors`, or null) so the `{ok, error, field}` union that `src/lib/auth.js` expects keeps working (FR-API-11, TB-38). Branch on `code`, not on `message`. A 401 is not always "session expired": read `code`.

| Status | Codes used today |
|---|---|
| 200/201 | success / created |
| 400 | `VALIDATION_FAILED`, `OTP_INVALID`, `OTP_EXPIRED`, `OTP_PURPOSE_MISMATCH`, `RESET_TOKEN_*`, `SETUP_TOKEN_*`, `PASSWORD_MISMATCH` |
| 401 | `AUTHENTICATION_REQUIRED`, `INVALID_CREDENTIALS`, `PASSWORD_SETUP_PENDING`, `TEMPORARY_PASSWORD_EXPIRED` |
| 403 | `FORBIDDEN` (role, CSRF, plain HTTP), `ACCOUNT_NOT_ACTIVE`, `APPROVAL_PENDING`, `APPROVAL_REJECTED`, `PASSWORD_CHANGE_REQUIRED` |
| 404 / 405 / 415 | `NOT_FOUND`, `METHOD_NOT_ALLOWED`, `VALIDATION_FAILED` (content type) |
| 409 | `VALIDATION_FAILED` for stale `version` or last-Admin guard; `INSUFFICIENT_COINS`, `COIN_SPENDING_CLOSED` (spending routes, later slices) |
| 429 | `RATE_LIMITED` with `Retry-After` (seconds) |
| 500 / 503 | `SERVER_ERROR` (503 also when the limit store or database times out) |

52 codes are catalogued in `backend/apps/core/errors.py`. Codes such as `DUPLICATE_REGISTRATION`, `EVENT_FULL`, `CHECKOUT_BLOCKED` exist as reserved names but **no live endpoint returns them**.

## 5. Roles and capabilities

Roles (`accounts.Role`): `ADMIN`, `COIN_MANAGER`, `SIDEQUEST_MANAGER`, `EVENT_COORDINATOR`, `VOLUNTEER`, `VENDOR`, `PARTICIPANT`. Participant types: `NMIMS`, `EXTERNAL`, `STAFF`. Account states: `PENDING_OTP`, `PENDING_APPROVAL`, `ACTIVE`, `REJECTED`, `SUSPENDED`. Security states: `NONE`, `PENDING_PASSWORD_SETUP`, `MUST_CHANGE_PASSWORD`, `FORCE_PASSWORD_RESET`.

Capabilities (`backend/apps/access/capabilities.py`, uncommitted edit):

| Capability | Roles |
|---|---|
| `CONFIGURE_PLATFORM`, `MANAGE_EVENTS`, `MANAGE_CONTENT`, `VIEW_FULL_AUDIT`, `APPROVE_EXTERNAL`, `CREATE_STAFF_ACCOUNT`, `GRANT_ANY`, `APPROVE_COIN_ADJUSTMENTS` | Admin |
| `VIEW_EVENTS`, `EDIT_EVENT_SCHEDULE`, `ASSIGN_EVENT_STAFF`, `MANAGE_VOLUNTEERS`, `ISSUE_CREDENTIALS` | Admin, Event Coordinator (scope decided in the service) |
| `VIEW_COIN_LEDGER`, `ADJUST_COINS` | Admin, Coin Manager |
| `GRANT_PROCTOR` | Admin, SideQuest Manager, Event Coordinator |
| `VIEW_OWN_COINS` | Participant |
| `VIEW_OWN_HISTORY` | every role |

Only an Admin can move an event between lifecycle states (`lifecycle.transition` locks the actor with `roles={Role.ADMIN}`, `events/lifecycle.py`). Anything not listed is closed by default (`DEFAULT_PERMISSION_CLASSES = IsAuthenticated`).

## 6. Existing tests (counted from the code)

Counted with `grep -E '^\s*(async )?def test_'` on `test_*.py` files; parametrised cases are counted once, so the executed total is higher. I did **not run** the suites for this document.

| Folder | Files | `def test_` |
|---|---|---|
| `backend/tests/accounts` | 38 | 612 |
| `backend/tests/events` | 26 | 196 |
| `backend/tests/ledger` | 45 | 187 |
| `backend/tests/notifications` | 16 | 170 |
| `backend/tests/content` | 18 | 163 |
| `backend/tests/security` | 18 | 149 |
| `backend/tests/festival` | 16 | 146 |
| `backend/tests/core` | 17 | 119 |
| `backend/tests/access` | 11 | 107 |
| `backend/tests/audit` | 7 | 64 |
| `backend/tests/traceability` | 2 | 10 |
| `backend/tests_committed` (race tests, own database) | 20 | 163 |
| **Total** | 213 files | **2086** |

The execution board (`docs/phase-4/PHASE-4-EXECUTION-BOARD.md`, written 17:41 IST today) records the last full 4.4b run as "main 4441/4441, race 188/188" executed cases, before the review fixes; the final run was still in progress. That is a project-reported figure, not mine. Contract-style tests that call real endpoints with real cookies and CSRF use `backend/tests/accounts/auth_api.py` (`Api`), and the route walk is `backend/tests/security/test_route_registry.py`.

## 7. Implemented versus planned

Status uses the Phase 4 board. "Working tree" = uncommitted.

| SRS area | Status | Evidence |
|---|---|---|
| Auth: signup (NMIMS, external), OTP, login/logout, reset, change, profile, staff setup | **Implemented** (committed) | `accounts/urls.py`; Phase 2 |
| Admin accounts, approval queue, permission grants, audit reading | **Implemented** (committed) | `accounts`, `access`, `audit` urls |
| 4.1 Festival configuration, `GET /api/fest`, campuses, categories | **Implemented** (committed `4f68776`) | board row 1 |
| 4.3 Events, exhibits, schedule slots, lifecycle, staff assignment | **Implemented** (committed `f596195`) | board row 2 |
| 4.2a Sponsors, speakers, FAQ, images | **Implemented** (committed `79aa1c2`) | board row 5 |
| 4.2b Public event feed and schedule | **Implemented** (committed `e2b6a11`) | board row 6 |
| 4.4a Coin ledger: participant balance and history | **Implemented** (committed `7869c57`) | board row 7a |
| 4.4b Coin adjustments, approvals, reversals (staff) | **Implemented in the working tree, uncommitted**; "in verification" | board row 7b; `ledger/staff_urls.py` untracked |
| 4.7a Email templates and log | **Implemented** (committed `095328d`) | board row 4 |
| 4.15a Retention jobs | **Implemented** (committed `4fcc9d8`), no routes | board row 3 |
| **Registration and checkout** (4.6a-4.6f: capacity reservation, orders, teams, roster, results) | **Not implemented.** 4.6a is "Planning"; the CP-0 plan file exists untracked. `CHECKOUT_BLOCKED`, `EVENT_FULL`, `DUPLICATE_REGISTRATION` are reserved codes only | board rows 9 and "Not started" |
| **Payments** (4.5) | **Not implemented.** Plan written, plan review running; no routes. OD-01 gateway undecided | board row 8 |
| **SideQuest** (4.8a-e) | **Not implemented.** Not started | board section 3 |
| **Predictions** (4.10) | **Not implemented.** Plan written only | board row 22 |
| **Redemption, inventory, vendors** (4.12), top-ups (4.11a/b) | **Not implemented** | board |
| **Announcements** (4.7b) | **Not implemented.** Not started | board |
| **Accommodation** (4.13) | **Not implemented.** Not started | board |
| **Analytics / dashboards** (4.14a/b) | **Not implemented** (the Admin Portal home dashboard is a portal screen over existing endpoints, not a Team B analytics API; not verified in detail) | board |
| Participant passes / "my registrations" | **Not implemented** (depends on 4.6) | |
| Contact / sponsor enquiry endpoint | **Not implemented.** SRS marks it optional (SRS section 15.7 item 13); the frontend uses `mailto:` | SRS lines 3376, 4627 |
| Avatar or profile picture storage | **No backend field anywhere** (searched `backend/apps` and the SRS for "avatar": no match) | |
| "My list" of saved events | **No backend field.** Client-only state in the fork | |

No delete route exists for events (the SRS mentions "Create / delete events" in the capability table; the code offers archive and restore only, `events/urls.py`).
