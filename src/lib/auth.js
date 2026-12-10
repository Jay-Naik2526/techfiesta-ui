import { useSyncExternalStore } from "react";
import { sanitize } from "./avatar.js";
import { api, get, post, patch } from "./api.js";

/* Sign-in against the real Team B backend (see src/lib/api.js). The session is an HttpOnly cookie owned by the browser:
   nothing secret is stored here. What stays in localStorage is NOT account data: avatar choices
   (no backend endpoint yet), keyed by the Unique User ID. Passwords never leave a form's memory except for the one
   auto sign-in after OTP verification (held in a component's state, never persisted).

   Every action resolves to { ok, error, field, errors, code, ... } and never throws. `useAuth()` keeps its old meaning:
   the signed-in participant object, or null. null covers signed out, still loading, and accounts that cannot use the site yet
   (pending OTP / approval, rejected, must change password); use `useSession()` to tell those apart. */

const AVATARS = "tf-avatars";
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || "null") ?? d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage off: lasts for this visit only */ } };

/* year: the site shows labels, the API uses "1".."5" and "PG" */
export const YEARS = ["1st year", "2nd year", "3rd year", "4th year", "5th year", "Postgraduate"];
const YEAR_CODES = ["1", "2", "3", "4", "5", "PG"];
export const yearCode = (label) => YEAR_CODES[YEARS.indexOf(label)] || "";
export const yearLabel = (code) => YEARS[YEAR_CODES.indexOf(code)] || "";

/* ─── store ─── */
let st = { status: "loading", account: null, held: null, flash: "" };   // account: usable ACTIVE participant · held: signed-in but not usable yet
let view = null;
const subs = new Set();
const mapUser = (a) => ({
  id: a.unique_user_id, name: a.name || "", email: a.email || "", phone: a.phone || "", sap: a.sap || "",
  campus: a.campus || "", campusOther: "", institution: a.institution || "", city: a.city || "", program: a.program || "",
  year: yearLabel(a.year), type: a.participant_type, avatar: read(AVATARS, {})[a.unique_user_id] || null
});
const set = (changes) => {
  st = { ...st, ...changes };
  view = st.account ? mapUser(st.account) : null;
  subs.forEach((f) => f());
};
const sessionView = () => st;
const subscribe = (f) => { subs.add(f); return () => subs.delete(f); };

export const useAuth = () => useSyncExternalStore(subscribe, () => view);
export const getUser = () => view;
/* { status: "loading" | "ready", user, held, flash } ; held = the account object of a session that cannot be used yet */
export const useSession = () => { const s = useSyncExternalStore(subscribe, sessionView); return { status: s.status, user: view, held: s.held, flash: s.flash }; };
export const takeFlash = () => { const f = st.flash; st.flash = ""; return f; };

/* ─── classifying what /me or login returned ─── */
export const isUsable = (a) => a.role === "PARTICIPANT" && a.state === "ACTIVE" && a.security_state === "NONE";
const adopt = (a) => (isUsable(a) ? set({ status: "ready", account: a, held: null }) : set({ status: "ready", account: null, held: a }));
const clear = (flash = "") => set({ status: "ready", account: null, held: null, flash: flash || st.flash });

/* any call made while signed in: a 401 AUTHENTICATION_REQUIRED means the session ended on the server */
async function call(fn) {
  const r = await fn();
  if (r.status === 401 && r.code === "AUTHENTICATION_REQUIRED" && (st.account || st.held)) clear("Your session ended. Please sign in again.");
  return r;
}
const fail = (r) => ({ ok: false, error: r.error || r.message, message: r.message, field: r.field, errors: r.errors, code: r.code, status: r.status, network: r.network, retryAfter: r.retryAfter });

/* current user on load */
export async function refreshMe() {
  const r = await get("/auth/me");
  if (r.ok && r.data?.account) { adopt(r.data.account); return; }
  if (r.network) { set({ status: "ready" }); return; }       // backend unreachable: treat as signed out, forms will show the network error
  clear();
}
if (typeof window !== "undefined") { if (import.meta.env.VITE_CATALOGUE_SOURCE === "static") set({ status: "ready" }); else refreshMe(); }   // a backend-less preview never calls the API

