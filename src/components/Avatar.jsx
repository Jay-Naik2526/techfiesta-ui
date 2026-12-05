import { useMemo } from "react";
import { createAvatar } from "@dicebear/core";
import * as adventurer from "@dicebear/adventurer";
import { portraitUrl, parts, sanitize } from "../lib/avatar.js";

import { dressedPortrait } from "../lib/outfit.js";

export function avatarSource(input) {
  const a = sanitize(input);
  if (a.mode !== "custom") return portraitUrl(a.portrait);
  const options = { seed: "Techfiesta", size: 512 };
  for (const key of Object.keys(parts)) {
    if (key !== "outfit" && key !== "outfitColor" && a[key] !== "none") options[key] = [a[key]];
  }
  for (const key of ["glasses", "earrings", "features", "hair"]) {
    options[key + "Probability"] = a[key] === "none" ? 0 : 100;
  }
  if (a.outfit !== "Portrait") {
    delete options.backgroundColor;
    const head = createAvatar(adventurer, options).toString().replace(/<svg[^>]*>/, '<svg width="762" height="762" viewBox="0 0 762 762" fill="none">');
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(dressedPortrait(head, a));
  }
  return createAvatar(adventurer, options).toDataUri();
}
export default function Avatar({ a, size, title = "" }) {
  const src = useMemo(() => avatarSource(a), [a]);
  return <img className="portrait-img" width={size} height={size} alt={title} src={src} draggable={false} />;
}
