"use client";
/** The lane as a tiny map. Every shop is one press away, with or without the 3D street. */
import { useStore } from "@/lib/store";
import { PLACE_ICON } from "./Icons";
import { SHOPS } from "./names";
import { goTo } from "./ui";

const LABEL = { wands: "Wands", pets: "Pets", robes: "Clothes", owls: "Owls", news: "News", vault: "Bank" } as const;
export function MapDock() {
  const place = useStore((s) => s.place), hover = useStore((s) => s.hover);
  return (
    <nav className="dock" aria-label="Shops on the Row">
      <ul>
        {SHOPS.map((p) => {
          const Icon = PLACE_ICON[p.id];
          return (
            <li key={p.id}>
              <button type="button" data-place={p.id} data-hover={hover === p.id} aria-current={place === p.id ? "location" : undefined} aria-label={`${LABEL[p.id]}: ${p.name}`} onClick={() => goTo(p.id)}>
                <span className="dock-pin"><Icon /></span><span className="dock-name">{LABEL[p.id]}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
