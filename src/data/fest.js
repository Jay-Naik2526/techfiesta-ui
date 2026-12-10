/* ─────────────────────────────────────────────────────────────
   Everything editable about the fest lives here.
   Dates are deliberately null until they're announced — the UI
   shows "TBA" and the countdown switches on by itself once set.
   ───────────────────────────────────────────────────────────── */
export const FEST = {
  name: "Techfiesta",
  edition: "2027",
  theme: null,
  formerly: "Ambiora",
  tagline: "The inter-NMIMS technical festival",
  host: null,
  city: null,
  email: null,
  /** ISO start of Day 01, e.g. "2027-03-05T10:00:00+05:30". null = not announced. */
  start: null,
  /** Per-day date labels, e.g. { 1: "5 March", 2: "6 March", 3: "7 March" }. null = TBA. */
  dates: { 1: null, 2: null, 3: null },
  /** Timings below are carried over from the last edition and may change. */
  provisional: true,
  socials: [
    { label: "Instagram", href: "https://www.instagram.com/ambioratechfest" },
    { label: "LinkedIn", href: "https://www.linkedin.com/company/ambiora-techfest/" },
    { label: "X / Twitter", href: "https://x.com/ambiora_tech" }
  ],
  campuses: []
};

export const dayLabel = (d) => FEST.dates[d] || "Date TBA";

/* ── Live values from GET /api/fest ───────────────────────────────────────────────────────────────────────────
   FEST above is the static default (also the whole story when the build sets VITE_CATALOGUE_SOURCE=static).
   Otherwise the public festival info is fetched once at start-up and written over FEST in place, field by field:
   a field the backend has not set (null) keeps the default above. Components that call useFest() re-render
   when it arrives; the others pick the values up the next time they render. */
import { useSyncExternalStore } from "react";
import { publicGet } from "../lib/publicApi.js";

let version = 0;
const subs = new Set();
export const festState = { status: import.meta.env.VITE_CATALOGUE_SOURCE === "static" ? "static" : "loading" };
const bump = () => { version += 1; subs.forEach((f) => f()); };
export const useFest = () => { useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => version); return FEST; };

const fmtDate = (iso) => new Date(`${iso}T00:00:00+05:30`).toLocaleDateString("en-IN", { day: "numeric", month: "long", timeZone: "Asia/Kolkata" });

export function applyFest(f) {
  const set = (k, v) => { if (v != null && v !== "") FEST[k] = v; };
  // the UI prints name and a short year mark (’27) side by side, so keep the bare name and the 4-digit year
  set("name", typeof f.name === "string" ? f.name.replace(/\s*['’]\d{2}$/, "") : null);
  set("edition", typeof f.edition === "string" ? (f.edition.match(/\d{4}/) || [f.edition])[0] : null); set("theme", f.theme); set("tagline", f.tagline);
  set("formerly", f.former_name); set("host", f.host); set("city", f.city); set("email", f.email);
  if (f.socials?.length) FEST.socials = f.socials.map((s) => ({ label: s.label, href: s.url }));
  FEST.campuses = (f.campuses || []).map((c) => c.name);   // only ever from the backend (OD-14); never a built-in list
  FEST.start = f.start ? `${f.start}T00:00:00+05:30` : null;
  FEST.dates = Object.fromEntries((f.days || []).map((d) => [d.day, d.label || (d.date ? fmtDate(d.date) : null)]));
  FEST.dayCount = f.day_count || null;
  FEST.provisional = f.provisional !== false;
}

if (festState.status === "loading") {
  publicGet("/fest").then((b) => { applyFest(b.fest); festState.status = "live"; bump(); }, () => { festState.status = "unavailable"; bump(); });
}
