import { useSearchParams } from "react-router-dom";
import { TLink, useWorldMode } from "../lib/app.jsx";
import { useCatalogue, LOAD_ERROR } from "../lib/catalogue.js";
import { useFest } from "../data/fest.js";

/* Event registration is not built on the backend yet, so this page does not pretend to register anyone: no form, no
   pass, nothing stored. (The earlier multi-step form that made a local-only pass is in the git history; bring it back
   only when the registration API exists.) Events named in ?event=... are looked up in the live catalogue. */
export default function Register() {
  useWorldMode({ type: "ambient", place: "top", label: "The top" });
  const FEST = useFest();
  const [params] = useSearchParams();
  const { status, events, reload } = useCatalogue();
  const picked = (params.get("event") || "").split(",").filter(Boolean);
  const chosen = picked.map((s) => events.find((e) => e.slug === s)).filter(Boolean);

  return (
    <div className="page register">
      <header className="page-head page-head--tight">
        <p className="mono eyebrow">Registration · {FEST.name} ’{FEST.edition.slice(2)}</p>
        <h1 className="page-title">Registration is not open yet</h1>
        <p className="page-lead">Registration for events has not opened. Nothing can be submitted on this page yet. We will announce it on our socials, and the event pages will show when it opens.</p>
      </header>

      <div className="reg" data-ui>
        {status === "error" && <p role="alert">{LOAD_ERROR} <button className="link" onClick={reload}>Try again</button></p>}
        {chosen.length > 0 && (
          <section aria-label="The events you looked at">
            <p className="mono eyebrow">You were looking at</p>
            <ul>
              {chosen.map((e) => (
                <li key={e.slug}>
                  <TLink to={`/events/${e.slug}`}><b>{e.title}</b></TLink>
                  {e.registrationWindow && e.opensAt ? <span className="mono"> · Registration opens {new Date(e.opensAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</span> : <span className="mono"> · Details to be announced</span>}
                </li>
              ))}
            </ul>
          </section>
        )}
        <div className="reg__nav">
          <TLink to="/events" className="btn btn--solid mono">Browse events</TLink>
          <TLink to="/schedule" className="btn btn--ghost mono">Schedule</TLink>
        </div>
      </div>
    </div>
  );
}
