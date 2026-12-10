# Independent Vercel deployment of the fork (Team B): readiness guide

**Nothing has been deployed and no Vercel project or setting has been created or changed.** Creating the project, setting variables and deploying all need the owner's explicit authorisation. Team A's Vercel project (`techfiesta-ui.vercel.app`) is never touched.

## 1. Build facts (checked on 10 December 2026)

| Item | Value |
|---|---|
| Framework preset | Vite |
| Install command | `npm ci` (lockfile present) |
| Build command | `npm run build` (`vite build`) |
| Output directory | `dist` |
| Node | 20 or later |
| SPA routing | `vercel.json` rewrites every path to `/index.html` (react-router `BrowserRouter`) |
| Local build | Passes |

## 2. The one real blocker: the backend has no public address yet

The site calls the backend at the **same origin**, `/api/...`, because the backend is designed for same-origin use (OD-04, CONVENTIONS §2):
- session cookie (HttpOnly, SameSite=Lax);
- CSRF cookie plus the `X-CSRFToken` header;
- no CORS.

The Team B backend is **not deployed anywhere yet**; hosting is Phase 7, and the production origin is OD-04. Until it has a public HTTPS address, a Vercel deployment can only show static pages.

**Once a backend URL exists** (call it `https://api.example.org`), add an `/api` rewrite **before** the SPA rule. It must **not** forward `/api/admin/*`: staff routes, including the ID-document download, stay off the public-site origin and are served only on the Admin Portal's origin.

```json
{
  "rewrites": [
    { "source": "/api/:path((?!admin/).*)", "destination": "https://api.example.org/api/:path" },
    { "source": "/(.*)", "destination": "/index.html" }
  ]
}
```

Check on the first preview deployment that `/api/admin/...` is **not** proxied.

Vercel then proxies `/api/*`, so the browser still sees one origin: cookies and CSRF work without CORS.

`vercel.json` rewrites cannot read environment variables, so the backend URL is written into the file. It is not a secret.

`vercel.json` already sets safe headers on every page: `nosniff`, `Referrer-Policy`, `X-Frame-Options: DENY` and `frame-ancestors 'none'`, so the login and password pages cannot be framed. A full Content-Security-Policy (scripts, images, fonts) is a later step, because the 3D scene and the photo backgrounds need their sources listed first.

### 2a. BLOCKER: client addresses behind two proxies

An external Vercel rewrite needs the backend to be reachable from the internet. That conflicts with the backend's rule that the app is reachable only through its trusted proxies (SD-96; `config/settings/prod.py:16-19`, `base.py:111-114`).

**Neither `TF_TRUSTED_PROXY_COUNT` value is safe in that layout:**
- **Counting the Vercel hop:** anyone calling the backend directly can forge `X-Forwarded-For`. That defeats the per-address limits on login, signup, codes and reset, and corrupts the audit source address (NFR-SEC-8, FR-RBAC-15).
- **Not counting it:** every visitor appears as Vercel's outgoing addresses. The per-address signup limit (50 an hour) then becomes a site-wide lockout.

**The fix is an infrastructure decision (OD-04, Phase 7), before any deployment that reaches the backend:**
- either restrict the backend's ingress to the proxy;
- or put one reverse proxy or custom domain in front of both the site and the API.

Only then set the count.

## 3. Backend settings the deployment will need (backend change at that time; not done now)

| Setting | Why | Where |
|---|---|---|
| `DJANGO_ALLOWED_HOSTS` | Must include the host name Django sees. With a Vercel external rewrite, that is usually the backend's own host; **verify on the first test deployment** | backend env (`config/settings/base.py:19`) |
| `CSRF_TRUSTED_ORIGINS` | Django checks the browser `Origin` (the Vercel domain) against the host it sees. If Vercel forwards the backend host as `Host`, unsafe requests (login, signup) fail with 403 unless the Vercel origin is trusted. Not configured today | backend settings (new, env-driven) |
| `TF_TRUSTED_PROXY_COUNT` | Rate limits read the client address behind proxies. Wrong values either let one client bypass limits, or make every visitor share one address (signups are 50 per hour per address) | backend env (`prod.py:15`; SD-89) |
| `SESSION_COOKIE_SECURE`, `CSRF_COOKIE_SECURE` | Already `True` in production settings; needs HTTPS end to end | `prod.py:38-39` |
| `SESSION_COOKIE_SAMESITE` | Lax works for a same-origin proxy | `base.py:155` (OD-04) |

**Rules for these settings (security review, Agent D):**
- Trust **only the exact https production origin**, never `https://*.vercel.app` (that would trust every Vercel customer's site). Preview URLs change with each deployment, so test through a fixed alias.
- Never set `ALLOWED_HOSTS=*`.
- Never enable `USE_X_FORWARDED_HOST`: direct callers control that header.
- Responses under `/api/auth/*` must never be cached by Vercel or any proxy. `GET /api/auth/me` sets no `Cache-Control` of its own today, so add `no-store` on the backend or verify Vercel passes it uncached.

**Not verified (needs a real test deployment):**
- which `Host` Vercel's external rewrite sends;
- whether it passes `Set-Cookie` unchanged;
- how it fills `X-Forwarded-For`.

These are the first things to check, with one test account, on a preview deployment.

## 4. Environment variables

| Variable | Where | Secret? | Value |
|---|---|---|---|
| `VITE_CATALOGUE_SOURCE` | Vercel build env | No | Unset (default `backend`). Set `static` **only** for a frontend-only preview: events then come from `src/data/events.js` (the confirmed names), and sign-in will not work |
| `TF_BACKEND_URL` | Local development only | No | The Vite dev proxy target. **Not** used on Vercel |

**No secret belongs in the frontend.**
- Anything prefixed `VITE_` is public in the bundle.
- Django secrets, database credentials, the credential HMAC key and payment keys stay on the backend only.

## 5. Steps (each needs the owner's go-ahead)

1. **Owner:** create a new Vercel project from `leo-leo-691/techfiesta-ui`, on a Team B-controlled account, with branch `team-b-integration` once pushed (pushing also needs authorisation). Preset Vite; output `dist`.
2. **First deployment, frontend only:** set `VITE_CATALOGUE_SOURCE=static`. It shows the confirmed event names; sign-in will not work, and that is expected.
3. **When the backend is hosted:** add the `/api` rewrite (§2), set the backend variables (§3), remove `VITE_CATALOGUE_SOURCE`, redeploy, and run the checks in `FRONTEND-BACKEND-TEST-REPORT.md` §3 against the deployed URL.
4. **Never** point the fork at Team A's project or domain.

## 6. Rollback

- Every Vercel deployment is immutable. Promote the previous deployment in the Vercel dashboard.
- Nothing in this fork changes Team A's deployment, so there is nothing to roll back there.
