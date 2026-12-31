"use client";
/** The 3D street behind everything. Without WebGL the dusk gradient simply stays. */
import { useEffect, useRef, useState } from "react";
import { getState, setState } from "@/lib/store";

type Hints = Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };

const PLAINER = "galleon:plainer";
/** A machine that could not keep pace last time starts one step plainer for the rest of the visit. */
const humbled = () => { try { return sessionStorage.getItem(PLAINER) === "1"; } catch { return false; } };

/** null when there is no WebGL2 at all. */
function chooseQuality(): 0 | 1 | 2 | null {
  const gl = document.createElement("canvas").getContext("webgl2");
  if (!gl) return null;
  const info = gl.getExtension("WEBGL_debug_renderer_info"), name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  gl.getExtension("WEBGL_lose_context")?.loseContext();
  const nav = navigator as Hints;
  if (/swiftshader|llvmpipe|softpipe|software|basic render/i.test(name) || (nav.deviceMemory ?? 8) <= 2 || nav.connection?.saveData) return 0;
  return matchMedia("(pointer: coarse)").matches || Math.min(screen.width, screen.height) < 600 || humbled() ? 1 : 2;
}

export default function StreetCanvas() {
  const host = useRef<HTMLDivElement>(null), [shown, setShown] = useState(false);
  useEffect(() => {
    const box = host.current;
    if (!box) return;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let stop = false, run = 0, stood: number | null = null, close: (() => void) | null = null, here: (() => number) | null = null, cancelWait = () => {};

    async function open() {
      const mine = ++run, quality = chooseQuality();
      if (quality === null || !box) return;
      const canvas = document.createElement("canvas");
      canvas.tabIndex = 0;
      canvas.setAttribute("role", "application");
      canvas.setAttribute("aria-label", "Emberwick Row in 3D. Arrow keys walk the lane, Enter visits the nearest shop.");
      canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent";
      box.append(canvas);
      try {
        const { createStreet } = await import("@/three/engine");
        if (stop || mine !== run) { canvas.remove(); return; }
        const street = await createStreet(canvas, { quality, reducedMotion: motion.matches, onSlow: () => setTimeout(() => {
          if (stop || mine !== run) return;
          try { sessionStorage.setItem(PLAINER, "1"); } catch { return; }
          stood = here?.() ?? null; again();
        }, 0) });
        if (stop || mine !== run) { street.dispose(); canvas.remove(); return; }
        if (stood !== null) { street.go(stood); stood = null; }
        here = street.at; close = () => { here = null; street.dispose(); canvas.remove(); };
        setState({ ready: true }); setShown(true);
      } catch (error) {
        console.error("The street could not be drawn", error);
        canvas.remove();
      }
    }
    // After first paint, and when the page has a quiet moment.
    const start = () => {
      if (stop) return;
      if ("requestIdleCallback" in window) { const id = window.requestIdleCallback(() => void open(), { timeout: 1200 }); cancelWait = () => window.cancelIdleCallback(id); }
      else { const id = setTimeout(() => void open(), 180); cancelWait = () => clearTimeout(id); }
    };
    let frame = requestAnimationFrame(() => { frame = requestAnimationFrame(start); });
    const again = () => { close?.(); close = null; setShown(false); void open(); };
    motion.addEventListener("change", again);
    return () => {
      stop = true; cancelAnimationFrame(frame); cancelWait(); motion.removeEventListener("change", again); close?.();
      if (getState().ready) setState({ ready: false });
    };
  }, []);
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 0, overflow: "hidden", background: "radial-gradient(60% 30% at 50% 62%, #4a3320, transparent), linear-gradient(#0c1118, #1d2730 48%, #17130f 72%, #090807)" }}>
      <div ref={host} style={{ position: "absolute", inset: 0, opacity: shown ? 1 : 0, transition: "opacity .7s ease" }} />
    </div>
  );
}
