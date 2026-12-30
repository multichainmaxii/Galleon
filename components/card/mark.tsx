/* eslint-disable @next/next/no-img-element, jsx-a11y/alt-text -- drawn by ImageResponse, never by a browser */
import { ImageResponse } from "next/og";
import { Ink, dataUri } from "./ink";
import { coin } from "./scene";

/** The lantern coin as a square PNG, on nothing or on a dusk ground. */
export function markImage(size: number, ground: boolean) {
  const k = new Ink(), art = coin(k), pad = ground ? 128 : 105;
  const back = ground ? `<rect x="-128" y="-128" width="256" height="256" fill="${k.lin([[0, "#5a2fb0"], [0.7, "#a84ac0"], [1, "#ff9a8a"]])}"/>` + k.glow(0, 0, 150, "#ffd9a0", 0.6) : "";
  return new ImageResponse(<img src={dataUri(k.svg(size, size, back + art, `${-pad} ${-pad + (ground ? 3 : 1)} ${pad * 2} ${pad * 2}`))} width={size} height={size} />, { width: size, height: size });
}
