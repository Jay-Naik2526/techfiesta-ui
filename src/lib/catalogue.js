import { useCallback, useEffect, useState } from "react";
import { EVENTS as STATIC_EVENTS, CATEGORIES as STATIC_CATEGORIES, artFor } from "../data/events.js";
import { publicGet, publicGetAll, PublicApiError } from "./publicApi.js";

/* Where the event catalogue comes from.
     default                          → the backend: GET /api/events and GET /api/events/:slug (never faked on failure)
     VITE_CATALOGUE_SOURCE=static     → src/data/events.js (the confirmed names only), for a frontend-only preview */
export const STATIC_MODE = import.meta.env.VITE_CATALOGUE_SOURCE === "static";
export const LOAD_ERROR = "Events could not be loaded. Please try again.";

/* Turn a backend event object into the shape the pages use. The backend fills unconfirmed fields with defaults
   (solo, free, unlimited, no window), so team size, fee, capacity and mode are only presented as facts once the event
   has a registration window; before that they are null and the page shows "Details to be announced". */
export function normalizeEvent(raw, i = 0) {
  const windowSet = !!(raw.registration_opens_at || raw.registration_closes_at);
  const slots = (raw.slots || []).map((s) => ({ day: s.day, date: s.date, start: s.start, end: s.end, venue: s.venue, note: s.note }));
  const team = windowSet && raw.participation_mode === "TEAM" ? [raw.min_team_size, raw.max_team_size] : null;
  return {
    id: raw.id, slug: raw.slug, title: raw.title, category: raw.category || null,
    by: raw.organising_club || null, desc: raw.description || null,
    slots: slots.length ? slots : null,
    registrationWindow: windowSet, registrationOpen: !!raw.registration_open, registrationState: raw.registration_state,
    opensAt: raw.registration_opens_at || null, closesAt: raw.registration_closes_at || null,
    participation: windowSet ? raw.participation_mode : null,
    team,
    fee: windowSet ? { type: raw.fee_type, paise: raw.fee_amount } : null,
    capacity: windowSet ? { limit: raw.capacity, remaining: raw.places_remaining } : null,
    eligibility: raw.eligibility || null,
    parentExhibit: raw.parent_exhibit || null,
    index: i, no: String(i + 1), art: artFor(raw.category)
  };
}

/* Order categories: the known ones first (in their usual order), then any new ones in the order they appear. */
export function categoriesOf(events) {
  const seen = [...new Set(events.map((e) => e.category).filter(Boolean))];
  return [...STATIC_CATEGORIES.filter((c) => seen.includes(c)), ...seen.filter((c) => !STATIC_CATEGORIES.includes(c))];
}
const byCategoryThenOrder = (events) => {
  const cats = categoriesOf(events);
  return [...events].sort((a, b) => (cats.indexOf(a.category) + 1 || 99) - (cats.indexOf(b.category) + 1 || 99) || a.index - b.index);
};

let cache = null, inflight = null;
function fetchCatalogue() {
  if (cache) return Promise.resolve(cache);
  inflight ||= publicGetAll("/events").then((body) => {
    const events = byCategoryThenOrder(body.results.map(normalizeEvent)).map((e, i) => ({ ...e, index: i, no: String(i + 1) }));
    cache = events; return events;
  }).finally(() => { inflight = null; });
  return inflight;
}

/* { status: "loading" | "ready" | "error", events, categories, error, reload } */
export function useCatalogue() {
  const [state, setState] = useState(() => STATIC_MODE ? { status: "ready", events: STATIC_EVENTS } : cache ? { status: "ready", events: cache } : { status: "loading", events: [] });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (STATIC_MODE) return;
    let live = true;
    if (!cache) setState({ status: "loading", events: [] });
    fetchCatalogue().then((events) => live && setState({ status: "ready", events }), (error) => live && setState({ status: "error", events: [], error }));
    return () => { live = false; };
  }, [tick]);
  const reload = useCallback(() => { cache = null; setTick((n) => n + 1); }, []);
  return { ...state, categories: categoriesOf(state.events), reload };
}

/* One event for its own page. In API mode: GET /api/events/:slug (a retired slug answers with the event under its
   current slug). status "missing" = 404. */
export function useEvent(slug) {
  const [state, setState] = useState(() => STATIC_MODE ? staticOne(slug) : { status: "loading" });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (STATIC_MODE) { setState(staticOne(slug)); return; }
    const ctl = new AbortController(); let live = true;
    setState({ status: "loading" });
    publicGet(`/events/${encodeURIComponent(slug)}`, { signal: ctl.signal }).then(
      (body) => live && setState({ status: "ready", event: normalizeEvent(body.event, cache?.find((e) => e.slug === body.event.slug)?.index ?? 0) }),
      (error) => live && !ctl.signal.aborted && setState(error instanceof PublicApiError && error.status === 404 ? { status: "missing" } : { status: "error", error })
    );
    return () => { live = false; ctl.abort(); };
  }, [slug, tick]);
  return { ...state, reload: useCallback(() => setTick((n) => n + 1), []) };
}
const staticOne = (slug) => { const event = STATIC_EVENTS.find((e) => e.slug === slug); return event ? { status: "ready", event } : { status: "missing" }; };

export const slotsOf = (e) => e.slots || [];
export const fmtFee = (fee) => fee.type === "FREE" ? "Free" : `₹${(fee.paise / 100).toLocaleString("en-IN")}`;
