import { useLocation } from "react-router-dom";
import { bySlug } from "../data/events.js";

/* Faded photo behind every page except Home (which has the 3D scene). Photos: Unsplash, see Footer credit. */
const BY_PATH = { "/events": "stage", "/schedule": "beams", "/register": "arrows", "/about": "optic", "/contact": "circuit", "/sponsors": "keys" };
const BY_CAT = { Hackathon: "code", Gaming: "game", Workshop: "robot", Competition: "stair" };

export default function PageBg() {
  const { pathname } = useLocation();
  if (pathname === "/") return null;
  const slug = pathname.startsWith("/events/") ? pathname.split("/")[2] : null;
  const name = slug ? BY_CAT[bySlug(slug)?.category] || "stage" : BY_PATH[pathname] || "stage";
  return (
    <div className="pagebg" aria-hidden="true" key={name}
      style={{ "--bg-lg": `url(/bg/${name}-lg.webp)`, "--bg-sm": `url(/bg/${name}-sm.webp)` }} />
  );
}
