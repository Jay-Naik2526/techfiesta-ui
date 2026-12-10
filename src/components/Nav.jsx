import Avatar from "./Avatar.jsx";
import { avatarFor } from "../lib/avatar.js";
import { useLocation } from "react-router-dom";
import { TLink } from "../lib/app.jsx";
import { useFest } from "../data/fest.js";
import { useSession } from "../lib/auth.js";
import { STATIC_MODE } from "../lib/catalogue.js";

const LINKS = [["/events", "Events"], ["/schedule", "Schedule"], ["/about", "About"], ["/sponsors", "Sponsors"], ["/contact", "Contact"]];

export default function Nav({ ready }) {
  const FEST = useFest();
  const { pathname } = useLocation();
  const { user, status } = useSession();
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
          ? <TLink to="/profile" className={`nav__me ${pathname === "/profile" ? "is-active" : ""}`} aria-label="Your profile"><Avatar a={avatarFor(user)} size={36} view="head" title="" /></TLink>
          : status === "loading" ? <span className="nav__login" aria-hidden="true" style={{ visibility: "hidden" }}>Log in</span>   /* session check in flight: no flash of "Log in" */
          : STATIC_MODE ? null : <TLink to="/login" className="nav__login">Log in</TLink>}
        <TLink to="/register" className="btn btn--solid nav__reg">Register</TLink>
      </div>
    </header>
  );
}
