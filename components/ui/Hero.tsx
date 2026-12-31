/** The first thing anybody sees. Server-rendered words over a view down the lane; no script needed to read it. */
import { HeroActions } from "./HeroActions";
import { Sign } from "./Sign";

export function Hero() {
  return (
    <main className="hero">
      <div className="dusk" aria-hidden="true">
        <picture>
          <source media="(max-aspect-ratio: 4/5)" srcSet="/lane/tall.svg" />
          {/* eslint-disable-next-line @next/next/no-img-element -- drawn in code by our own route, nothing to optimise */}
          <img src="/lane/wide.svg" alt="" fetchPriority="high" />
        </picture>
        <i className="fog" /><i className="fog fog-back" />
        <span className="motes">{Array.from({ length: 9 }, (_, i) => <i key={i} style={{ "--i": i } as React.CSSProperties} />)}</span>
      </div>
      <div className="hero-words">
        <h1><Sign text="Emberwick" size={84} /><Sign text="Row" size={110} /></h1>
        <p>Walk the wet cobbles by lantern light. Build your wizard, and burn $GALLEON for wands, companions and robes.</p>
        <HeroActions />
      </div>
    </main>
  );
}
