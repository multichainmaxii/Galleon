/** Words in the house capitals, cut and gilded like the boards outside. Real text sits beside the drawing for screen readers. */
import { useId } from "react";
import { capitals } from "@/components/card/capitals";

export function Sign({ text, size, className = "", tone = "gilt" }: { text: string; /** height of the letters in pixels; the sign shrinks to fit a narrow space */ size: number; className?: string; tone?: "gilt" | "ember" }) {
  const id = `sign${useId().replace(/\W/g, "")}`, { path, width } = capitals(text, size), w = Math.ceil(width + size * 0.3), h = Math.ceil(size * 1.32);
  const [a, b, c] = tone === "gilt" ? ["#f8e6ba", "#d3a55c", "#9a6a30"] : ["#e6ffe9", "#5cf2a0", "#1f8a55"];
  return (
    <span className={`sign ${className}`}>
      <span className="sr">{text}</span>
      <svg viewBox={`${-size * 0.15} ${-size * 1.12} ${w} ${h}`} width={w} height={h} aria-hidden="true" focusable="false">
        <defs><linearGradient id={id} gradientUnits="userSpaceOnUse" x1="0" x2="0" y1={-size} y2="0"><stop offset="0" stopColor={a} /><stop offset=".52" stopColor={b} /><stop offset=".6" stopColor={c} /><stop offset="1" stopColor={b} /></linearGradient></defs>
        <path d={path} fill="#050404" opacity=".9" transform={`translate(${size * 0.025} ${size * 0.055})`} /><path d={path} fill={`url(#${id})`} />
      </svg>
    </span>
  );
}
