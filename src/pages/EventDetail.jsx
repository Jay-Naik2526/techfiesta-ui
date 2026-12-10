import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { TLink } from "../lib/app.jsx";
import { TBA, fmtSlot } from "../data/events.js";
import { useEvent, useCatalogue, slotsOf, fmtFee, LOAD_ERROR } from "../lib/catalogue.js";
import { useFest, dayLabel } from "../data/fest.js";
import LiveArt from "../components/LiveArt.jsx";
import { pad2 } from "../components/misc.jsx";
import NotFound from "./NotFound.jsx";

/* A calendar file only when the backend has given real dates for the slots. */
function icsFor(e, FEST) {
  const slots = slotsOf(e).filter((s) => s.date && s.start);
  if (!slots.length) return null;
  const stamp = (d) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Techfiesta//EN"];
  slots.forEach((s, k) => {
    const st = new Date(`${s.date}T${s.start}:00+05:30`);
    const en = s.end ? new Date(`${s.date}T${s.end}:00+05:30`) : new Date(st.getTime() + 3 * 36e5);
    lines.push("BEGIN:VEVENT", `UID:${e.slug}-${k}@techfiesta`, `DTSTAMP:${stamp(new Date())}`, `DTSTART:${stamp(st)}`, `DTEND:${stamp(en)}`, `SUMMARY:${e.title} — ${FEST.name}`, `LOCATION:${s.venue || FEST.host || ""}`, "END:VEVENT");
  });
  lines.push("END:VCALENDAR");
  return URL.createObjectURL(new Blob([lines.join("\r\n")], { type: "text/calendar" }));
}

const TABS = [["about", "About"], ["schedule", "Schedule"], ["know", "Good to know"]];

/* The event description is Markdown SOURCE from the Admin Portal. It is shown as plain text (paragraphs), never as HTML. */
const Paragraphs = ({ text }) => text.split(/\n{2,}/).map((p, i) => <p key={i} style={{ whiteSpace: "pre-line" }}>{p}</p>);

