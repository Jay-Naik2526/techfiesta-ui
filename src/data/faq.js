import { useEffect, useState } from "react";
import { FEST } from "./fest.js";
import { publicGetAll } from "../lib/publicApi.js";

/* Shared by the Contact page and the "Have a question?" assistant.
   Default: the published questions from GET /api/faq (the Admin Portal edits them). With VITE_CATALOGUE_SOURCE=static
   (no backend) the short list below is used instead. It makes no claims about this year's events. */
const STATIC_MODE = import.meta.env.VITE_CATALOGUE_SOURCE === "static";
export const FAQ = [
  { q: "When is Techfiesta?", a: "Details to be announced. Follow our socials for the announcement.", k: "date when days time schedule" },
  { q: "Is there a registration fee?", a: "Details to be announced. Fees, if any, are published with registration.", k: "fee price cost pay money" },
  { q: "Do I need a team?", a: "Details to be announced. Team sizes are published on each event page.", k: "team size squad members solo" },
  { q: "Where is it?", a: FEST.host ? `${[FEST.host, FEST.city].filter(Boolean).join(", ")}.` : "Details to be announced.", k: "where venue location place address" },
  { q: "How do I sponsor Techfiesta?", a: FEST.email ? `Write to ${FEST.email} with “Sponsorship” in the subject, or see the Sponsors page.` : "See the Sponsors page or the Contact page.", k: "sponsor partner brand company deck" }
];

let cache = null;
/* { status: "loading" | "ready" | "error", faq: [{q, a, k}] }. Answers are Markdown source from the Admin Portal; they are shown as plain text. */
export function useFaq() {
  const [st, setSt] = useState(STATIC_MODE ? { status: "ready", faq: FAQ } : cache ? { status: "ready", faq: cache } : { status: "loading", faq: [] });
  useEffect(() => {
    if (STATIC_MODE || cache) return;
    let live = true;
    publicGetAll("/faq").then((b) => { cache = b.results.map((f) => ({ q: f.question, a: f.answer, k: [...(f.keywords || []), f.category || ""].join(" ") })); live && setSt({ status: "ready", faq: cache }); }, () => live && setSt({ status: "error", faq: [] }));
    return () => { live = false; };
  }, []);
  return st;
}

export function answer(query, faq = FAQ) {
  const words = query.toLowerCase().split(/\W+/).filter((w) => w.length > 2);
  if (!words.length) return [];
  return faq.map((f) => ({ f, score: words.reduce((s, w) => s + ((f.q + " " + f.k).toLowerCase().includes(w) ? 2 : f.a.toLowerCase().includes(w) ? 1 : 0), 0) }))
    .filter((x) => x.score > 0).sort((a, b) => b.score - a.score).slice(0, 3).map((x) => x.f);
}
