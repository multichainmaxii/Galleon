/* eslint-disable @next/next/no-img-element, jsx-a11y/alt-text -- drawn by ImageResponse, never by a browser */
import { finish } from "./grain";

/** Soot, mist, dark corners and paper tooth over whatever has been drawn so far. */
export function Finish({ w, h, x, y, dark, mist }: { w: number; h: number; x: number; y: number; dark?: number; mist?: number }) {
  const f = finish(w, h, x, y, dark, mist), at = { position: "absolute", left: 0, top: 0 } as const;
  return (
    <div style={{ display: "flex", ...at, width: w, height: h }}>
      {[f.stain, f.air, f.edge].map((src, i) => <img key={i} src={src} width={w} height={h} style={at} />)}
      <div style={{ display: "flex", ...at, width: w, height: h, backgroundImage: `url(${f.tooth})`, backgroundSize: "300px 300px", backgroundRepeat: "repeat" }} />
    </div>
  );
}
