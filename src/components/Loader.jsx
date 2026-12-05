import { useEffect, useRef } from "react";
import gsap from "gsap";
import { world, lenis, reduceMotion, bootWorld, boot } from "../lib/app.jsx";
import { FEST } from "../data/fest.js";

/* First visit to the home page only: a wordmark and a progress bar while the 3D scene loads, then it opens by itself. */
export default function Loader({ onDone }) {
  const root = useRef(null), bar = useRef(null);

  useEffect(() => {
    let alive = true;
    const o = { v: 0 };
    const fill = gsap.to(o, { v: 0.9, duration: reduceMotion ? 0 : 2.4, ease: "power2.out", onUpdate: () => bar.current && (bar.current.style.transform = `scaleX(${o.v})`) });
    bootWorld().then(() => {
      if (!alive) return;
      fill.kill();
      gsap.to(o, {
        v: 1, duration: 0.3, ease: "power1.out",
        onUpdate: () => bar.current && (bar.current.style.transform = `scaleX(${o.v})`),
        onComplete: () => {
          if (!alive) return;
          boot.gated = false;
          document.documentElement.classList.add("is-ready");
          lenis.start();
          world?.assemble({ rewind: true });                  // home opens with the rewind through the tesseract
          gsap.to(root.current, { opacity: 0, duration: 0.7, ease: "power2.inOut", onComplete: () => root.current && (root.current.style.display = "none") });
          onDone();
        }
      });
    });
    return () => { alive = false; fill.kill(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="loader" ref={root} role="status" aria-label="Loading">
      <p className="loader__name">{FEST.name} ’{FEST.edition.slice(2)}</p>
      <div className="loader__bar"><span ref={bar} /></div>
    </div>
  );
}
