"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Metal, Pour, Scale } from "./weigh-engine";
import { roman } from "@/lib/format";
import { clink, ding, thud } from "@/lib/sound";
import { reducedMotion, whenClear } from "@/lib/stage";

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;
const figure = (n: number) => n.toLocaleString("en-GB");

/** How many gold coins stand for a sum: every one of them up to ten, then a heap that grows with each tenfold. */
const goldFor = (galleons: number) => (galleons <= 10 ? Math.max(0, galleons) : Math.min(30, Math.round(10 + 4.2 * Math.log10(galleons / 10))));

type State = "idle" | "waiting" | "pouring" | "sealed" | "still";

/**
 * The counting-house scale. The purse pours into the pan as real coin, gold for
 * Galleons, silver for Sickles and bronze for Knuts, the figures run up as it
 * lands, and the clerk brings his seal down on the result.
 */
export function Weighing({
  galleons,
  sickles,
  knuts,
  words,
  long,
  standing,
  rank,
  children,
}: {
  galleons: number;
  sickles: number;
  knuts: number;
  words: string;
  long: boolean;
  standing: string;
  rank: number;
  children: React.ReactNode;
}) {
  const [state, setState] = useState<State>("idle");
  const [strikes, setStrikes] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const gold = useRef<HTMLElement>(null);
  const silver = useRef<HTMLElement>(null);
  const bronze = useRef<HTMLElement>(null);
  const scale = useRef<Scale | null>(null);
  const timers = useRef<number[]>([]);

  const show = useCallback(
    (landed: Pour, purse: Pour) => {
      if (gold.current) gold.current.textContent = figure(purse.gold ? Math.round(galleons * Math.pow(landed.gold / purse.gold, 1.4)) : 0);
      if (silver.current) silver.current.textContent = String(landed.silver);
      if (bronze.current) bronze.current.textContent = String(landed.bronze);
    },
    [galleons],
  );

  const strike = useCallback(() => {
    setStrikes((n) => n + 1);
    setState("sealed");
    const card = root.current?.closest(".vault-hero");
    timers.current.push(
      window.setTimeout(() => {
        thud();
        card?.classList.remove("thump");
        void (card as HTMLElement | null)?.offsetWidth;
        card?.classList.add("thump");
      }, 250),
    );
  }, []);

  useIsoLayoutEffect(() => {
    const purse: Pour = { gold: goldFor(galleons), silver: sickles, bronze: knuts };
    const still = reducedMotion();
    let cancelled = false;
    let stopWaiting = () => {};
    const pending = timers.current;

    if (!still) {
      show({ gold: 0, silver: 0, bronze: 0 }, purse);
      setState("waiting");
    }

    import("./weigh-engine").then(({ createScale }) => {
      if (cancelled || !canvas.current) return;
      const made = createScale(canvas.current, purse, {
        land: (metal: Metal, landed: Pour) => {
          show(landed, purse);
          clink(metal, 0.8);
        },
        touch: (metal: Metal) => clink(metal),
        done: () => {
          if (gold.current) gold.current.textContent = figure(galleons);
          if (silver.current) silver.current.textContent = String(sickles);
          if (bronze.current) bronze.current.textContent = String(knuts);
          if (still) return;
          ding();
          pending.push(window.setTimeout(strike, 420));
        },
      });
      scale.current = made;
      if (still) {
        made.settle();
        setState("still");
        return;
      }
      stopWaiting = whenClear(() => {
        if (cancelled) return;
        setState("pouring");
        made.pour();
      });
    });

    return () => {
      cancelled = true;
      stopWaiting();
      for (const timer of pending) window.clearTimeout(timer);
      pending.length = 0;
      scale.current?.destroy();
      scale.current = null;
    };
  }, [galleons, sickles, knuts, show, strike]);

  const again = () => {
    if (!scale.current || reducedMotion()) return;
    for (const timer of timers.current) window.clearTimeout(timer);
    timers.current.length = 0;
    setState("pouring");
    scale.current.pour();
  };

  return (
    <div className="weighing" ref={root} data-weigh={state}>
      <div className="scale-stage">
        <canvas
          ref={canvas}
          aria-hidden="true"
          onPointerDown={(event) => {
            const box = event.currentTarget.getBoundingClientRect();
            scale.current?.poke(event.clientX - box.left, event.clientY - box.top);
          }}
        />
      </div>
      <dl className={`gsk${long ? " long" : ""}`} aria-label={words}>
        <div className="major">
          <dt>Galleons</dt>
          <dd ref={gold}>{figure(galleons)}</dd>
        </div>
        <div className="minor">
          <dt>Sickles</dt>
          <dd ref={silver}>{sickles}</dd>
        </div>
        <div className="minor">
          <dt>Knuts</dt>
          <dd ref={bronze}>{knuts}</dd>
        </div>
      </dl>
      <div className="clerk" key={strikes}>
        <ClerkArm />
        <button type="button" className="clerk-seal" onClick={strike} aria-label={`Standing: ${standing}. Stamp it again`}>
          <span>{roman(rank)}</span>
        </button>
        <p className="clerk-line">
          <small>Sealed by the clerk</small>
          <b>{standing}</b>
        </p>
      </div>
      {children}
      <button type="button" className="again" onClick={again}>
        Weigh it again
      </button>
    </div>
  );
}