/* ─── validation shared by sign up and profile (the server checks everything again) ─── */
export const campusOf = (u) => u.campus || u.institution || "";
export function validateProfile(v, kind = "NMIMS") {
  const e = {};
  if (v.name.trim().length < 2) e.name = "Your full name, please.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.email.trim())) e.email = "That email doesn’t look right.";
  if (!/^[6-9]\d{9}$/.test(v.phone.replace(/\D/g, "").slice(-10))) e.phone = "A 10-digit Indian mobile number.";
  if (!v.year) e.year = "Pick your year.";
  if (kind === "EXTERNAL") {
    if (!(v.institution || "").trim()) e.institution = "Your college or institution.";
    if (!(v.city || "").trim()) e.city = "Your city.";
  } else {
    if (!/^\d{8,12}$/.test(v.sap.trim())) e.sap = "Your SAP ID: 8 to 12 digits, numbers only.";
    if (!v.campus) e.campus = "Which campus are you from?";
    if (v.campus === "Other" && v.campusOther.trim().length < 2) e.campusOther = "Tell us which campus or college.";
  }
  return e;
}
export const validatePassword = (pw) => (pw.length < 8 ? "At least 8 characters." : null);

const phone10 = (p) => p.replace(/\D/g, "").slice(-10);

/* ─── sign up ─── */
export async function signUp(v, password, consent) {
  const body = { name: v.name.trim(), email: v.email.trim().toLowerCase(), sap: v.sap.trim(), phone: phone10(v.phone), campus: v.campus, program: (v.program || "").trim(), year: yearCode(v.year), password, consent: consent === true };
  if (v.campus === "Other") body.campusOther = v.campusOther.trim();
  const r = await post("/auth/signup/nmims", body);
  return r.ok ? { ok: true, email: r.data?.account?.email || body.email } : fail(r);
}

/* external (non-NMIMS) applicant: multipart with an ID document (JPEG, PNG or PDF) */
export async function signUpExternal(v, password, consent, file) {
  const f = new FormData();
  f.set("name", v.name.trim()); f.set("email", v.email.trim().toLowerCase()); f.set("phone", phone10(v.phone));
  f.set("institution", v.institution.trim()); f.set("city", v.city.trim()); f.set("year", yearCode(v.year));
  if ((v.program || "").trim()) f.set("program", v.program.trim());
  f.set("password", password); f.set("consent", consent === true ? "true" : "false");
  if (file) f.set("id_document", file);
  const r = await api("/auth/signup/external", { method: "POST", form: f });
  return r.ok ? { ok: true, email: r.data?.account?.email || v.email.trim().toLowerCase() } : fail(r);
}

/* OTP: anonymous (the account is not signed in yet). NMIMS becomes ACTIVE; an external applicant becomes PENDING_APPROVAL. */
export async function verifyOtp(email, otp) {
  const r = await post("/auth/otp/verify", { email: email.trim().toLowerCase(), otp: otp.trim() });
  return r.ok ? { ok: true, state: r.data?.account?.state, uniqueId: r.data?.account?.unique_user_id } : fail(r);
}
export async function resendOtp(email) {
  const r = await post("/auth/otp/resend", { email: email.trim().toLowerCase() });
  return r.ok ? { ok: true, message: r.message } : fail(r);
}

/* ─── sign in / out ───
   On success `next` says what the page should do: "DONE" (signed in), or one of the account states that cannot use the site yet:
   "OTP" (verify email first), "PENDING_APPROVAL", "REJECTED", "CHANGE_PASSWORD" (session kept: it is allowed to change the password),
   "RESET_PASSWORD" (an Admin forced a reset), "STAFF". In every case except DONE and CHANGE_PASSWORD the session is ended again at once,
   because a pending or restricted session blocks sign in and sign up on every route (CONVENTIONS 4.1). */
