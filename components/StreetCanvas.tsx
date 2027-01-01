"use client";
/** The 3D street behind everything. Without WebGL the dusk gradient simply stays. */
import { useEffect, useRef, useState } from "react";
import { getState, setState } from "@/lib/store";

type Hints = Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };

const PLAINER = "galleon:plainer";
/** A machine whose benchmark fell short builds the plainer street, and remembers it for the rest of the visit. */
const humbled = () => { try { return sessionStorage.getItem(PLAINER) === "1"; } catch { return false; } };

/** Milliseconds this GPU takes over a fixed piece of arithmetic, a million pixels wide. An M1 MacBook Air takes about 3. */
function stopwatch(gl: WebGL2RenderingContext): number {
  const program = gl.createProgram(), add = (type: number, text: string) => { const s = gl.createShader(type); if (!s) return; gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(program, s); };
  add(gl.VERTEX_SHADER, "#version 300 es\nvoid main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2. - 1., 0., 1.); }");
  add(gl.FRAGMENT_SHADER, "#version 300 es\nprecision highp float; out vec4 o; uniform float k; void main(){ vec4 v = gl_FragCoord.xyxy * .001 + k; for (int i = 0; i < 96; i++) v = fract(v.yzwx * v * 1.7 + v.zwxy + .31); o = v; }");
  gl.linkProgram(program); gl.useProgram(program); gl.canvas.width = gl.canvas.height = 1024; gl.viewport(0, 0, 1024, 1024);
  const k = gl.getUniformLocation(program, "k"), out = new Uint8Array(4); let best = Infinity;
  for (let i = 0; i < 6; i++) { const t = performance.now(); gl.uniform1f(k, i); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, out); if (i > 1) best = Math.min(best, performance.now() - t); }
  return best;
}
/** The finest street is only built for a GPU with this much in hand, in milliseconds. */
const SPARE = 1.8;
/** For testing: #tier=0, 1 or 2 builds that street whatever the machine. */
const forced = () => { const m = /^#tier=([012])$/.exec(location.hash); return m ? (Number(m[1]) as 0 | 1 | 2) : null; };
/** null when there is no WebGL2 at all. */
function chooseQuality(): 0 | 1 | 2 | null {
  const gl = document.createElement("canvas").getContext("webgl2");
  if (!gl) return null;
  const info = gl.getExtension("WEBGL_debug_renderer_info"), name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  const nav = navigator as Hints, small = matchMedia("(pointer: coarse)").matches || Math.min(screen.width, screen.height) < 600 || humbled(), pace = small ? 0 : stopwatch(gl);
  gl.getExtension("WEBGL_lose_context")?.loseContext();
  if (/swiftshader|llvmpipe|softpipe|software|basic render/i.test(name) || (nav.deviceMemory ?? 8) <= 2 || nav.connection?.saveData) return 0;
  return small || pace > SPARE ? 1 : 2;
}

export default function StreetCanvas() {
  const host = useRef<HTMLDivElement>(null), [shown, setShown] = useState(false);
  useEffect(() => {
    const box = host.current;
    if (!box) return;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let stop = false, run = 0, close: (() => void) | null = null, cancelWait = () => {};

    async function open() {
      const mine = ++run, quality = forced() ?? chooseQuality();
      if (quality === null || !box) return;
      const canvas = document.createElement("canvas");
      canvas.tabIndex = 0;
      canvas.setAttribute("role", "application");
      canvas.setAttribute("aria-label", "Emberwick Row in 3D. Up and down arrows walk the lane, left and right look around, Enter visits the nearest shop, T talks to whoever is nearest.");
      canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent";
      box.append(canvas);
      try {
        const { createStreet } = await import("@/three/engine");
        if (stop || mine !== run) { canvas.remove(); return; }
        let slow = false;
        const street = await createStreet(canvas, { quality, reducedMotion: motion.matches, onSlow: () => { slow = true; } });
        // Settled before anybody has seen the street, so it never has to be rebuilt under a walker's feet.
        if (slow && forced() === null && !stop && mine === run) { try { sessionStorage.setItem(PLAINER, "1"); street.dispose(); canvas.remove(); void open(); return; } catch { /* keep this one */ } }
        if (stop || mine !== run) { street.dispose(); canvas.remove(); return; }
        close = () => { street.dispose(); canvas.remove(); };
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
