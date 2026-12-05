import { useLocation } from "react-router-dom";
import { TLink } from "../lib/app.jsx";
import { FEST } from "../data/fest.js";

const LINKS = [["/events", "Events"], ["/schedule", "Schedule"], ["/about", "About"], ["/sponsors", "Sponsors"], ["/contact", "Contact"]];

export default function Nav({ ready }) {
  const { pathname } = useLocation();
  return (
    <header className={`nav ${ready ? "is-in" : ""}`}>
      <TLink to="/" className="nav__brand" aria-label={`${FEST.name} home`}>
        <span className="nav__mark" aria-hidden="true"><i /><i /><i /></span>
        {FEST.name}<sup>’{FEST.edition.slice(2)}</sup>
      </TLink>
      <nav className="nav__links" aria-label="Primary">
        {LINKS.map(([to, label]) => (
          <TLink key={to} to={to} className={pathname.startsWith(to) ? "is-active" : ""}>{label}</TLink>
        ))}
      </nav>
      <div className="nav__right">
        <TLink to="/register" className="btn btn--solid nav__reg">Register</TLink>
      </div>
    </header>
  );
}
