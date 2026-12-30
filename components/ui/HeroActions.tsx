"use client";
import { useStore } from "@/lib/store";
import { ArrowIcon, HatIcon } from "./Icons";
import { openBuilder, setView, stepIn, useUi } from "./ui";

export function HeroActions() {
  const view = useUi((u) => u.view), why = useUi((u) => u.plainReason), ready = useStore((s) => s.ready);
  return (
    <div className="hero-actions">
      <button type="button" className="btn btn-big btn-gold" onClick={stepIn}>Step onto the Row<ArrowIcon /></button>
      <button type="button" className="btn btn-big btn-violet" onClick={openBuilder}><HatIcon />Build your wizard</button>
      {why !== "webgl" && <button type="button" className="hero-plain" onClick={() => setView(view === "plain" ? "street" : "plain")}>{view === "plain" ? "Show the 3D street instead" : ready ? "Prefer plain panels to 3D?" : "Skip the 3D street"}</button>}
    </div>
  );
}
