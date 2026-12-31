import type { Look, Outfit } from "@/lib/look";
import { Ink, dataUri, move } from "./ink";
import { wizardArt } from "./wizard";

/** A transparent 640 by 680 SVG of the wizard in everything they wear. */
export function portraitSvg(look: Look, outfit: Outfit): string {
  const k = new Ink();
  return k.svg(640, 680, move(300, 650, wizardArt(k, look, outfit), 1.24));
}
/** Works in the page and inside ImageResponse. */
export function WizardPortrait({ look, outfit, name, width = 320 }: { look: Look; outfit: Outfit; name: string; width?: number }) {
  // eslint-disable-next-line @next/next/no-img-element -- an inline drawing, nothing to optimise
  return <img src={dataUri(portraitSvg(look, outfit))} alt={`Portrait of ${name}`} width={width} height={(width * 680) / 640} />;
}
