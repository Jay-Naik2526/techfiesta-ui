import { useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { TLink } from "../lib/app.jsx";
import { TBA, fmtSlot } from "../data/events.js";
import { useCatalogue, slotsOf, LOAD_ERROR, STATIC_MODE } from "../lib/catalogue.js";
import { useSaved, toggleSaved, clearSaved, clashes } from "../lib/mylist.js";
import { useFest } from "../data/fest.js";
import Art from "../components/Art.jsx";
import { pad2 } from "../components/misc.jsx";

/* Every event on one plain page, grouped by category: search, pick a category, (a day or a club once those are known),
   save the ones you like, then Explore (opens the event's own page in a new tab) or see the registration status.
   The list comes from GET /api/events; nothing is shown from a made-up list if that fails. */
export default function Events() {
  const { status, events, categories, reload } = useCatalogue();
  const FEST = useFest();
  const [params, setParams] = useSearchParams();
  const cat = params.get("kind") || "All";
  const day = +(params.get("day") || 0);
  const club = params.get("club") || "";
  const q = (params.get("q") || "").trim().toLowerCase();
  const saved = useSaved();
  const set = (k, v) => { const p = new URLSearchParams(params); v ? p.set(k, v) : p.delete(k); setParams(p, { replace: true }); };

  const clubs = useMemo(() => [...new Set(events.map((e) => e.by).filter(Boolean))].sort(), [events]);
  const days = useMemo(() => [...new Set(events.flatMap((e) => slotsOf(e).map((s) => s.day)))].sort((a, b) => a - b), [events]);
  const list = useMemo(() => events.filter((e) =>
    (cat === "All" || e.category === cat) && (!day || slotsOf(e).some((s) => s.day === day)) && (!club || e.by === club) &&
    (!q || `${e.title} ${e.category || ""} ${e.by || ""}`.toLowerCase().includes(q))), [events, cat, day, club, q]);
  const count = (c) => events.filter((e) => c === "All" || e.category === c).length;
  const filtered = cat !== "All" || day || club || q;
  const groups = useMemo(() => [...categories, null].map((c) => ({ c, items: list.filter((e) => (e.category || null) === c) })).filter((g) => g.items.length), [categories, list]);
  const mine = useMemo(() => saved.map((s) => events.find((e) => e.slug === s)).filter(Boolean), [saved, events]);
  const clash = useMemo(() => clashes(mine.map((e) => e.slug), events), [mine, events]);

  return (
    <div className="page ev-page">
      <header className="ev-head">
        <div>
          <h1>Events</h1>
          <p>Open an event for the details. More events will be added as they are confirmed.</p>
        </div>
        {status === "ready" && events.length > 0 && (
          <div className="ev-head__stats">
            <div><b>{events.length}</b><span>events</span></div>
            <div><b>{categories.length}</b><span>categories</span></div>
            {FEST.dayCount ? <div><b>{FEST.dayCount}</b><span>days</span></div> : null}
            {clubs.length > 0 && <div><b>{clubs.length}</b><span>clubs</span></div>}
          </div>
        )}
      </header>

      {status === "loading" && <div className="ev-empty" role="status"><p>Loading events…</p></div>}
      {status === "error" && (
        <div className="ev-empty" role="alert">
          <p>{LOAD_ERROR}</p>
          <button className="btn btn--solid btn--sm" onClick={reload}>Try again</button>
        </div>
      )}
      {status === "ready" && events.length === 0 && <div className="ev-empty"><p>No events have been announced yet. Please check back soon.</p></div>}

      {status === "ready" && events.length > 0 && (
        <>
          <div className="ev-filters" role="toolbar" aria-label="Filter events">
            <div className="ev-find">
              <input type="search" value={params.get("q") || ""} onChange={(e) => set("q", e.target.value)} placeholder="Search events" aria-label="Search events" />
              {clubs.length > 0 && (
                <select value={club} onChange={(e) => set("club", e.target.value)} aria-label="Club">
                  <option value="">All clubs</option>
                  {clubs.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              )}
            </div>
            <div className="ev-pills" role="radiogroup" aria-label="Category">
              {["All", ...categories].map((c) => (
                <button key={c} role="radio" aria-checked={cat === c} className={`ev-pill ${cat === c ? "is-on" : ""}`} onClick={() => set("kind", c === "All" ? "" : c)}>
                  {c}<span>{count(c)}</span>
                </button>
              ))}
            </div>
            {days.length > 0 && (
              <div className="ev-pills" role="radiogroup" aria-label="Day">
                {[0, ...days].map((d) => (
                  <button key={d} role="radio" aria-checked={day === d} className={`ev-pill ${day === d ? "is-on" : ""}`} onClick={() => set("day", d ? String(d) : "")}>{d ? `Day ${pad2(d)}` : "All days"}</button>
                ))}
              </div>
            )}
          </div>

          {mine.length > 0 && (
            <section className="ev-mine" aria-label="Saved events">
              <div className="ev-mine__head">
                <h2>Saved events <span>{mine.length}</span></h2>
                <button className="link" onClick={clearSaved}>Clear</button>
              </div>
              <ul>
                {mine.map((e) => (
                  <li key={e.slug} className={clash.has(e.slug) ? "is-clash" : ""}>
                    <b>{e.title}</b>
                    <span>{slotsOf(e)[0] ? `Day ${pad2(slotsOf(e)[0].day)} · ${fmtSlot(slotsOf(e)[0])}` : TBA}</span>
                    {clash.has(e.slug) && <em>Clashes with another saved event</em>}
                    <button aria-label={`Remove ${e.title}`} onClick={() => toggleSaved(e.slug)}>×</button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {groups.length ? groups.map(({ c, items }) => (
            <section key={c || "other"} aria-label={c || "Other events"}>
              <h2 className="ev-group" style={{ margin: "32px 0 12px" }}>{c || "Other events"}</h2>
              <ul className="ev-grid">
                {items.map((e) => (
                  <li key={e.slug} className="ev-card">
                    <button className={`ev-card__save ${saved.includes(e.slug) ? "is-on" : ""}`} aria-pressed={saved.includes(e.slug)} aria-label={saved.includes(e.slug) ? `Remove ${e.title} from saved events` : `Save ${e.title}`} onClick={() => toggleSaved(e.slug)}>
                      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9 6.8 19.7l1-5.9L3.5 9.7l5.9-.8z" /></svg>
                    </button>
                    <a className="ev-card__main" href={`/events/${e.slug}`} target="_blank" rel="noopener" aria-label={`${e.title}, opens in a new tab`}>
                      <div className="ev-card__art"><Art k={e.art} /><p className="ev-card__fig">Fig. {e.no}</p></div>
                      <div className="ev-card__body">
                        <p className="ev-card__kind">{e.category || "Event"}{e.by ? ` · ${e.by}` : ""}</p>
                        <h2>{e.title}</h2>
                        <p className="ev-card__when">{slotsOf(e).length ? slotsOf(e).map((s) => `Day ${pad2(s.day)} · ${fmtSlot(s)}`).join("  ·  ") : TBA}</p>
                      </div>
                    </a>
                    <div className="ev-card__actions">
                      <a className="btn btn--ghost btn--sm" href={`/events/${e.slug}`} target="_blank" rel="noopener">Explore <i>↗</i></a>
                      <TLink to={`/register?event=${encodeURIComponent(e.slug)}`} className="btn btn--solid btn--sm">Registration</TLink>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )) : (
            <div className="ev-empty">
              <p>No events match that.</p>
              <button className="link" onClick={() => setParams({}, { replace: true })}>Show all events</button>
            </div>
          )}
          {filtered && list.length > 0 && <p className="ev-note">Showing {list.length} of {events.length} events.</p>}
          <p className="ev-note">Dates, venues and other details will be announced soon.{STATIC_MODE ? " (Preview build: this list is the confirmed event names only.)" : ""}</p>
        </>
      )}
    </div>
  );
}