/** The clerk's arm and his seal: long fingers, a pinstriped cuff, a brass-shod stamp. */
function ClerkArm() {
  return (
    <svg className="clerk-arm" viewBox="0 0 220 300" aria-hidden="true">
      <defs>
        <linearGradient id="clerk-wood" x1="0" x2="1">
          <stop offset="0" stopColor="#2c170a" />
          <stop offset="0.45" stopColor="#7a4a22" />
          <stop offset="1" stopColor="#24120a" />
        </linearGradient>
        <linearGradient id="clerk-brass" x1="0" x2="1">
          <stop offset="0" stopColor="#5a3c12" />
          <stop offset="0.4" stopColor="#f3d489" />
          <stop offset="1" stopColor="#6b4614" />
        </linearGradient>
        <pattern id="clerk-stripe" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(28)">
          <rect width="9" height="9" fill="#17110d" />
          <rect width="1.2" height="9" fill="#4a3f33" />
        </pattern>
      </defs>
      <path d="M150 -12 L236 -12 L236 70 L172 178 L116 152 Z" fill="url(#clerk-stripe)" stroke="#0a0705" strokeWidth="2" />
      <path d="M112 146 L174 174 L164 194 L102 166 Z" fill="#efe6d2" stroke="#8d8470" strokeWidth="1.5" />
      <ellipse cx="118" cy="198" rx="33" ry="27" fill="#9ba183" stroke="#4d5139" strokeWidth="2" />
      <rect x="93" y="150" width="34" height="100" rx="15" fill="url(#clerk-wood)" />
      <rect x="88" y="242" width="44" height="14" rx="3" fill="url(#clerk-brass)" />
      <rect x="58" y="254" width="104" height="30" rx="5" fill="url(#clerk-wood)" />
      <rect x="54" y="282" width="112" height="12" rx="3" fill="url(#clerk-brass)" />
      <g fill="none" stroke="#4d5139" strokeWidth="17" strokeLinecap="round">
        <path d="M144 180 Q112 170 84 178" />
        <path d="M146 197 Q112 188 82 195" />
        <path d="M144 214 Q112 206 84 212" />
        <path d="M138 230 Q112 223 90 228" />
      </g>
      <g fill="none" stroke="#a3a98a" strokeWidth="13" strokeLinecap="round">
        <path d="M144 180 Q112 170 84 178" />
        <path d="M146 197 Q112 188 82 195" />
        <path d="M144 214 Q112 206 84 212" />
        <path d="M138 230 Q112 223 90 228" />
        <path d="M126 168 Q112 156 98 160" />
      </g>
      <g fill="#3a3324">
        <path d="M80 173 l-9 4 l9 5 z" />
        <path d="M78 190 l-9 4 l9 5 z" />
        <path d="M80 207 l-9 4 l9 5 z" />
        <path d="M86 223 l-9 4 l9 5 z" />
      </g>
    </svg>
  );
}
