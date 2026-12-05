import { useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { TLink } from "../lib/app.jsx";
import { EVENTS, CATEGORIES, fmtSlot } from "../data/events.js";
import Art from "../components/Art.jsx";
import { pad2 } from "../components/misc.jsx";

/* Every event on one plain page: pick a kind or a day, then Explore (opens the event's own page in a new tab) or Register. */
export default function Events() {
  const [params, setParams] = useSearchParams();
  const cat = params.get("kind") || "All";
  const day = +(params.get("day") || 0);
  const set = (k, v) => { const p = new URLSearchParams(params); v ? p.set(k, v) : p.delete(k); setParams(p, { replace: true }); };
  const list = useMemo(() => EVENTS.filter((e) => (cat === "All" || e.category === cat) && (!day || e.slots.some((s) => s.day === day))), [cat, day]);
  const count = (c) => EVENTS.filter((e) => c === "All" || e.category === c).length;

  return (
    <div className="page ev-page">
      <header className="ev-head">
        <div>
          <h1>Events</h1>
          <p>Open an event for the details, or register straight away.</p>
        </div>
        <div className="ev-head__stats">
          <div><b>{EVENTS.length}</b><span>events</span></div>
          <div><b>3</b><span>days</span></div>
          <div><b>{new Set(EVENTS.map((e) => e.by).filter((b) => b !== "Techfiesta")).size}</b><span>clubs</span></div>
        </div>
      </header>

      <div className="ev-filters" role="toolbar" aria-label="Filter events">
        <div className="ev-pills" role="radiogroup" aria-label="Kind">
          {["All", ...CATEGORIES].map((c) => (
            <button key={c} role="radio" aria-checked={cat === c} className={`ev-pill ${cat === c ? "is-on" : ""}`} onClick={() => set("kind", c === "All" ? "" : c)}>
              {c}<span>{count(c)}</span>
            </button>
          ))}
        </div>
        <div className="ev-pills" role="radiogroup" aria-label="Day">
          {[0, 1, 2, 3].map((d) => (
            <button key={d} role="radio" aria-checked={day === d} className={`ev-pill ${day === d ? "is-on" : ""}`} onClick={() => set("day", d ? String(d) : "")}>{d ? `Day ${pad2(d)}` : "All days"}</button>
          ))}
        </div>
      </div>

      {list.length ? (
        <ul className="ev-grid">
          {list.map((e) => (
            <li key={e.slug} className="ev-card">
              <a className="ev-card__main" href={`/events/${e.slug}`} target="_blank" rel="noopener" aria-label={`${e.title}, opens in a new tab`}>
                <div className="ev-card__art"><Art k={e.art} /><p className="ev-card__fig">Fig. {e.no} · {e.pdx}</p></div>
                <div className="ev-card__body">
                  <p className="ev-card__kind">{e.category} · {e.by}</p>
                  <h2>{e.short || e.title}</h2>
                  <p className="ev-card__when">{e.slots.map((s) => `Day ${pad2(s.day)} · ${fmtSlot(s)}`).join("  ·  ")}</p>
                </div>
              </a>
              <div className="ev-card__actions">
                <a className="btn btn--ghost btn--sm" href={`/events/${e.slug}`} target="_blank" rel="noopener">Explore <i>↗</i></a>
                <TLink to={`/register?event=${e.slug}`} className="btn btn--solid btn--sm">Register</TLink>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <div className="ev-empty">
          <p>No events match that.</p>
          <button className="link" onClick={() => { set("kind", ""); set("day", ""); }}>Show all events</button>
        </div>
      )}
      <p className="ev-note">Dates are announced soon. Timings are carried over from the last edition and may change.</p>
    </div>
  );
}
