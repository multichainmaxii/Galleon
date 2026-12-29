"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { MarkIcons } from "./Icons";
import { roman } from "@/lib/format";
import { clink, thud, tick } from "@/lib/sound";
import { reducedMotion, whenClear } from "@/lib/stage";

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

type Slot = { id: string; title: string; mark: string; label: string; marks: number };
type State = "idle" | "waiting" | "testing" | "sealed" | "still";

const BEAT = 330; // milliseconds between stamps

/**
 * The assayer's bench. The token sits on a velvet pad under a brass loupe, the
 * eight tests are stamped one after another while the marks tot up, and the wax
 * seal with the score drops onto the verdict.
 */
export function AssayBench({ image, name, slots, score, children }: { image: string | null; name: string; slots: Slot[]; score: number; children: React.ReactNode }) {
  const [state, setState] = useState<State>("idle");
  const [done, setDone] = useState(slots.length);
  const [run, setRun] = useState(0);
  const pad = useRef<HTMLDivElement>(null);
  const figure = useRef<HTMLElement>(null);
  const timers = useRef<number[]>([]);
  const sweep = useRef(0);
  const held = useRef(false);

  const place = useCallback((x: number, y: number) => {
    const el = pad.current;
    if (!el) return;
    const w = el.clientWidth;
    const h = el.clientHeight;
    el.style.setProperty("--lx", `${Math.max(w * 0.12, Math.min(w * 0.88, x)).toFixed(1)}px`);
    el.style.setProperty("--ly", `${Math.max(h * 0.12, Math.min(h * 0.88, y)).toFixed(1)}px`);
  }, []);

  const perform = useCallback(() => {
    for (const timer of timers.current) window.clearTimeout(timer);
    timers.current.length = 0;
    cancelAnimationFrame(sweep.current);
    setRun((n) => n + 1);
    setDone(0);
    setState("testing");
    if (figure.current) figure.current.textContent = "0";

    // The loupe travels over the coin while the assayer works.
    const began = performance.now();
    const length = slots.length * BEAT + 500;
    const travel = (now: number) => {
      const el = pad.current;
      if (!el || held.current) return;
      const t = Math.min(1, (now - began) / length);
      const w = el.clientWidth;
      const h = el.clientHeight;
      const ease = t * t * (3 - 2 * t);
      const reach = 0.2 * (1 - ease * 0.55);
      place(w * (0.5 + Math.cos(t * Math.PI * 4.5 + 0.6) * reach + ease * 0.1), h * (0.5 + Math.sin(t * Math.PI * 3.4) * reach + ease * 0.08));
      if (t < 1) sweep.current = requestAnimationFrame(travel);
    };
    sweep.current = requestAnimationFrame(travel);

    let total = 0;
    slots.forEach((slot, i) => {
      timers.current.push(
        window.setTimeout(
          () => {
            total = Math.min(100, total + slot.marks);
            setDone(i + 1);
            if (figure.current) figure.current.textContent = String(i === slots.length - 1 ? score : Math.min(score, total));
            thud(0.5);
            if (slot.marks > 0) tick(0.7);
          },
          350 + i * BEAT,
        ),
      );
    });
    timers.current.push(
      window.setTimeout(
        () => {
          setState("sealed");
          if (figure.current) figure.current.textContent = String(score);
          timers.current.push(
            window.setTimeout(() => {
              thud();
              const card = pad.current?.closest(".verdict");
              card?.classList.remove("thump");
              void (card as HTMLElement | null)?.offsetWidth;
              card?.classList.add("thump");
            }, 170),
          );
        },
        350 + slots.length * BEAT + 260,
      ),
    );
  }, [slots, score, place]);

  useIsoLayoutEffect(() => {
    const pending = timers.current;
    if (reducedMotion()) {
      setState("still");
      return;
    }
    setDone(0);
    setState("waiting");
    if (figure.current) figure.current.textContent = "0";
    const stop = whenClear(perform);
    return () => {
      stop();
      for (const timer of pending) window.clearTimeout(timer);
      pending.length = 0;
      cancelAnimationFrame(sweep.current);
    };
  }, [perform]);

  const drag = (event: React.PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    place(event.clientX - box.left, event.clientY - box.top);
  };

  return (
    <div className="bench" data-bench={state}>
      <div className="bench-top">
        <div
          className="loupe-pad"
          ref={pad}
          aria-hidden="true"
          onPointerDown={(event) => {
            held.current = true;
            cancelAnimationFrame(sweep.current);
            event.currentTarget.setPointerCapture(event.pointerId);
            drag(event);
            clink("gold", 0.5);
          }}
          onPointerMove={(event) => {
            if (held.current) drag(event);
          }}
          onPointerUp={() => {
            held.current = false;
          }}
          onPointerCancel={() => {
            held.current = false;
          }}
        >
          <Specimen image={image} name={name} />
          <div className="loupe">
            <div className="lens">
              <div className="lens-view">
                <Specimen image={image} name={name} />
              </div>
            </div>
            <i className="loupe-handle" />
          </div>
        </div>
        <ol className="slots" aria-hidden="true">
          {slots.map((slot, i) => (
            <li key={slot.id} className={`slot ${slot.mark}${i < done ? " on" : ""}`}>
              <button
                type="button"
                tabIndex={-1}
                onClick={() => document.getElementById(`test-${slot.id}`)?.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "center" })}
              >
                <small>{roman(i + 1)}</small>
                <span>{slot.title.replace(/^The /, "")}</span>
                <i key={run}>{MarkIcons[slot.mark]}</i>
              </button>
            </li>
          ))}
        </ol>
      </div>
      <div className="gauge" role="img" aria-label={`${score} marks against, out of 100`} style={{ "--score": score } as React.CSSProperties}>
        <div>
          <b ref={figure}>{score}</b>
          <span>marks against</span>
        </div>
      </div>
      {children}
      <button type="button" className="again" onClick={perform}>
        Assay it again
      </button>
    </div>
  );
}

function Specimen({ image, name }: { image: string | null; name: string }) {
  return image ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img className="specimen" src={image} alt="" referrerPolicy="no-referrer" draggable={false} />
  ) : (
    <span className="specimen">{name.slice(0, 1).toUpperCase()}</span>
  );
}
