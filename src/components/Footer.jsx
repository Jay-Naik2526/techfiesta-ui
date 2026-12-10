import { TLink, useApp } from "../lib/app.jsx";
import { useFest } from "../data/fest.js";

const HTTPS = /^https:\/\//i;

export default function Footer() {
  const FEST = useFest();
  const { lenis } = useApp();
  return (
    <footer className="footer">
      <div className="footer__cols">
        <div>
          <p className="footer__brand">{FEST.name} ’{FEST.edition.slice(2)}</p>
          {(FEST.tagline || FEST.host || FEST.city) && <p className="footer__line">{[FEST.tagline, [FEST.host, FEST.city].filter(Boolean).join(", ")].filter(Boolean).join(". ")}.</p>}
          {FEST.email && <a className="footer__mail" href={`mailto:${FEST.email}`}>{FEST.email}</a>}
        </div>
        <div className="footer__links">
          <p>Explore</p>
          <TLink to="/events">Events</TLink><TLink to="/schedule">Schedule</TLink><TLink to="/register">Register</TLink><TLink to="/about">About</TLink><TLink to="/sponsors">Sponsors</TLink><TLink to="/contact">Contact</TLink>
        </div>
        <div className="footer__links">
          <p>Follow</p>
          {FEST.socials.map((s) => HTTPS.test(s.href) ? <a key={s.href} href={s.href} target="_blank" rel="noopener noreferrer">{s.label} ↗</a> : <span key={s.href}>{s.label}</span>)}
        </div>
      </div>
      <div className="footer__bottom">
        {import.meta.env.DEV && <span>Demonstration environment: sponsors, FAQ and contact details shown here are sample data.</span>}
        <span>© {FEST.edition} {FEST.name}, formerly {FEST.formerly}. Background photos from Unsplash.</span>
        <button className="footer__top" onClick={() => lenis.scrollTo(0, { duration: 1.2 })}>Back to top ↑</button>
      </div>
    </footer>
  );
}
