/** A flat sketch of a wizard's head and shoulders: used on buttons, letters and wherever there is no 3D. */
import { GUILD_COLORS } from "@/lib/items";
import { HAIR_COLORS, ROBE_COLORS, SKINS, type Look, type Outfit } from "@/lib/look";

const INK = "#2a1746";
const ROBES: Record<string, string> = { "robe-plum": "#7a3f92", "robe-tidesilk": "#26a5a6", "robe-aurum": "#ffc53d" };
const SCARVES: Record<string, string> = { "scarf-candy": "#ff6f8d", "scarf-aurora": "#4a3aa8" };
const HATS: Record<string, string> = { "hat-crumple": "#6b4bc9", "hat-lantern": "#1f8f9a", "hat-comet": "#3a2f7d" };
/** Shoulder half-width and head size for round, tall, tiny and sturdy. */
const BUILD = [[37, 1.04, 0], [27, 0.92, -3], [25, 1.02, 7], [43, 0.96, 1]] as const;

export function Portrait({ look, outfit = {}, size = 48, className }: { look: Look; outfit?: Outfit; size?: number; className?: string }) {
  const skin = SKINS[look.skin], hair = HAIR_COLORS[look.hairColor], [half, head, drop] = BUILD[look.body];
  const robe = ROBES[outfit.robe ?? ""] ?? ROBE_COLORS[look.robe], hat = HATS[outfit.hat ?? ""], guild = GUILD_COLORS[outfit.guild ?? ""], scarf = SCARVES[outfit.scarf ?? ""];
  const h = { fill: hair, stroke: INK, strokeWidth: 3 }, pen = { fill: "none", stroke: INK, strokeWidth: 3 };
  return (
    <svg className={className} viewBox="0 0 100 100" width={size} height={size} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <g transform={`translate(50 ${54 + drop}) scale(${head}) translate(-50 -54)`}>
        {look.hair === 5 && <path d="M23 46C20 20 80 20 77 46c0 17 6 27 9 37H14c4-10 9-21 9-37z" {...h} />}
        {look.hair === 1 && <path d="M22 50C16 18 84 18 78 50c1 11 2 16-3 21H25c-5-5-4-10-3-21z" {...h} />}
        {look.hair === 2 && <path d="M24 66c-11-3-11-14-5-18-7-9 1-20 10-19 1-10 14-13 21-8 8-6 21 0 21 8 10 0 16 11 10 19 6 6 5 16-5 18z" {...h} />}
        {look.hair === 4 && <circle cx="51" cy="17" r="11" {...h} />}
      </g>
      <path d={`M${50 - half} 101c0-19 ${half * 0.45}-26 ${half}-26s${half} 7 ${half} 26z`} fill={robe} stroke={INK} strokeWidth="3" />
      {guild && <path d={`M${50 - half * 0.55} 80 50 100 ${50 + half * 0.55} 80`} fill="none" stroke={guild[0]} strokeWidth="7" />}
      <g transform={`translate(50 ${54 + drop}) scale(${head}) translate(-50 -54)`}>
        <circle cx="24" cy="54" r="5.500" fill={skin} stroke={INK} strokeWidth="3" /><circle cx="76" cy="54" r="5.500" fill={skin} stroke={INK} strokeWidth="3" />
        <path d="M50 27c17 0 27 11 27 26S67 79 50 79 23 69 23 53s10-26 27-26z" fill={skin} stroke={INK} strokeWidth="3" />
        {look.face === 4 && <path d="M25 58c4 6 10 4 14 2 7-4 15-4 22 0 4 2 10 4 14-2 1 18-9 32-25 33-16-1-26-15-25-33z" {...h} />}
        <ellipse cx="33" cy="61" rx="5" ry="3.300" fill="#ff7f9c" opacity=".55" /><ellipse cx="67" cy="61" rx="5" ry="3.300" fill="#ff7f9c" opacity=".55" />
        {look.face === 0 && <><circle cx="40" cy="51" r="4" fill={INK} /><circle cx="60" cy="51" r="4" fill={INK} /><path d="M39 62c5 9 17 9 22 0z" fill="#fff" stroke={INK} strokeWidth="3" /></>}
        {look.face === 1 && <><path d="M34 47l11 4M66 46l-11 5" {...pen} /><circle cx="41" cy="54" r="3.300" fill={INK} /><circle cx="59" cy="54" r="3.300" fill={INK} /><path d="M42 67c7 2 13 0 18-6" {...pen} /></>}
        {look.face === 2 && <path d="M34 52c3 4 8 4 11 0M55 52c3 4 8 4 11 0M45 66c3 2.500 7 2.500 10 0" {...pen} />}
        {look.face === 3 && <><circle cx="39" cy="50" r="7" fill="#fff" stroke={INK} strokeWidth="2.600" /><circle cx="61" cy="50" r="7" fill="#fff" stroke={INK} strokeWidth="2.600" /><circle cx="40" cy="51" r="2.600" fill={INK} /><circle cx="60" cy="51" r="2.600" fill={INK} /><ellipse cx="50" cy="68" rx="4.500" ry="5.500" fill={INK} /></>}
        {look.face === 4 && <><circle cx="40" cy="50" r="3.800" fill={INK} /><circle cx="60" cy="50" r="3.800" fill={INK} /><path d="M43 67c4 4 10 4 14 0" stroke="#fff0d2" strokeWidth="4" fill="none" /></>}
        {look.face === 5 && <><circle cx="38" cy="52" r="9" fill="#fff" fillOpacity=".75" stroke={INK} strokeWidth="3" /><circle cx="62" cy="52" r="9" fill="#fff" fillOpacity=".75" stroke={INK} strokeWidth="3" /><path d="M47 51q3-3 6 0M43 68c4 3 10 3 14 0" {...pen} /><circle cx="39" cy="53" r="3.200" fill={INK} /><circle cx="61" cy="53" r="3.200" fill={INK} /></>}
        <ellipse cx="50" cy="58" rx="4" ry="3" fill="#d95d6b" opacity=".6" />
        {look.hair === 1 && <path d="M23 47c0-28 54-28 54 0-9 0-14-3-17-8-8 6-24 9-37 8z" {...h} />}
        {look.hair === 2 && <path d="M24 44c1-7 6-8 9-7 2-6 10-7 14-3 5-5 13-3 15 2 6-2 12 1 14 8 2-22-52-24-52 0z" {...h} />}
        {look.hair === 3 && <path d="M22 45 17 28l13 4 1-15 13 9 9-14 7 14 14-6-1 13 11 0-7 13c-10-9-42-10-55-1z" {...h} />}
        {look.hair === 4 && <path d="M24 46c0-26 52-26 52 0-10-8-17-11-26-11s-17 3-26 11z" {...h} />}
        {look.hair === 5 && <path d="M24 49c-1-27 53-27 52 0-10-2-20-8-24-15-5 9-15 14-28 15z" {...h} />}
        {look.hair === 6 && <path d="M24 46C18 20 47 10 78 22c-2 3-4 4-6 5 5 4 6 11 4 17-14-9-35-6-52 2z" {...h} />}
        {hat && <><path d="M27 34c5-9 7-23 18-28 9-4 19-1 23 5-6 0-8 2-8 5 5 5 9 12 12 18z" fill={hat} stroke={INK} strokeWidth="3" /><path d="M12 38c17-11 59-11 76 0-14 9-62 9-76 0z" fill={hat} stroke={INK} strokeWidth="3" /><path d="M29 31c13-4 28-4 41 0" fill="none" stroke="#ffc53d" strokeWidth="4" /></>}
      </g>
      {scarf && <path d="M30 80c12 7 28 7 40 0l3 8c-14 8-32 8-46 0z" fill={scarf} stroke={INK} strokeWidth="3" />}
    </svg>
  );
}
