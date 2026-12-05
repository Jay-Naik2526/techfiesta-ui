import { useEffect } from "react";
import { TLink, useWorldMode, world } from "../lib/app.jsx";

export default function NotFound() {
  useWorldMode({ type: "ambient", place: "broken", label: "404" });
  useEffect(() => { world?.breakApart(true); return () => world?.breakApart(false); }, []);
  return (
    <div className="page notfound">
      <div className="nf" data-ui>
        <p className="mono eyebrow">404</p>
        <h1 className="page-title">Page not found</h1>
        <p className="page-lead">That address doesn’t exist. Go back home or browse the events.</p>
        <div className="nf__links"><TLink to="/" className="btn btn--solid mono">Back home <i>→</i></TLink><TLink to="/events" className="btn btn--ghost mono">Browse events</TLink></div>
      </div>
    </div>
  );
}