export async function logIn(id, password) {
  if (st.account || st.held) { const o = await post("/auth/logout"); if (o.ok || o.status === 401) clear(); else return { ok: false, error: SIGN_OUT_FAILED }; }   // a leftover session would be refused on every route
  const r = await post("/auth/login", { id: id.trim(), password });
  if (!r.ok) return fail(r);
  const a = r.data.account;
  const end = async (next) => {
    const o = await post("/auth/logout");
    if (o.ok || o.status === 401) clear(); else set({ status: "ready", account: null, held: a });   // not signed out: keep the held state so Login still offers Sign out
    return { ok: true, next, email: a.email, state: a.state };
  };
  if (a.role !== "PARTICIPANT") return end("STAFF");
  if (a.security_state === "FORCE_PASSWORD_RESET") return end("RESET_PASSWORD");
  if (a.security_state === "MUST_CHANGE_PASSWORD") { adopt(a); return { ok: true, next: "CHANGE_PASSWORD", email: a.email, state: a.state }; }
  if (a.state === "PENDING_OTP") return end("OTP");
  if (a.state === "PENDING_APPROVAL") return end("PENDING_APPROVAL");
  if (a.state === "REJECTED") return end("REJECTED");
  if (!isUsable(a)) return end("STAFF");
  adopt(a);
  return { ok: true, next: "DONE" };
}

export const SIGN_OUT_FAILED = "Couldn’t sign out. Please try again.";
/* The browser is treated as signed out only when the server said so (ok, or 401 = no session). Anything else keeps the state. */
export async function logOut() {
  const r = await post("/auth/logout");
  if (r.ok || r.status === 401) { clear(); return { ok: true }; }
  return { ok: false, error: SIGN_OUT_FAILED };
}

/* ─── profile ─── only the direct fields (name, phone, program, year, campus). Email and SAP changes need an OTP flow: not built. */
export async function updateProfile(v) {
  const a = st.account; if (!a) return { ok: false, error: "Not signed in." };
  const next = { name: v.name.trim(), phone: phone10(v.phone), program: (v.program || "").trim(), year: yearCode(v.year) };
  if (a.participant_type === "NMIMS") next.campus = v.campus;
  const body = {};
  for (const [k, val] of Object.entries(next)) if (val !== (a[k] || "")) body[k] = val;
  if (!Object.keys(body).length) return { ok: true, unchanged: true };
  const r = await call(() => patch("/auth/profile", body));
  if (!r.ok) return fail(r);
  if (r.data?.account) adopt(r.data.account);
  return { ok: true };
}

/* avatar: local only (no backend field), per Unique User ID */
export function updateAvatar(cfg) {
  const me = st.account; if (!me) return { ok: false, error: "Not signed in." };
  const all = read(AVATARS, {}); all[me.unique_user_id] = sanitize(cfg); write(AVATARS, all);
  set({});
  return { ok: true };
}

/* Changing the password ends every session of the account (CONVENTIONS 6.4): the visitor must sign in again. */
export async function changePassword(current, next) {
  const r = await call(() => post("/auth/password/change", { current, next }));
  if (!r.ok) return fail(r);
  clear("Password changed. Sign in again with your new password.");
  return { ok: true };
}

/* forgotten password (anonymous): request code, verify code, set new password */
export async function requestReset(id) { const r = await post("/auth/password/reset/request", { id: id.trim() }); return r.ok ? { ok: true, message: r.message } : fail(r); }
export async function verifyReset(id, otp) { const r = await post("/auth/password/reset/verify", { id: id.trim(), otp: otp.trim() }); return r.ok ? { ok: true, token: r.data.reset_token } : fail(r); }
export async function completeReset(token, pw, pw2) {
  const r = await post("/auth/password/reset/complete", { reset_token: token, new_password: pw, new_password_confirm: pw2 });
  return r.ok ? { ok: true, message: r.message } : fail(r);
}


/* only follow ?next= to a path inside this site */
export const safeNext = (params, fallback = "/events") => {
  const n = params.get("next") || "";
  if (!n) return fallback;
  try { const u = new URL(n, location.origin); return u.origin === location.origin ? u.pathname + u.search + u.hash : fallback; } catch { return fallback; }
};

export { api };
