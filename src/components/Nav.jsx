import { useLocation } from "react-router-dom";
import { TLink } from "../lib/app.jsx";
import { FEST } from "../data/fest.js";
import { useAuth } from "../lib/auth.js";

const LINKS = [["/events", "Events"], ["/schedule", "Schedule"], ["/about", "About"], ["/sponsors", "Sponsors"], ["/contact", "Contact"]];

export default function Nav({ ready }) {
  const { pathname } = useLocation();
  const user = useAuth();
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
        {user
          ? <TLink to="/profile" className={`nav__me ${pathname === "/profile" ? "is-active" : ""}`} aria-label="Your profile"><span aria-hidden="true">{user.name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("")}</span></TLink>
          : <TLink to="/login" className="nav__login">Log in</TLink>}
        <TLink to="/register" className="btn btn--solid nav__reg">Register</TLink>
      </div>
    </header>
  );
}
