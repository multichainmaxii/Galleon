/* eslint-disable @next/next/no-img-element, jsx-a11y/alt-text -- drawn by ImageResponse, never by a browser */
import { ImageResponse } from "next/og";
import { EMBER, Ink, dataUri } from "./ink";
import { coin } from "./scene";

/** The bank's coin as a square PNG, on nothing or on dark oak. */
export function markImage(size: number, ground: boolean) {
  const k = new Ink(), art = coin(k), pad = ground ? 124 : 98;
  const back = ground ? `<rect x="-128" y="-128" width="256" height="276" fill="${k.lin([[0, "#2a2019"], [1, "#0c0a09"]])}"/>` + k.glow(0, 10, 150, EMBER, 0.3) : "";
  return new ImageResponse(<img src={dataUri(k.svg(size, size, back + art, `${-pad} ${10 - pad} ${pad * 2} ${pad * 2}`))} width={size} height={size} />, { width: size, height: size });
}
