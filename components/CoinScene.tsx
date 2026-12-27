"use client";

import { useEffect, useRef, useState } from "react";

/** Mounts the 3D hero scene once the page is interactive; a still coin shows until then, or if WebGL is unavailable. */
export function CoinScene({ fallback }: { fallback: React.ReactNode }) {
  const mount = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let dispose: (() => void) | undefined;
    import("./coin-scene")
      .then(({ createCoinScene }) => (mount.current ? createCoinScene(mount.current, () => !cancelled && setReady(true)) : undefined))
      .then((cleanup) => {
        if (cancelled) cleanup?.();
        else dispose = cleanup;
      })
      .catch(() => {
        /* no WebGL: the still coin stays */
      });
    return () => {
      cancelled = true;
      dispose?.();
    };
  }, []);

  return (
    <div className={`scene${ready ? " ready" : ""}`} aria-hidden="true">
      <div className="scene-still">{fallback}</div>
      <div className="scene-canvas" ref={mount} />
    </div>
  );
}