/* One event, on its own page (opened in a new tab). Key facts first, details under tabs. */
export default function EventDetail() {
  const { slug } = useParams();
  const st = useEvent(slug);
  const FEST = useFest();
  const all = useCatalogue();
  const [tab, setTab] = useState("about");
  const e = st.event;
  useEffect(() => { setTab("about"); if (e) document.title = `${e.title} — Techfiesta ’${FEST.edition.slice(2)}`; }, [slug, e?.title]); // eslint-disable-line react-hooks/exhaustive-deps

  if (st.status === "loading") return <div className="page evp" role="status"><p>Loading the event…</p></div>;
  if (st.status === "error") return (
    <div className="page evp" role="alert">
      <TLink to="/events" className="evp__back">← All events</TLink>
      <p>{LOAD_ERROR}</p>
      <button className="btn btn--solid btn--sm" onClick={st.reload}>Try again</button>
    </div>
  );
  if (st.status === "missing") return <NotFound />;

  const slots = slotsOf(e);
  const first = slots[0];
  const list = all.status === "ready" ? all.events : [];
  const at = list.findIndex((x) => x.slug === e.slug);
  const prev = at >= 0 && list.length > 1 ? list[(at - 1 + list.length) % list.length] : null;
  const next = at >= 0 && list.length > 1 ? list[(at + 1) % list.length] : null;
  const ics = icsFor(e, FEST);
  const venues = [...new Set(slots.map((s) => s.venue).filter(Boolean))];
  const ask = `mailto:${FEST.email}?subject=${encodeURIComponent(`Question about ${e.title}`)}`;
  const elig = e.registrationWindow ? e.eligibility : null;   // the backend's default eligibility is not a fact before a registration window exists
  const TYPE = { NMIMS: "NMIMS students", EXTERNAL: "External participants" };
  const eligText = elig && [elig.participant_types?.length && elig.participant_types.map((t) => TYPE[t] || t).join(", "), elig.years?.length && `Year ${elig.years.join(", ")}`, elig.programmes?.length && elig.programmes.join(", "), elig.campuses?.length && elig.campuses.join(", ")].filter(Boolean).join(" · ");

  return (
    <div className="page evp" key={slug}>
      <TLink to="/events" className="evp__back">← All events</TLink>

      <div className="evp__grid">
        <article className="evp__main">
          <header className="evp__head">
            <p className="evp__kind">{e.category || "Event"}{e.by ? ` · ${e.by}` : ""}</p>
            <h1>{e.title}</h1>
            <TLink to={`/register?event=${encodeURIComponent(e.slug)}`} className="btn btn--solid evp__reg-m">Registration status</TLink>
          </header>

          <dl className="evp__facts">
            <div><dt>When</dt><dd>{first ? `Day ${pad2(first.day)} · ${fmtSlot(first)}${slots.length > 1 ? ` +${slots.length - 1} more` : ""}` : TBA}</dd></div>
            <div><dt>Team</dt><dd>{e.team ? `${e.team[0]}–${e.team[1]} per team` : e.participation === "SOLO" ? "Individual" : TBA}</dd></div>
            <div><dt>Where</dt><dd>{venues.length ? venues.join(", ") : TBA}</dd></div>
            {e.fee && <div><dt>Entry fee</dt><dd>{fmtFee(e.fee)}</dd></div>}
            {e.capacity?.limit != null && <div><dt>Places</dt><dd>{e.capacity.remaining === 0 ? "Full" : `${e.capacity.remaining} of ${e.capacity.limit} left`}</dd></div>}
            <div><dt>Open to</dt><dd>{eligText || TBA}</dd></div>
          </dl>

          <div className="evp__tabs" role="tablist" aria-label="Event details">
            {TABS.map(([k, label]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? "is-on" : ""} onClick={() => setTab(k)}>{label}</button>)}
          </div>

          <div className="evp__panel" role="tabpanel">
            {tab === "about" && (e.desc ? <Paragraphs text={e.desc} /> : <p>{TBA}.</p>)}
            {tab === "schedule" && (slots.length ? (
              <ul className="evp__slots">
                {slots.map((s, k) => (
                  <li key={k}><b>Day {pad2(s.day)}</b><span>{s.date ? new Date(`${s.date}T00:00:00+05:30`).toLocaleDateString("en-IN", { day: "numeric", month: "long", timeZone: "Asia/Kolkata" }) : dayLabel(s.day)}</span><span>{fmtSlot(s)}{s.venue ? ` · ${s.venue}` : ""}</span></li>
                ))}
              </ul>
            ) : <p>{TBA}. The schedule will be announced.</p>)}
            {tab === "know" && (
              <ul className="evp__list">
                <li>Rules, rounds and prizes: {TBA.toLowerCase()}.</li>
                <li>{e.registrationWindow && e.opensAt ? `Registration opens ${new Date(e.opensAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}.` : "Registration is not open yet."}</li>
              </ul>
            )}
          </div>
        </article>

        <aside className="evp__side">
          <LiveArt k={e.art} caption={`Fig. ${e.no}`} />
          <TLink to={`/register?event=${encodeURIComponent(e.slug)}`} className="btn btn--solid btn--block">Registration status</TLink>
          {ics ? <a className="btn btn--ghost btn--block" href={ics} download={`${e.slug}.ics`}>Add to calendar</a> : <span className="btn btn--ghost btn--block btn--off" title="Dates not announced yet">Calendar · dates TBA</span>}
          {FEST.email ? <a className="btn btn--ghost btn--block" href={ask}>Ask a question</a> : <TLink to="/contact" className="btn btn--ghost btn--block">Ask a question</TLink>}
        </aside>
      </div>

      <div className="evp__contact">
        <span>Questions about this event?</span>
        {FEST.email ? <a href={`mailto:${FEST.email}`}>{FEST.email}</a> : <TLink to="/contact">Contact</TLink>}
      </div>

      {prev && next && (
        <nav className="evp__pager" aria-label="Other events">
          <TLink to={`/events/${prev.slug}`} curtain={false}><small>← Previous</small><b>{prev.title}</b></TLink>
          <TLink to={`/events/${next.slug}`} curtain={false}><small>Next →</small><b>{next.title}</b></TLink>
        </nav>
      )}
    </div>
  );
}
