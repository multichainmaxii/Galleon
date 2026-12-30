"use client";

import { useEffect, useRef } from "react";
import * as sound from "@/lib/sound";

const SCENES = {
  hall: () => import("./three/hall"),
  whoosh: () => import("./three/whoosh"),
  counting: () => import("./three/counting"),
  potions: () => import("./three/potions"),
  machine: () => import("./three/machine"),
};
export type SceneName = keyof typeof SCENES;

const EVENT = "galleon:stage";
const handles = new Map<string, { send(name: string, detail?: unknown): void }>();
const waiting = new Map<string, [string, unknown][]>();

/** Send a cue to a scene. Cues sent before the scene has loaded are held and played in order. */
export function tell(id: string, name: string, detail?: unknown) {
  const handle = handles.get(id);
  if (handle) handle.send(name, detail);
  else waiting.set(id, [...(waiting.get(id) ?? []), [name, detail]]);
}

/** Listen for what a scene reports back: "sorted", "stamped", "dead" (no 3D on this device) and so on. */
export function onStage(id: string, handler: (name: string, detail: unknown) => void): () => void {
  const listener = (event: Event) => {
    const { id: from, name, detail } = (event as CustomEvent).detail;
    if (from === id) handler(name, detail);
  };
  window.addEventListener(EVENT, listener);
  return () => window.removeEventListener(EVENT, listener);
}

const NOISES: Record<string, (...args: never[]) => unknown> = {
  clink: sound.clink,
  thud: sound.thud,
  ding: sound.ding,
  grunt: sound.grunt,
  sparkle: sound.sparkle,
  whoosh: sound.whoosh,
  pop: sound.pop,
  plop: sound.plop,
  fanfare: sound.fanfare,
  hmm: sound.hmm,
};

/**
 * A window onto one 3D scene. The 3D code is fetched after the page has painted, and every stage on the
 * site shares one renderer, which moves to whichever stage is most in view.
 */
export function Stage({
  id,
  scene,
  props,
  priority = 0,
  eager = false,
  className,
  label,
  children,
}: {
  id: string;
  scene: SceneName;
  props?: Record<string, unknown>;
  priority?: number;
  eager?: boolean;
  className?: string;
  label?: string;
  children?: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const first = useRef(props);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let detach: (() => void) | undefined;
    let cancelled = false;
    const emit = (name: string, detail?: unknown) => {
      if (name === "sound") {
        const [noise, ...args] = detail as [string, ...never[]];
        NOISES[noise]?.(...args);
        return;
      }
      window.dispatchEvent(new CustomEvent(EVENT, { detail: { id, name, detail } }));
    };
    const go = () => {
      import("./three/engine")
        .then(({ attach }) => {
          if (cancelled) return;
          const handle = attach(el, SCENES[scene], first.current ?? {}, emit, priority);
          detach = handle.detach;
          if (el.classList.contains("no-gl")) {
            emit("dead");
            return;
          }
          handles.set(id, handle);
          for (const [name, detail] of waiting.get(id) ?? []) handle.send(name, detail);
          waiting.delete(id);
        })
        .catch(() => {
          el.classList.add("no-gl");
          emit("dead");
        });
    };
    // Let the page paint and settle before any 3D is fetched.
    const idle = !eager && "requestIdleCallback" in window;
    const timer = idle ? window.requestIdleCallback(go, { timeout: 900 }) : window.setTimeout(go, eager ? 0 : 250);
    return () => {
      cancelled = true;
      if (idle) window.cancelIdleCallback(timer);
      else window.clearTimeout(timer);
      handles.delete(id);
      waiting.delete(id);
      detach?.();
    };
  }, [id, scene, priority, eager]);

  return (
    <div ref={ref} className={className ? `stage ${className}` : "stage"} data-scene={scene} role={label ? "img" : undefined} aria-label={label}>
      {children}
    </div>
  );
}
