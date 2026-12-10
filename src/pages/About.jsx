import { TLink, useWorldMode } from "../lib/app.jsx";
import { useFest } from "../data/fest.js";
import { Reveal, SplitTitle } from "../components/misc.jsx";
import Art from "../components/Art.jsx";

const RULES = [
  ["It only works from one angle", "The triangle on the front page is three straight beams. Stand anywhere else and it falls apart. Most good ideas look like that at first."],
  ["Win by losing", "Half of what you build won’t work. The half that does will be better because of it."],
  ["The bottom is the top", "Go far enough down and you end up looking at the sky. Every event here is a way down."]
];

export default function About() {
  const FEST = useFest();
  useWorldMode({ type: "ambient", place: "orbit", label: "The trick, from outside" });
  return (
    <div className="page about">
      <header className="page-head">
        <p className="mono eyebrow">About {FEST.name}</p>
        <SplitTitle text={`It was ${FEST.formerly}. Now it is ${FEST.name}.`} className="page-title" />
        <p className="page-lead">The fest was called {FEST.formerly}. This year it is {FEST.name}, it is an inter-NMIMS festival{FEST.theme ? `, and the theme is ${FEST.theme}` : ""}.</p>
      </header>

      <section className="slab" data-ui>
        <Reveal className="story">
          <div className="story__art"><Art k="theseus" /></div>
          <div>
            <p className="mono eyebrow">Ship of Theseus</p>
            <h2>If you replace every plank of a ship, is it still the same ship?</h2>
            <p>{FEST.formerly} was the technical fest of NMIMS. It is now {FEST.name}: an inter-NMIMS festival. New name, every plank replaced, same ship.</p>
          </div>
        </Reveal>

        <div className="rules">
          {RULES.map(([h, p], i) => (
            <Reveal className="rule" key={h} delay={i * 0.08}>
              <span className="mono">{i + 1}</span>
              <h3>{h}</h3>
              <p>{p}</p>
            </Reveal>
          ))}
        </div>

        <Reveal className="team-note">
          <p className="mono eyebrow">The team</p>
          <h2>The core team will be announced.</h2>
          <p>Want to help build the next one? {FEST.email ? <a className="link" href={`mailto:${FEST.email}?subject=Volunteering for ${FEST.name}`}>Write to us</a> : <TLink className="link" to="/contact">Get in touch</TLink>}.</p>
          <TLink to="/events" className="btn btn--solid mono">See the events <i>→</i></TLink>
        </Reveal>
      </section>
    </div>
  );
}
