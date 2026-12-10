/* Static TechFiesta'27 catalogue: ONLY used as a fallback when the build sets VITE_CATALOGUE_SOURCE=static
   (a frontend-only preview with no backend), and by the 3D home walk, which is built at load time.
   The live source of truth is the backend (GET /api/events); see src/lib/catalogue.js.

   These are the events confirmed SO FAR. Nothing else is known about them, so every other field is null and the
   UI says "Details to be announced". Do not add descriptions, dates, venues, fees, prizes, rules, team sizes,
   clubs, links, paradoxes or koans here until the organisers confirm them (add them in the Admin Portal instead).
   Last year's (Ambiora 2026) list is kept as history in ./archive/ambiora-2026-events.js and is imported nowhere. */
export const CATEGORIES = ["Technical and Main Events", "E-Sports Events"];

const CONFIRMED = {
  "Technical and Main Events": [
    "Treasure Hunt – Decode the Unknown",
    "Fly Race Conquer (Drone-O-Mania)",
    "Trade Rush – Buy. Sell. Outsmart.",
    "Keystone – Flash the Keys. Escape the Room.",
    "The Last Testcase – Algorithmic Survival",
    "Ghost in the Packet – Trace. Exploit. Capture.",
    "NMShark – Pitch. Negotiate. Dominate.",
    "Hackathon – 24 Hrs"
  ],
  "E-Sports Events": ["Valorant", "Minecraft Bedwars", "Minecraft Border Shrink PVP", "BGMI", "FIFA – Solo + Doubles", "ARVR Games", "F1 Racing"]
};

/* Same mechanical rule the backend seed uses: ASCII letters and digits, runs of anything else become one hyphen. */
export const slugify = (t) => t.normalize("NFKD").replace(/[^\x00-\x7F]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

/* A neutral, existing diagram per category. New events carry no paradox of their own. */
const CATEGORY_ART = { "Technical and Main Events": "tower", "E-Sports Events": "wheel" };
export const artFor = (category) => CATEGORY_ART[category] || "theseus";

export const EVENTS = CATEGORIES.flatMap((category) => CONFIRMED[category].map((title) => ({
  id: slugify(title), slug: slugify(title), title, category,
  by: null, desc: null, slots: null, team: null, fee: null, capacity: null, participation: null,
  registrationOpen: false, registrationWindow: false
})));
/* e.short: the name before " – ", used only where the full name cannot fit (the 3D paintings and stop labels). */
EVENTS.forEach((e, i) => { e.index = i; e.no = String(i + 1); e.art = artFor(e.category); e.short = e.title.split(" – ")[0]; });

export const bySlug = (slug) => EVENTS.find((e) => e.slug === slug);

/* "13:30" → "1:30 PM" */
export function fmtTime(t) {
  if (!t) return "";
  const [h, m] = t.split(":").map(Number);
  const hh = ((h + 11) % 12) + 1;
  return `${hh}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}
export const fmtSlot = (s) => (s.end ? `${fmtTime(s.start)} – ${fmtTime(s.end)}` : `${fmtTime(s.start)} onwards`) + (s.note ? ` · ${s.note}` : "");
export const toMin = (t) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
export const TBA = "Details to be announced";
