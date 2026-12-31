"use client";
/** A painted likeness of a wizard: used on buttons, in the builder and wherever there is no 3D. */
import { useId, useMemo } from "react";
import { Ink } from "@/components/card/ink";
import { bustArt, wizardArt, wizardBox } from "@/components/card/wizard";
import { encodeLook, encodeOutfit, type Look, type Outfit } from "@/lib/look";

const BARE: Outfit = {};
export function Portrait({ look, outfit = BARE, size = 48, className, whole = false }: { look: Look; outfit?: Outfit; size?: number; className?: string; /** head to boots instead of head and shoulders */ whole?: boolean }) {
  const name = useId().replace(/\W/g, ""), key = `${encodeLook(look)}/${encodeOutfit(outfit)}`;
  const { box, html } = useMemo(() => {
    const k = new Ink(`p${name}`);
    if (!whole) { const { art, box: b } = bustArt(k, look, outfit); return { box: b, html: { __html: k.wrap(art) } }; }
    const { left, right, up } = wizardBox(look, outfit), side = Math.max(left + right, up + 26, 452), mid = (right - left) / 2;
    return { box: `${mid - side / 2} ${14 - side} ${side} ${side}`, html: { __html: k.wrap(wizardArt(k, look, outfit)) } };
    // The key says everything the drawing depends on; new but equal objects should not redraw it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, name, whole]);
  return <svg className={className} viewBox={box} width={size} height={size} aria-hidden="true" focusable="false" dangerouslySetInnerHTML={html} />;
}
