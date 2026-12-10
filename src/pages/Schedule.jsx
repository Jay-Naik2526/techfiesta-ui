import { useEffect, useLayoutEffect, useRef, useState } from "react";
import gsap from "gsap";
import { TLink, useWorldMode, reduceMotion } from "../lib/app.jsx";
import { fmtSlot, toMin } from "../data/events.js";
import { STATIC_MODE } from "../lib/catalogue.js";
import { publicGet } from "../lib/publicApi.js";
import { useFest, dayLabel } from "../data/fest.js";
import { SplitTitle, pad2 } from "../components/misc.jsx";

/* GET /api/schedule → {provisional, days:[{day,label,date,slots:[{start,end,venue,note,event:{slug,title,category}}]}]}.
   Nothing is invented: with no slots the page says the schedule will be announced. */
const kClass = (category) => (category === "E-Sports Events" ? "k-gaming" : "");   // reuses Team A's existing bar colours
const NO_SCHEDULE = { provisional: true, days: [] };

function useSchedule() {
  const [st, setSt] = useState(STATIC_MODE ? { status: "ready", data: NO_SCHEDULE } : { status: "loading" });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (STATIC_MODE) return;
    const ctl = new AbortController(); let live = true;
    setSt({ status: "loading" });
    publicGet("/schedule", { signal: ctl.signal }).then((b) => live && setSt({ status: "ready", data: b }), (error) => live && !ctl.signal.aborted && setSt({ status: "error", error }));
    return () => { live = false; ctl.abort(); };
  }, [tick]);
  return { ...st, reload: () => setTick((n) => n + 1) };
}

export default function Schedule() {
  useWorldMode({ type: "ambient", place: "pit", label: "The pit" });
  const FEST = useFest();
  const sched = useSchedule();
  if (sched.status === "loading") return <div className="page schedule"><header className="page-head"><p className="mono eyebrow">Schedule</p><SplitTitle text="Hour by hour, once announced" className="page-title" /><p className="page-lead" role="status">Loading the schedule…</p></header></div>;
  if (sched.status === "error") return <div className="page schedule"><header className="page-head"><p className="mono eyebrow">Schedule</p><SplitTitle text="Hour by hour, once announced" className="page-title" /><p className="page-lead" role="alert">The schedule could not be loaded. Please try again.</p><div><button className="btn btn--solid mono" onClick={sched.reload}>Try again</button></div></header></div>;
  const days = sched.data.days.filter((d) => d.slots.length);
  if (!days.length) return (
    <div className="page schedule">
      <header className="page-head">
        <p className="mono eyebrow">Schedule</p>
        <SplitTitle text="The schedule will be announced" className="page-title" />
        <p className="page-lead">Timings and venues are not confirmed yet. {FEST.name} ’{FEST.edition.slice(2)} events are listed on the events page.</p>
        <div><TLink to="/events" className="btn btn--solid mono">See the events</TLink></div>
      </header>
    </div>
  );
  return <ScheduleBoard days={sched.data.days} provisional={sched.data.provisional} FEST={FEST} />;
}

