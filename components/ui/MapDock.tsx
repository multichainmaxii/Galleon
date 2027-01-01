"use client";
/** Every shop is one press away, with or without the 3D street. The pictures are one engraved strip, public/ui/dock.webp, in the order of the lane. */
import { useStore } from "@/lib/store";
import { SHOPS } from "./names";
import { goTo } from "./ui";

const LABEL = { wands: "Wands", pets: "Pets", robes: "Clothes", owls: "Owls", news: "News", vault: "Bank" } as const;
/** The order the strip was cut in. */
export const CUT = ["wands", "pets", "robes", "owls", "news", "vault"];
export function MapDock() {
  const place = useStore((s) => s.place), hover = useStore((s) => s.hover);
  return (
    <nav className="dock" aria-label="Shops on the Row">
      <ul>
        {SHOPS.map((p) => (
          <li key={p.id}>
            <button type="button" data-place={p.id} data-hover={hover === p.id} aria-current={place === p.id ? "location" : undefined} aria-label={`${LABEL[p.id]}: ${p.name}`} onClick={() => goTo(p.id)}>
              <span className="dock-pic" style={{ "--n": CUT.indexOf(p.id) } as React.CSSProperties} aria-hidden="true" /><span className="dock-name">{LABEL[p.id]}</span>
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}
