import { useMemo, useSyncExternalStore } from "react";
import { EVENTS, toMin } from "../data/events.js";

/* The visitor's saved events, kept in localStorage. Pure client state: no account needed.
   The list holds slugs only. Which of them still exist is decided by whoever shows them, against the live catalogue. */
const KEY = "tf-mylist";
let list = (() => { try { const v = JSON.parse(localStorage.getItem(KEY) || "[]"); return Array.isArray(v) ? v.filter((s) => typeof s === "string") : []; } catch { return []; } })();
const subs = new Set();
const emit = () => { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* storage off: list lasts for this visit */ } subs.forEach((f) => f()); };

export const useSaved = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => list);
/* For code that resolves slugs against the static EVENTS file (Profile): only saved events whose times are known there.
   None of the confirmed TechFiesta'27 events has times yet, so this is empty until they do. */
export const useMyList = () => { const l = useSaved(); return useMemo(() => l.filter((s) => EVENTS.some((e) => e.slug === s && e.slots?.length)), [l]); };
export const toggleSaved = (slug) => { list = list.includes(slug) ? list.filter((s) => s !== slug) : [...list, slug]; emit(); };
export const clearSaved = () => { list = []; emit(); };

/* saved events whose timings overlap on the same day (an event with no end time is assumed to run 3 hours).
   `events` is the catalogue to look the slugs up in; events without times never clash. */
export function clashes(slugs, events = EVENTS) {
  const slots = slugs.flatMap((s) => (events.find((e) => e.slug === s)?.slots || []).map((t) => ({ s, day: t.day, a: toMin(t.start), b: t.end ? toMin(t.end) : toMin(t.start) + 180 })));
  const out = new Set();
  slots.forEach((x, i) => slots.slice(i + 1).forEach((y) => { if (x.s !== y.s && x.day === y.day && x.a < y.b && y.a < x.b) { out.add(x.s); out.add(y.s); } }));
  return out;
}
