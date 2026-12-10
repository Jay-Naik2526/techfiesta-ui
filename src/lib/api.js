/* Central client for the Techfiesta Team B backend (docs/api/CONVENTIONS.md in the backend repo).
   - Same-origin base path "/api": the Vite dev/preview proxy or the production rewrite forwards it. No CORS, no absolute URLs.
   - The session is the HttpOnly `sessionid` cookie; this file never sees it. CSRF: GET /auth/me sets `csrftoken`; every unsafe
     request sends it back in X-CSRFToken (read fresh from the cookie each time, because login rotates it).
   - api() never throws. It always resolves to one shape:
       { ok, status, data, code, message, errors, field, error, retryAfter, network }
     where data is the parsed JSON body, `errors` is {field: message} (always an object), `field`/`error` are the
     auth-endpoint extras, and `network` is true when no usable answer arrived (offline, proxy down, HTML instead of JSON). */

export const API_BASE = "/api";   // same origin only: no override
const UNSAFE = new Set(["POST", "PUT", "PATCH", "DELETE"]);

const csrfCookie = () => { const m = document.cookie.match(/(?:^|;\s*)csrftoken=([^;]+)/); return m ? decodeURIComponent(m[1]) : ""; };

let bootstrap = null;
/* GET /auth/me always sets the CSRF cookie, even when it answers 401. */
export function ensureCsrf(force = false) {
  if (!force && csrfCookie()) return Promise.resolve();
  if (!bootstrap) bootstrap = fetch(API_BASE + "/auth/me", { credentials: "include", headers: { Accept: "application/json" } }).catch(() => {}).finally(() => { bootstrap = null; });
  return bootstrap;
}

const NETWORK = { ok: false, status: 0, data: null, code: "NETWORK_ERROR", message: "Can’t reach the server. Check your connection and try again.", errors: {}, field: null, error: "Can’t reach the server. Check your connection and try again.", retryAfter: 0, network: true };

function shape(res, body) {
  const retryAfter = parseInt(res.headers.get("Retry-After") || "0", 10) || 0;
  if (body === undefined) {          // not JSON (an HTML fallback page, an empty proxy error…)
    const m = res.status >= 500 ? "The server had a problem. Please try again in a moment." : "The server sent an unexpected answer.";
    return { ...NETWORK, status: res.status, code: "BAD_RESPONSE", message: m, error: m };
  }
  if (res.ok && body?.ok !== false) return { ok: true, status: res.status, data: body, code: null, message: body?.message || "", errors: {}, field: null, error: "", retryAfter: 0, network: false };
  let message = body?.message || "Something went wrong. Please try again.";
  if (res.status === 429 && retryAfter) message += ` Try again in ${retryAfter < 90 ? retryAfter + " seconds" : Math.ceil(retryAfter / 60) + " minutes"}.`;
  const errors = body && typeof body.errors === "object" && body.errors ? body.errors : {};
  return { ok: false, status: res.status, data: body, code: body?.code || "ERROR", message, errors, field: body?.field ?? null, error: res.status === 429 ? message : body?.error || message, retryAfter, network: false };
}

/* api("/auth/login", { method: "POST", json: {...} })  |  api("/x", { method: "POST", form: FormData })  |  api("/fest") */
export async function api(path, { method = "GET", json, form, signal } = {}) {
  method = method.toUpperCase();
  const unsafe = UNSAFE.has(method);
  for (let attempt = 0; attempt < 2; attempt++) {
    if (unsafe) await ensureCsrf(attempt > 0);
    const headers = { Accept: "application/json" };
    let body;
    if (unsafe) headers["X-CSRFToken"] = csrfCookie();
    if (json !== undefined) { headers["Content-Type"] = "application/json"; body = JSON.stringify(json); }
    else if (form) body = form;                        // multipart: the browser sets the boundary header itself
    let res, parsed;
    try {
      res = await fetch(API_BASE + path, { method, headers, body, credentials: "include", signal });
      const text = await res.text();
      try { parsed = text ? JSON.parse(text) : undefined; } catch { parsed = undefined; }
    } catch (err) {
      if (err?.name === "AbortError") throw err;
      return NETWORK;
    }
    const out = shape(res, parsed);
    // a stale or missing CSRF token: fetch a fresh one and retry once
    if (unsafe && attempt === 0 && res.status === 403 && /csrf/i.test(parsed?.message || "")) continue;
    return out;
  }
}

export const get = (path, opts) => api(path, { ...opts, method: "GET" });
export const post = (path, json, opts) => api(path, { ...opts, method: "POST", json: json ?? {} });
export const patch = (path, json, opts) => api(path, { ...opts, method: "PATCH", json });