function ScheduleBoard({ days: allDays, provisional, FEST }) {
  const DAYS = allDays.map((d) => d.day);
  const slotsOfDay = (d) => allDays.find((x) => x.day === d)?.slots || [];
  const all = allDays.flatMap((d) => d.slots);
  const START = Math.floor(Math.min(...all.map((s) => toMin(s.start))) / 60) * 60;
  const END = Math.max(START + 4 * 60, Math.ceil(Math.max(...all.map((s) => (s.end ? toMin(s.end) : toMin(s.start) + 60))) / 60) * 60), SPAN = END - START;
  const HOURS = Array.from({ length: (END - START) / 60 + 1 }, (_, i) => START / 60 + i);
  const rowsFor = (day) => slotsOfDay(day).map((s) => ({ e: s.event, s })).sort((a, b) => toMin(a.s.start) - toMin(b.s.start));
  const labelOf = (d) => allDays.find((x) => x.day === d)?.label || dayLabel(d);
  const [day, setDay] = useState(DAYS[0]);
  const [view, setView] = useState(() => (innerWidth < 900 ? "list" : "timeline"));
  const tabs = useRef(null), ind = useRef(null), body = useRef(null), strip = useRef(null);
  const dayRef = useRef(day), lock = useRef(0);
  dayRef.current = day;

  const rows = rowsFor(day);

  // the timeline holds all three days side by side; scrolling it sideways moves between them
  const panelLeft = (d) => strip.current?.children[DAYS.indexOf(d)]?.offsetLeft ?? 0;
  const goDay = (d, instant) => {
    setDay(d);
    if (view !== "timeline" || !strip.current) return;
    lock.current = Date.now() + (instant || reduceMotion ? 50 : 700);
    strip.current.scrollTo({ left: panelLeft(d), behavior: instant || reduceMotion ? "auto" : "smooth" });
  };
  const onStripScroll = () => {
    const el = strip.current;
    if (!el || Date.now() < lock.current) return;
    let d = DAYS[0];
    [...el.children].forEach((c, i) => { if (c.offsetLeft - el.scrollLeft <= el.clientWidth / 2) d = DAYS[i]; });
    if (d !== dayRef.current) setDay(d);
  };

  useLayoutEffect(() => { if (view === "timeline" && strip.current) strip.current.scrollLeft = panelLeft(dayRef.current); }, [view]);

  // a mouse wheel over the timeline steps one day at a time; past the first or last day the page scrolls as usual
  useEffect(() => {
    const el = strip.current;
    if (view !== "timeline" || !el) return;
    let acc = 0, last = 0, held = false;
    const onWheel = (ev) => {
      if (ev.ctrlKey || Math.abs(ev.deltaX) >= Math.abs(ev.deltaY)) return;   // pinch, or a sideways swipe the browser already handles
      const now = performance.now(), gap = now - last;
      last = now;
      if (held) { if (gap < 250) { ev.preventDefault(); return; } held = false; }
      if (gap > 250) acc = 0;
      const dir = Math.sign(ev.deltaY), d = dayRef.current;
      if ((dir < 0 && d === DAYS[0]) || (dir > 0 && d === DAYS[DAYS.length - 1])) return;
      ev.preventDefault();
      acc += ev.deltaY * (ev.deltaMode === 1 ? 40 : 1);
      if (Math.abs(acc) < 40) return;
      acc = 0; held = true;
      goDay(DAYS[DAYS.indexOf(d) + dir]);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [view]);

  useEffect(() => {
    const btn = tabs.current.querySelector(".is-on");
    if (btn) gsap.to(ind.current, { x: btn.offsetLeft, width: btn.offsetWidth, duration: reduceMotion ? 0 : 0.5, ease: "expo.out" });
  }, [day, view]);

  useEffect(() => {
    if (!reduceMotion && body.current) gsap.fromTo(body.current.querySelectorAll(".tl__row, .ls__row"), { opacity: 0, x: -30 }, { opacity: 1, x: 0, duration: 0.8, ease: "expo.out", stagger: 0.05 });
  }, [view, view === "list" ? day : 0]);

  return (
    <div className="page schedule">
      <header className="page-head">
        <p className="mono eyebrow">Schedule · {provisional ? "provisional" : "final"}</p>
        <SplitTitle text="Hour by hour, once announced" className="page-title" />
        <p className="page-lead">{provisional ? "Timings are provisional and will be confirmed." : "Every event, hour by hour."}</p>
      </header>

      <div className="sched" data-ui>
        <div className="sched__bar">
          <div className="tabs" ref={tabs} role="tablist" aria-label="Day">
            <span className="tabs__ind" ref={ind} aria-hidden="true" />
            {DAYS.map((d) => (
              <button key={d} role="tab" aria-selected={day === d} className={day === d ? "is-on" : ""} onClick={() => goDay(d)}>
                <b>Day {pad2(d)}</b><span className="mono">{labelOf(d)}</span>
              </button>
            ))}
          </div>
          <div className="seg seg--light" role="radiogroup" aria-label="View">
            {["timeline", "list"].map((v) => <button key={v} role="radio" aria-checked={view === v} className={view === v ? "is-on" : ""} onClick={() => setView(v)}>{v === "timeline" ? "Timeline" : "List"}</button>)}
          </div>
        </div>

        <div ref={body} key={view === "timeline" ? "timeline" : `${day}-list`}>
          {view === "timeline" ? (
            <div className="tl-strip" ref={strip} onScroll={onStripScroll} data-lenis-prevent>
              {DAYS.map((d) => (
            <section className="tl-day" key={d} aria-label={`Day ${d}`}>
            <p className="tl-day__name mono">Day {pad2(d)} · {labelOf(d)}</p>
            <div className="tl" role="table" aria-label={`Day ${d} timeline`}>
              <div className="tl__axis" aria-hidden="true">
                {HOURS.map((h) => <span key={h} style={{ left: `${((h * 60 - START) / SPAN) * 100}%` }} className="mono">{h > 12 ? h - 12 : h}{h >= 12 ? "pm" : "am"}</span>)}
              </div>
              {rowsFor(d).map(({ e, s }, n) => {
                const a = toMin(s.start), b = s.end ? toMin(s.end) : END;
                const left = ((a - START) / SPAN) * 100, width = ((Math.min(b, END) - a) / SPAN) * 100;
                return (
                  <div className="tl__row" key={e.slug + s.start + n} role="row">
                    <div className="tl__lane" aria-hidden="true">{HOURS.map((h) => <i key={h} style={{ left: `${((h * 60 - START) / SPAN) * 100}%` }} />)}</div>
                    <TLink to={`/events/${e.slug}`} className={`tl__bar ${s.end ? "" : "is-open"} ${kClass(e.category)}`} style={{ left: `${left}%`, width: `${width}%` }} data-cursor="Open" role="cell">
                      <b>{e.title}</b>
                      <span className="mono">{fmtSlot(s)}{s.venue ? ` · ${s.venue}` : ""}</span>
                    </TLink>
                  </div>
                );
              })}
            </div>
            </section>
              ))}
            </div>
          ) : (
            <ol className="ls">
              {rows.map(({ e, s }, n) => (
                <li key={e.slug + s.start + n}>
                  <TLink to={`/events/${e.slug}`} className="ls__row" data-cursor="Open">
                    <span className="ls__t mono">{fmtSlot(s)}</span>
                    <span className="ls__name">{e.title}</span>
                    <span className="ls__pdx mono">{s.venue || e.category}</span>
                    <span className="ls__by mono">{s.venue ? e.category : ""}</span>
                    <span className="ls__go" aria-hidden="true">→</span>
                  </TLink>
                </li>
              ))}
            </ol>
          )}
        </div>
        <div className="legend mono" aria-hidden="true">{[...new Set(all.map((s) => s.event.category).filter(Boolean))].map((k) => <span key={k} className={kClass(k)}><i />{k}</span>)}<span><i className="open" />No end time announced</span></div>
      </div>
    </div>
  );
}
