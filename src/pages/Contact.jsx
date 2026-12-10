import { useRef, useState } from "react";
import gsap from "gsap";
import { useWorldMode, TLink, reduceMotion } from "../lib/app.jsx";
import { useFest } from "../data/fest.js";
import { SplitTitle } from "../components/misc.jsx";
import { useFaq } from "../data/faq.js";


function Item({ q, a, i }) {
  const [open, setOpen] = useState(false);
  const body = useRef(null);
  const toggle = () => {
    const el = body.current, next = !open;
    setOpen(next);
    if (reduceMotion) { el.style.height = next ? "auto" : "0px"; return; }
    gsap.fromTo(el, { height: next ? 0 : el.offsetHeight }, { height: next ? "auto" : 0, duration: 0.45, ease: "power3.inOut" });
  };
  return (
    <div className={`faq__item ${open ? "is-open" : ""}`}>
      <h3><button aria-expanded={open} aria-controls={`faq-${i}`} onClick={toggle}><span className="mono">{i + 1}</span>{q}<i aria-hidden="true">+</i></button></h3>
      <div className="faq__body" id={`faq-${i}`} ref={body} role="region"><p style={{ whiteSpace: "pre-line" }}>{a}</p></div>
    </div>
  );
}

export default function Contact() {
  const FEST = useFest();
  useWorldMode({ type: "ambient", place: "broken", label: "Taken apart" });
  const faqState = useFaq();
  const FAQ = faqState.faq.map((f) => [f.q, f.a]);
  const [m, setM] = useState({ name: "", topic: "General", msg: "" });
  const mailto = `mailto:${FEST.email || ""}?subject=${encodeURIComponent(`[${m.topic}] from ${m.name || "a curious person"}`)}&body=${encodeURIComponent(m.msg)}`;
  return (
    <div className="page contact">
      <header className="page-head">
        <p className="mono eyebrow">Contact and FAQ</p>
        <SplitTitle text="Questions about Techfiesta" className="page-title" />
      </header>

      <section className="cpage" data-ui>
        <div className="cpage__top">
          {FEST.host && <figure className="cpage__photo">
            <img src="/campus-lg.webp" srcSet="/campus-sm.webp 900w, /campus-lg.webp 1600w" sizes="(max-width: 899px) 100vw, 60vw" width="1600" height="1199" decoding="async" alt="Aerial view of an NMIMS campus, with its red-roofed entrance and solar-panelled blocks" />
            <figcaption><b>{FEST.host}</b><span>{FEST.city}</span></figcaption>
          </figure>}
          <aside className="cpage__info">
            <div className="contact__card">
              <p className="mono eyebrow">Write to us</p>
              {FEST.email && <a className="contact__mail" href={`mailto:${FEST.email}`}>{FEST.email}</a>}
              <div className="mono contact__socials">{FEST.socials.map((x) => /^https:\/\//i.test(x.href) ? <a key={x.href} href={x.href} target="_blank" rel="noopener noreferrer">{x.label} ↗</a> : <span key={x.href}>{x.label}</span>)}</div>
            </div>
            <div className="contact__card">
              <p className="mono eyebrow">Find us</p>
              <p className="contact__place">{FEST.host || FEST.city ? <>{FEST.host}<br />{FEST.city}</> : "Venue to be announced"}</p>
              <TLink to="/schedule" className="link">See when to come →</TLink>
            </div>
          </aside>
        </div>

        <div className="cpage__bottom">
          <div className="faq">
            <p className="mono eyebrow">Frequently asked</p>
            {faqState.status === "loading" && <p role="status">Loading…</p>}
            {faqState.status === "error" && <p role="alert">The questions could not be loaded. Please try again later.</p>}
            {faqState.status === "ready" && !FAQ.length && <p>No questions have been published yet.</p>}
            {FAQ.map(([q, a], i) => <Item key={q + i} q={q} a={a} i={i} />)}
          </div>
          <form className="contact__form" onSubmit={(e) => { e.preventDefault(); location.href = mailto; }}>
            <p className="mono eyebrow">Or start an email here</p>
            <label className="field"><span>Your name</span><input value={m.name} onChange={(e) => setM({ ...m, name: e.target.value })} autoComplete="name" /></label>
            <label className="field"><span>About</span><select value={m.topic} onChange={(e) => setM({ ...m, topic: e.target.value })}>{["General", "Events", "Registration", "Sponsorship", "Volunteering"].map((t) => <option key={t}>{t}</option>)}</select></label>
            <label className="field"><span>Message</span><textarea rows={5} value={m.msg} onChange={(e) => setM({ ...m, msg: e.target.value })} /></label>
            <button className="btn btn--solid mono" type="submit" disabled={!FEST.email}>Open in my mail app →</button>
            <p className="mono tiny">This opens your own email app with the message filled in.</p>
          </form>
        </div>
      </section>
    </div>
  );
}
