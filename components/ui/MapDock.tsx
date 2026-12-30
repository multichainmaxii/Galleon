"use client";
/** The lane as a tiny map. Every shop is one press away, with or without the 3D street. */
import { useStore } from "@/lib/store";
import { PLACES } from "@/three/path";
import { PLACE_ICON } from "./Icons";
import { goTo } from "./ui";

const LABEL = { wands: "Wands", pets: "Pets", robes: "Clothes", owls: "Owls", news: "News", vault: "Vault" } as const;
export function MapDock() {
  const place = useStore((s) => s.place), hover = useStore((s) => s.hover);
  return (
    <nav className="dock" aria-label="Shops on the Row">
      <svg className="dock-lane" viewBox="0 0 600 60" preserveAspectRatio="none" aria-hidden="true">
        <path d="M-10 34C40 34 40 16 90 18S160 46 210 42 290 14 350 18 430 46 480 40 560 18 610 24" />
        <path className="dock-dash" d="M-10 34C40 34 40 16 90 18S160 46 210 42 290 14 350 18 430 46 480 40 560 18 610 24" />
      </svg>
      <ul>
        {PLACES.map((p) => {
          const Icon = PLACE_ICON[p.id];
          return (
            <li key={p.id}>
              <button type="button" data-place={p.id} data-hover={hover === p.id} aria-current={place === p.id ? "location" : undefined} aria-label={`${LABEL[p.id]}: ${p.name}`} onClick={() => goTo(p.id)} style={{ "--accent": p.accent } as React.CSSProperties}>
                <span className="dock-pin"><Icon /></span><span className="dock-name">{LABEL[p.id]}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
