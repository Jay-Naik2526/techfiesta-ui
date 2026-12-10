import { useEffect, useState } from "react";
import { useWorldMode } from "../lib/app.jsx";
import { useFest } from "../data/fest.js";
import { useCatalogue, STATIC_MODE } from "../lib/catalogue.js";
import { publicGet } from "../lib/publicApi.js";
import { Reveal, SplitTitle } from "../components/misc.jsx";

/* Partnership page. The partnership tiers below are a starting structure for the team to fill in (static text).
   The partner logo wall comes from GET /api/sponsors (active sponsors, in the Admin's order); empty slots show until one signs. */
const TIERS = [
  { name: "Title partner", note: "One brand across the whole fest" },
  { name: "Event partner", note: "Present one event" },
  { name: "Community partner", note: "For clubs, media and student brands" }
];

export default function Sponsors() {
  useWorldMode({ type: "ambient", place: "orbit", label: "Partners" });
  const FEST = useFest();
  const cat = useCatalogue();
  const [tiers, setTiers] = useState([]);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (STATIC_MODE) return;
    const ctl = new AbortController();
    publicGet("/sponsors", { signal: ctl.signal }).then((b) => setTiers(b.tiers || []), () => !ctl.signal.aborted && setFailed(true));
    return () => ctl.abort();
  }, []);
  const sponsors = tiers.flatMap((t) => t.sponsors.map((s) => ({ ...s, tier: t.name })));
  const mail = FEST.email ? `mailto:${FEST.email}?subject=${encodeURIComponent(`Sponsorship — ${FEST.name} ${FEST.edition}`)}` : "/contact";
  return (
    <div className="page sponsors">
      <header className="page-head">
        <p className="mono eyebrow">Sponsors and partners</p>
        <SplitTitle text="Partner with Techfiesta" className="page-title" />
        <p className="page-lead">{cat.status === "ready" && cat.events.length ? `${cat.events.length} events so far. ` : ""}Partners can put their name on one event or on the whole fest.</p>
        <div><a className="btn btn--solid btn--xl mono" href={mail} data-cursor="Write">Ask for the deck <i>→</i></a></div>
      </header>

      <section className="slab" data-ui>
        <div className="tiers">
          {TIERS.map((t, i) => (
            <Reveal className={`tier ${i === 0 ? "tier--top" : ""}`} key={t.name} delay={i * 0.08}>
              <span className="mono">0{i + 1}</span>
              <h2>{t.name}</h2>
              <p className="tier__note">{t.note}</p>
              <p>Partnership details are shared on request.</p>
              <a className={`btn ${i === 0 ? "btn--solid" : "btn--ghost"} mono`} href={mail}>Talk to us</a>
            </Reveal>
          ))}
        </div>
        <Reveal className="logo-wall">
          <p className="mono eyebrow">This edition’s partners</p>
          <div className="logo-wall__grid">
            {sponsors.map((s) => (
              <div key={s.name + s.tier} className="logo-slot">
                {(() => { const img = s.logo ? <img src={s.logo.url} width={s.logo.width} height={s.logo.height} alt={s.name} loading="lazy" style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain" }} /> : <span className="mono">{s.name}</span>; return /^https:\/\//i.test(s.website_url || "") ? <a href={s.website_url} target="_blank" rel="noopener noreferrer" aria-label={s.name}>{img}</a> : img; })()}
              </div>
            ))}
            {Array.from({ length: Math.max(0, 8 - sponsors.length) }, (_, i) => <div key={"slot" + i} className="logo-slot"><span className="mono">{i === 0 && !sponsors.length ? "Your logo — title" : "Your logo"}</span></div>)}
          </div>
          {failed && <p className="mono tiny" role="alert">Partners could not be loaded.</p>}
          <p className="mono tiny">Partners are announced as they sign.</p>
        </Reveal>
      </section>
    </div>
  );
}
