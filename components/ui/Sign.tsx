/** A name in the display face, one flat colour. The carved and gilded lettering stays where it is real: on the 3D boards. */
export function Sign({ text, size, className = "", tone = "gilt" }: { text: string; /** height of the capitals in pixels; long names shrink to fit a narrow screen */ size: number; className?: string; tone?: "gilt" | "ember" }) {
  return <span className={`sign ${className}`} data-tone={tone} style={{ "--size": size } as React.CSSProperties}>{text}</span>;
}
