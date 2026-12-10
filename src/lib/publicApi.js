/* GET-only helper for the PUBLIC endpoints of the Techfiesta API (events, schedule, fest, FAQ, sponsors).
   Same origin: calls go to /api (the Vite dev proxy or the production reverse proxy forwards them). No auth, no
   CSRF, no writes. Envelope: success {ok:true, ...}; failure {ok:false, message, code, errors}. */
const BASE = "/api";

export class PublicApiError extends Error {
  constructor(message, { status = 0, code = "NETWORK_ERROR", retryAfter = null } = {}) {
    super(message);
    this.name = "PublicApiError";
    this.status = status; this.code = code; this.retryAfter = retryAfter;
  }
}

export async function publicGet(path, { params, signal, timeoutMs = 10000 } = {}) {
  const qs = params ? "?" + new URLSearchParams(Object.entries(params).filter(([, v]) => v != null && v !== "")).toString() : "";
  const ctl = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => { timedOut = true; ctl.abort(); }, timeoutMs);
  const onAbort = () => ctl.abort();
  signal?.addEventListener("abort", onAbort);
  try {
    const res = await fetch(`${BASE}${path}${qs}`, { method: "GET", credentials: "same-origin", headers: { Accept: "application/json" }, signal: ctl.signal });
    const retryAfter = res.headers.get("Retry-After");
    let body = null;
    try { body = await res.json(); } catch { /* not JSON */ }
    if (!res.ok || !body || body.ok === false) {
      throw new PublicApiError(body?.message || `The request failed (${res.status}).`, { status: res.status, code: body?.code || "HTTP_ERROR", retryAfter: retryAfter ? Number(retryAfter) : null });
    }
    return body;
  } catch (err) {
    if (err instanceof PublicApiError) throw err;
    if (signal?.aborted) throw err;                                  // the caller cancelled: let it through unchanged
    throw new PublicApiError(timedOut ? "The server took too long to answer." : "The server could not be reached.", { code: timedOut ? "TIMEOUT" : "NETWORK_ERROR" });
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onAbort);
  }
}

/* Every page of a paged list ({count, next, results}); 500 a page is the server's maximum, so one request is the norm. */
export async function publicGetAll(path, opts = {}) {
  let page = 1, first = null; const results = [];
  for (;;) {
    const body = await publicGet(path, { ...opts, params: { ...opts.params, page: page > 1 ? page : undefined } });
    first ||= body; results.push(...body.results);
    if (!body.next || page >= 20) return { ...first, results };
    page += 1;
  }
}
