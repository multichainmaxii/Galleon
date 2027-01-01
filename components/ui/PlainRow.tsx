"use client";
/** The Row without 3D: every shop as a line in a directory, over a still view of the lane. Same panels, same purse. */
import { useStore } from "@/lib/store";
import { HatIcon } from "./Icons";
import { CUT } from "./MapDock";
import { SHOPS, STREET_NAME } from "./names";
import { Portrait } from "./Portrait";
import { Sign } from "./Sign";
import { goTo, openBuilder, setView, useUi } from "./ui";

export function PlainRow() {
  const why = useUi((u) => u.plainReason), me = useStore((s) => s.me);
  return (
    <section className="plain" data-plain aria-label={`${STREET_NAME}, plain view`}>
      <div className="plain-note">
        <h2><Sign text={STREET_NAME} size={44} /></h2>
        <p>{why === "webgl" ? "This browser cannot draw the 3D street, so here is every shop as a plain panel. Nothing is missing from the shelves."
          : why === "calm" ? "Your device asks for less motion, so here is every shop as a plain, still panel."
          : "Every shop as a plain, still panel."}</p>
        {why !== "webgl" && <button type="button" className="btn btn-oak" onClick={() => setView("street")}>Show the 3D street</button>}
      </div>
      <ul>
        {SHOPS.map((p) => <li key={p.id}><button type="button" onClick={() => goTo(p.id)}><span className="plain-pic plain-cut" style={{ "--n": CUT.indexOf(p.id) } as React.CSSProperties} /><span className="plain-words"><strong>{p.name}</strong><small>{p.tag}</small></span></button></li>)}
        <li><button type="button" onClick={openBuilder}><span className="plain-pic">{me ? <Portrait look={me.look} outfit={me.outfit} size={64} /> : <HatIcon />}</span><span className="plain-words"><strong>{me?.name ?? "Your wizard"}</strong><small>Build your wizard</small></span></button></li>
      </ul>
    </section>
  );
}
