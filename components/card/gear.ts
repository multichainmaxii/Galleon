/** Wands, pets, hats and guild badges, drawn to match the 3D ones on the Row. */
import { Ink, d, lineOf, mix, move, star, twinkle } from "./ink";

const GOLD = "#ffc53d", BRASS = "#e39a30", CREAM = "#fff0d2", INK = "#210b45";
const dot = (x: number, y: number, r: number, c: string) => d`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
const wire = (p: string, c: string, w: number, more = "") => `<path d="${p}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`;

/** The hand holds the origin; the wand stands up the page, about 190 tall. */
export function wandArt(k: Ink, id: string): string {
  switch (id) {
    case "wand-bramble": return k.glow(24, -146, 62, "#ff6fd0")
      + k.tube("M-6 42C-16 10 14 -18 -2 -60C-10 -90 -8 -124 6 -144", "#7c7a34", 14) + k.tube("M6 42C18 8 -14 -18 4 -58C12 -80 0 -96 -4 -112", "#b34a34", 14)
      + k.tube("M-1 -128C2 -158 22 -162 26 -144", "#8f9a3c", 9, 3.5)
      + k.path("M6 -86C20 -122 48 -118 62 -120C60 -96 40 -70 6 -86Z", "#7fb63c") + wire("M10 -88Q34 -92 52 -112", "#d9f08a", 3)
      + k.path("M-12 -94L-32 -108L-8 -110Z", "#d96a4a", 3.5) + k.egg(25, -130, 15, 17, "#ffd3e2", 3.5) + k.egg(13, -120, 6, 6, "#ff6f86", 2.5)
      + [[-15, -26], [-5, -21], [7, -21], [17, -26]].map(([x, y]) => k.egg(x, y, 8, 8, "#8fbf3f", 3)).join("") + k.egg(0, 46, 17, 14, "#7a2740") + twinkle(42, -164, 15);
    case "wand-toffee": return k.glow(0, -142, 66, "#ff9340")
      + k.tube("M0 -10L0 -118", "#c8452a", 24) + [0, 1, 2, 3, 4, 5, 6].map((i) => wire(d`M-11 ${-16 - i * 15}Q2 ${-18 - i * 15} 12 ${-30 - i * 15}`, "#ffb24a", 7)).join("")
      + k.path("M-24 -4L-13 -20L0 -8L13 -20L25 -4L14 6L-14 6Z", CREAM, 3.5) + k.tube("M0 8L0 48", "#fff3e6", 24) + [0, 1, 2].map((i) => wire(d`M-11 ${22 + i * 15}L11 ${10 + i * 15}`, "#ff5f86", 7)).join("")
      + k.path("M-11 52L-24 70L-8 65L0 72L9 65L24 70L11 52Z", "#ffb9c9", 3.5) + k.tube("M0 2C-26 -14 -26 16 0 2C26 -14 26 16 0 2", BRASS, 5, 3)
      + k.egg(0, -138, 25, 25, "#ffa22e") + wire("M-18 -146C-6 -160 10 -150 2 -138C-6 -126 8 -118 18 -130", "#fff0c4", 8) + k.shine(8, -151, 7, 4, -30) + twinkle(28, -164, 14);
    case "wand-tidebell": return k.glow(30, -132, 66, "#4fb8ff")
      + k.tube("M0 40C-10 0 14 -30 0 -76C-12 -128 4 -174 42 -170C82 -166 84 -108 48 -100", "#4fb3cc", 21) + wire("M-7 -34L10 -46M-10 -88L8 -100M6 -152L20 -140M66 -158L54 -146", "#e9d8ff", 6, 'opacity=".85"')
      + k.path("M4 -160L-14 -178L14 -174Z", "#e9d8ff", 3.5) + k.path("M34 -178L34 -198L52 -178Z", "#e9d8ff", 3.5)
      + wire("M34 -158L34 -146", GOLD, 5) + k.egg(34, -106, 7, 7, "#ff9340", 3) + k.path("M12 -112C20 -118 16 -146 34 -146C52 -146 48 -118 56 -112Q34 -104 12 -112Z", "#dcd2f5") + wire("M19 -120Q34 -115 49 -120", GOLD, 5)
      + [10, 20, 30].map((y) => k.tube(d`M-14 ${y}Q0 ${y + 5} 12 ${y}`, "#f3d9e6", 7, 3)).join("") + k.egg(-1, 50, 16, 15, "#cfc2f2") + twinkle(74, -172, 17);
    case "wand-stormfork": return k.glow(2, -122, 80, "#d9b8ff")
      + k.tube("M0 40L0 -54", "#5b34c9", 19) + k.path("M-8 -52C-44 -70 -50 -118 -32 -176C-28 -140 -22 -104 2 -72Z", "#6a3fe0") + k.path("M8 -52C46 -66 54 -106 38 -156C32 -124 22 -96 -2 -72Z", "#6a3fe0")
      + k.path("M8 -112L-12 -84L2 -84L-8 -56L22 -92L8 -92L16 -112Z", "#fff6b8", 4, "#fffbe0", "#ffb52e")
      + [[-16, -122, 15], [16, -120, 16], [0, -134, 20], [2, -116, 14]].map(([x, y, r]) => k.egg(x, y, r, r * 0.92, "#cfc0ea", 3.5)).join("") + [[-14, -123, 11], [15, -121, 12], [0, -134, 16]].map(([x, y, r]) => dot(x, y, r, "#e8dcfa")).join("")
      + k.tube("M-34 -98L-20 -102M24 -92L40 -88", "#ffb27a", 6, 3) + [-34, -24, -14].map((y) => k.tube(d`M-10 ${y}L10 ${y + 3}`, "#ffb27a", 5, 3)).join("") + k.tube("M-13 24L13 24", "#ff9a6c", 9, 3) + k.egg(0, 46, 16, 15, "#ffab7a") + twinkle(-44, -140, 11);
    case "wand-emberheart": return k.glow(0, -122, 92, "#2dff8c", 1)
      + k.tube("M0 42C-6 10 8 -20 0 -62", "#4a2240", 23) + wire("M-3 22C6 4 -6 -14 5 -34C-1 -44 4 -50 2 -58", "#8dff6a", 5)
      + k.path("M-8 -62C-48 -92 -44 -144 -10 -178C-22 -140 -24 -108 2 -78Z", "#3c2540") + k.path("M0 -156L28 -132L24 -98L0 -82L-24 -98L-27 -132Z", "#4be06a", 4) + k.path("M0 -156L28 -132L4 -124Z", "#c8ff8a", 0, "#c8ff8a") + k.path("M-27 -132L4 -124L0 -82L-24 -98Z", "#23b85e", 0, "#2bc766") + k.path("M4 -124L24 -98L0 -82Z", "#7bf07a", 0, "#8cf784")
      + k.path("M8 -62C52 -90 50 -146 16 -184C24 -142 22 -106 -2 -78Z", "#4a2a4a") + k.path("M-9 -66C-12 -92 -8 -122 4 -150C12 -120 12 -92 10 -66Z", "#5a3350", 3.5)
      + k.tube("M-15 4Q0 10 15 4", GOLD, 8, 3) + k.egg(-4, 8, 10, 10, "#ff9a2e", 3) + k.tube("M-13 44Q0 50 13 44", GOLD, 9, 3) + twinkle(30, -186, 17, "#d8ffe8") + dot(-34, -168, 4, "#d8ffe8") + dot(42, -112, 3.5, "#d8ffe8");
    default: return k.glow(0, -128, 104, "#ff7a4a", 1) + k.glow(0, -128, 62, "#ffd95a", 0.95)
      + k.tube("M0 -4L0 46", "#2c2a9a", 20) + k.tube("M0 -70L0 -10", "#c13a9a", 20) + k.tube("M-12 -18Q14 -26 10 -50", GOLD, 5, 3) + k.path(star(1, 18, 8), "#ffd95a", 0, "#ffd95a")
      + k.path(star(0, -124, 32, 0.2), "#ffcf3a", 0, "#ffb52e") + k.path(star(0, -124, 32, 0.83), "#ffcf3a", 0, "#ffd95a") + dot(0, -124, 20, "#fff2a8")
      + k.tube("M0 -78C-54 -100 -44 -160 0 -174M0 -78C54 -100 44 -160 0 -174M0 -78C-18 -104 -16 -150 0 -174M0 -78C18 -104 16 -150 0 -174", BRASS, 5.5, 3) + k.tube("M-39 -128Q0 -110 39 -128", GOLD, 6, 3)
      + k.path("M-16 -72L-22 -90L-7 -84L0 -96L8 -84L22 -90L16 -72Z", "#c4502e", 3.5) + k.path(star(0, -190, 17), GOLD, 4) + [0, 1].map((i) => k.tube(d`M-12 ${-4 + i * 48}Q0 ${1 + i * 48} 12 ${-4 + i * 48}`, GOLD, 8, 3)).join("") + k.egg(0, 58, 13, 12, "#ffb23a", 3.5) + twinkle(48, -170, 19) + twinkle(-50, -98, 11);
  }
}

const eye = (x: number, y: number, r: number, iris: string, pupil = 0.62) =>
  d`<circle cx="${x}" cy="${y}" r="${r}" fill="${iris}" stroke="${INK}" stroke-width="3.5"/><circle cx="${x}" cy="${y}" r="${r * pupil}" fill="#150822"/><ellipse cx="${x - r * 0.3}" cy="${y - r * 0.36}" rx="${r * 0.3}" ry="${r * 0.34}" fill="#fff"/><circle cx="${x + r * 0.3}" cy="${y + r * 0.34}" r="${r * 0.13}" fill="#fff"/>`;

/** Feet at the origin, about 130 tall. The moth hovers around the origin instead. */
export function petArt(k: Ink, id: string): string {
  switch (id) {
    case "pet-owl": return k.path("M-44 -40C-66 -42 -66 -14 -58 -4C-50 -10 -42 -16 -38 -24Z", "#a5422a") + k.path("M44 -46C70 -54 76 -26 66 -10C56 -14 46 -20 40 -30Z", "#b9502c")
      + k.path("M-36 -108L-44 -136L-14 -120Z", "#a5422a") + k.path("M20 -118L42 -146L46 -106Z", "#a5422a") + k.tube("M2 -122C-4 -140 12 -144 10 -134", "#c9602e", 6, 3)
      + k.path("M0 -124C40 -124 54 -86 50 -46C48 -14 28 -4 0 -4C-28 -4 -50 -14 -50 -46C-52 -90 -38 -124 0 -124Z", "#e08a44") + k.path("M0 -66C30 -66 36 -44 32 -26C28 -10 14 -8 0 -8C-16 -8 -30 -12 -33 -28C-36 -46 -28 -66 0 -66Z", "#ffe0ac", 0)
      + [[-18, -46], [0, -46], [18, -46], [-10, -31], [9, -31], [0, -17]].map(([x, y]) => k.egg(x, y, 9.5, 8.5, "#eda33f", 2)).join("")
      + k.egg(-21, -84, 27, 27, "#ffe3b8", 3) + k.egg(22, -88, 29, 29, "#ffe3b8", 3) + eye(-19, -83, 19, "#ff8f2e", 0.68) + eye(21, -87, 21, "#ff8f2e", 0.68)
      + k.path("M-6 -76Q2 -84 9 -76Q8 -60 1 -56Q-5 -62 -6 -76Z", "#ffb52e", 3) + k.tube("M-22 -2L-14 -2M-2 -2L-10 -2M10 -2L18 -2M30 -2L24 -2", "#ff9a2e", 7, 2.5);
    case "pet-cat": return k.tube("M34 -18C72 -10 76 -52 60 -66", "#3d1f8a", 15) + k.path("M0 -72C34 -72 42 -30 36 -4L-36 -4C-42 -30 -34 -72 0 -72Z", "#3d1f8a") + k.egg(-22, -8, 16, 11, "#4a28a0") + k.egg(18, -7, 17, 12, "#d6bdf5")
      + k.path("M-50 -104L-54 -154L-16 -128Z", "#3a1c84") + k.path("M50 -108L46 -160L12 -132Z", "#3a1c84") + k.path("M-44 -112L-46 -140L-26 -126Z", "#ff7fae", 0) + k.path("M42 -116L40 -146L22 -130Z", "#ff7fae", 0)
      + k.path("M0 -136C44 -136 62 -112 58 -86L70 -78L56 -72C44 -56 20 -52 0 -52C-22 -52 -44 -56 -56 -70L-70 -74L-58 -84C-62 -112 -44 -136 0 -136Z", "#4a2aa6") + eye(-25, -98, 17, "#b7e04a", 0.5) + eye(25, -101, 18, "#b7e04a", 0.5)
      + k.egg(-9, -73, 13, 10, "#cbb0f2", 0) + k.egg(10, -73, 13, 10, "#cbb0f2", 0) + k.path("M-7 -84L8 -84L0 -75Z", "#ff6f9a", 2.5) + wire("M-24 -74L-54 -68M-24 -70L-50 -58M25 -74L56 -70M25 -70L52 -60", "#f3e6ff", 2.5) + k.egg(1, -47, 12, 12, GOLD, 3.5);
    case "pet-toad": return k.egg(-46, -26, 22, 24, "#3d8a4e") + k.egg(46, -26, 22, 24, "#3d8a4e") + k.path("M0 -96C46 -96 66 -64 60 -34C54 -8 26 -4 0 -4C-28 -4 -56 -8 -60 -36C-64 -66 -44 -96 0 -96Z", "#7cb84a") + k.egg(0, -30, 38, 22, "#f3e6b8", 0)
      + k.egg(-32, -100, 25, 25, "#7cb84a") + k.egg(33, -104, 27, 27, "#7cb84a") + eye(-31, -100, 17, "#ffa23a", 0.62) + eye(33, -104, 19, "#ffa23a", 0.62)
      + d`<circle cx="33" cy="-104" r="25" fill="none" stroke="${INK}" stroke-width="10"/><circle cx="33" cy="-104" r="25" fill="none" stroke="${GOLD}" stroke-width="5"/>` + wire("M58 -98Q70 -84 62 -66", GOLD, 4, 'stroke-dasharray="1 7"')
      + wire("M-48 -62Q0 -34 48 -66", "#1f4a2e", 5) + dot(-5, -72, 2.5, "#1f4a2e") + dot(7, -72, 2.5, "#1f4a2e") + dot(-46, -52, 7, "#ff8f8a") + dot(47, -55, 7, "#ff8f8a")
      + k.path("M0 -28L-28 -42Q-34 -26 -26 -10Z", "#f02d6d", 3.5) + k.path("M2 -28L30 -42Q36 -26 28 -10Z", "#f02d6d", 3.5) + k.egg(1, -27, 7, 8, GOLD, 3) + k.tube("M-44 -4L-30 -4M30 -4L46 -4", "#ff9f3a", 9, 3);
    case "pet-clinkling": return [[-38, -30], [42, -34], [-44, -58], [46, -62], [-36, -86], [38, -90], [-20, -108], [22, -110], [0, -116]].map(([x, y]) => k.egg(x, y, 19, 19, BRASS) + d`<circle cx="${x}" cy="${y}" r="11" fill="none" stroke="#fff0b0" stroke-width="3" opacity=".8"/>`).join("")
      + k.path("M0 -104C34 -104 44 -66 42 -38C40 -12 22 -4 0 -4C-24 -4 -42 -12 -42 -38C-44 -68 -34 -104 0 -104Z", "#e8944e") + k.path("M0 -64C24 -64 30 -44 28 -28C26 -12 14 -8 0 -8C-16 -8 -28 -14 -28 -30C-28 -48 -22 -64 0 -64Z", "#ffe3b8", 0)
      + k.egg(-34, -100, 11, 11, "#ff7f9c", 3.5) + k.egg(35, -103, 11, 11, "#ff7f9c", 3.5) + eye(-19, -82, 13, "#7a3320", 0.72) + eye(21, -84, 14, "#7a3320", 0.72) + k.path("M-14 -74C-4 -88 12 -84 14 -72C16 -58 2 -52 -8 -56C-18 -60 -18 -68 -14 -74Z", "#ffd9a8", 3) + k.egg(-9, -66, 10, 8.5, "#ff5f8a", 3)
      + k.tube("M-34 -40Q-18 -26 -12 -34M34 -42Q20 -28 13 -34", "#e8944e", 11, 3) + k.tube("M-24 -4L-12 -4M12 -4L24 -4", "#ff8fa6", 9, 3) + twinkle(50, -96, 13);
    case "pet-dragon": return k.path("M-30 -60C-54 -100 -86 -96 -84 -84L-70 -76L-82 -62L-64 -58L-68 -44L-30 -42Z", "#b13fc4") + k.path("M30 -62C54 -104 88 -100 86 -88L72 -80L84 -64L66 -60L70 -46L30 -44Z", "#b13fc4") + k.tube("M34 -14C62 -8 72 -20 66 -34", "#f0603a", 13)
      + k.path("M0 -66C32 -66 42 -30 36 -4L-36 -4C-42 -30 -32 -66 0 -66Z", "#f0603a") + [-46, -32, -18].map((y, i) => k.egg(0, y, 22 + i * 1.5, 8.5, "#ffc65a", 2.5)).join("")
      + k.path("M-28 -132L-32 -158L-12 -140Z", "#ffc65a", 3.5) + k.path("M14 -142L30 -166L34 -132Z", "#ffc65a", 3.5) + k.path("M-9 -140L0 -164L9 -140Z", "#8a3fd0", 3.5)
      + k.path("M0 -146C42 -146 54 -118 50 -94C46 -68 24 -60 0 -60C-26 -60 -48 -68 -50 -94C-54 -120 -42 -146 0 -146Z", "#ff7a42") + eye(-23, -108, 17, "#26b0a4", 0.62) + eye(24, -110, 18, "#26b0a4", 0.62) + k.path("M0 -96C22 -96 28 -84 25 -74C20 -62 -20 -62 -25 -74C-28 -84 -20 -96 0 -96Z", "#ffa24e", 3) + dot(-8, -84, 3, "#8a2a1a") + dot(9, -84, 3, "#8a2a1a")
      + dot(-42, -84, 6, "#ff5f7a") + dot(43, -86, 6, "#ff5f7a") + k.glow(56, -66, 30, "#4dff9a") + k.path("M34 -72C52 -92 58 -72 72 -80C66 -58 50 -54 34 -72Z", "#4dff9a", 3, "#8dffc0", "#14966b") + k.egg(-24, -6, 15, 9, "#ff7a42") + k.egg(24, -6, 15, 9, "#ff7a42");
    default: {
      const wing = k.path("M8 -10C20 -62 62 -92 88 -84C98 -60 92 -20 76 0C52 4 28 2 8 -4Z", "#7b4bf0", 6, k.along([[0, "#59d8ff"], [0.45, "#6a5cf5"], [0.8, "#f04fd8"], [1, "#ff8fe0"]], 10, 0, 88, -70), INK)
        + k.path("M8 4C34 8 58 12 66 26C64 44 48 60 40 70C28 52 14 34 8 14Z", "#ffc65a", 6, k.along([[0, "#4fe0c0"], [0.5, "#b8dc5a"], [1, "#ffb53a"]], 10, 6, 52, 60), INK)
        + wire("M12 -10L80 -78M12 -8L90 -40M12 -6L78 -4M40 -38Q56 -26 54 -6M58 -60Q76 -44 78 -8M12 10L62 30M12 14L42 64M34 10Q40 26 26 40", INK, 3.5) + dot(66, -44, 13, "#1a0c3a") + `<path d="M66 -57A13 13 0 0 1 66 -31A17 17 0 0 0 66 -57Z" fill="#ffe9a8"/>`;
      return k.glow(0, -10, 120, "#7a5cff", 0.75) + wing + `<g transform="scale(-1 1)">${wing}</g>` + k.tube("M-6 -40C-10 -62 -22 -66 -28 -62M6 -40C12 -64 24 -68 30 -62", GOLD, 4, 2.5)
        + k.egg(0, 22, 9, 26, "#b79af0") + wire("M-7 14L7 14M-7 24L7 24M-6 34L6 34", CREAM, 4) + k.egg(0, -8, 14, 15, "#d9c6ff") + k.egg(0, -30, 21, 19, "#eadcff") + eye(-9, -30, 8.5, "#2a1746", 0.8) + eye(10, -31, 9, "#2a1746", 0.8) + dot(-17, -21, 4, "#ff9ac0") + dot(18, -22, 4, "#ff9ac0") + twinkle(-58, 60, 13) + twinkle(80, 44, 16);
    }
  }
}

/** The brim sits on the origin; `r` is the head's half width there. */
export function hatArt(k: Ink, id: string, r: number): string {
  if (id === "hat-comet") {
    const prong = (x: number, h: number, w: number) => k.path(d`M${x - w} -16Q${x + (x < 0 ? -10 : x > 0 ? 10 : 0)} ${-h * 0.5} ${x + (x < 0 ? -9 : x > 0 ? 9 : 0)} ${-h}Q${x + w * 1.4} ${-h * 0.4} ${x + w} -16Z`, GOLD, 4);
    return k.path(d`M${-r * 0.92} -14C${-r * 0.86} -62 ${-r * 0.4} -78 4 -78C${r * 0.5} -78 ${r * 0.86} -58 ${r * 0.94} -14Z`, "#4434c0") + [[-0.5, -38], [0.1, -60], [0.52, -36], [-0.16, -34]].map(([x, y]) => k.path(star(x * r, y, 6), "#fff0b8", 0, "#ffe9a0")).join("")
      + prong(-r * 0.82, 66, 13) + prong(-r * 0.42, 60, 12) + prong(0, 98, 17) + prong(r * 0.44, 62, 12) + prong(r * 0.84, 72, 13)
      + k.tube(d`M${-r * 1.02} -14Q0 14 ${r * 1.02} -14`, "#ffb52e", 19) + k.egg(0, -1, 10, 12, "#3df08e", 3.5) + k.shine(3, -6, 3, 4)
      + [[-r * 0.92, -74, "#8fe8ff"], [-r * 0.44, -68, "#fff3c0"], [0, -108, "#fff3c0"], [r * 0.46, -70, "#fff3c0"], [r * 0.95, -80, "#8fe8ff"]].map(([x, y, c]) => k.path(star(x as number, y as number, y === -108 ? 17 : 11), c as string, 3.5)).join("")
      + `<path d="${d`M${-r * 1.28} -34C${-r * 0.7} 26 ${r * 0.8} 20 ${r * 1.42} -52`}" fill="none" stroke="${k.along([[0, "#c77dff", 0], [0.6, "#ff9ae8", 0.6], [1, "#ffffff"]], -r * 1.28, 0, r * 1.42, 0)}" stroke-width="9" stroke-linecap="round"/>` + k.glow(r * 1.42, -54, 42, "#ffb3f0", 1) + k.path(star(r * 1.42, -54, 15, 0.3), "#fff8d8", 3);
  }
  const lamp = id === "hat-lantern", main = lamp ? "#1f8a92" : "#e8487f", band = lamp ? "#ff9340" : "#5a2fa8";
  const cone = lamp
    ? d`M${-r * 0.84} -4C${-r * 0.7} -60 ${-r * 0.52} -110 ${-r * 0.1} -140C${r * 0.32} -170 ${r * 0.98} -150 ${r * 1.12} -104C${r * 1.0} -118 ${r * 0.78} -122 ${r * 0.62} -108C${r * 0.44} -88 ${r * 0.7} -50 ${r * 0.84} -4Q0 24 ${-r * 0.84} -4Z`
    : d`M${-r * 0.84} -4C${-r * 0.72} -46 ${-r * 0.66} -64 ${-r * 0.5} -74C${-r * 0.56} -98 ${-r * 0.2} -138 ${r * 0.2} -142C${r * 0.66} -146 ${r * 0.9} -112 ${r * 0.76} -84C${r * 0.7} -72 ${r * 0.5} -78 ${r * 0.54} -92C${r * 0.44} -104 ${r * 0.34} -90 ${r * 0.44} -72C${r * 0.62} -58 ${r * 0.74} -32 ${r * 0.84} -4Q0 24 ${-r * 0.84} -4Z`;
  const folds = lamp ? d`M${-r * 0.4} -80Q0 -66 ${r * 0.42} -86M${-r * 0.2} -118Q${r * 0.16} -108 ${r * 0.46} -126` : d`M${-r * 0.5} -72Q${-r * 0.06} -56 ${r * 0.38} -74M${-r * 0.3} -106Q0 -94 ${r * 0.24} -108`;
  const lx = r * 1.1;
  return k.path(d`M${-r * 1.52} ${lamp ? -4 : -16}C${-r * 1.2} ${lamp ? -28 : -30} ${r * 1.1} -34 ${r * 1.52} ${lamp ? -12 : -22}C${r * 1.5} 10 ${r * 0.7} 26 0 25C${-r * 0.8} 25 ${-r * 1.56} 14 ${-r * 1.52} ${lamp ? -4 : -16}Z`, main, 5)
    + k.path(cone, main, 5) + wire(folds, mix(main, "#2a1060", 0.45), 5, 'opacity=".7"')
    + k.path(d`M${-r * 0.84} -8Q0 18 ${r * 0.84} -8L${r * 0.77} -31Q0 -6 ${-r * 0.77} -31Z`, band, 4)
    + (lamp
      ? k.tube(d`M${lx} -104L${lx} -86`, GOLD, 4, 2.5) + k.glow(lx, -62, 74, "#ffc24a", 1) + k.path(d`M${lx - 13} -80L${lx + 13} -80Q${lx + 22} -62 ${lx + 13} -44L${lx - 13} -44Q${lx - 22} -62 ${lx - 13} -80Z`, "#fff2b0", 4, "#fff6c8") + k.path(d`M${lx} -72Q${lx + 9} -60 ${lx} -50Q${lx - 9} -60 ${lx} -72Z`, "#ff9a2e", 0) + k.tube(d`M${lx - 15} -82L${lx + 15} -82M${lx - 13} -43L${lx + 13} -43`, BRASS, 7, 3)
        + k.path(d`M${-r * 0.4} -12Q${-r * 0.6} -34 ${-r * 0.36} -26Q${-r * 0.12} -40 ${-r * 0.2} -10Q${-r * 0.2} 4 ${-r * 0.31} -6Q${-r * 0.42} 6 ${-r * 0.4} -12Z`, GOLD, 3)
      : k.path(d`M${r * 0.5} -14Q${r * 0.9} -30 ${r * 1.14} -66Q${r * 0.58} -66 ${r * 0.42} -16Z`, "#8fc24a", 4) + k.path(d`M${r * 0.56} -12Q${r * 1.0} -8 ${r * 1.3} -36Q${r * 0.86} -44 ${r * 0.5} -18Z`, "#a9d85c", 4) + k.egg(r * 0.36, -8, 13, 13, GOLD, 4) + dot(r * 0.36 - 4, -8, 2, "#8a4a2b") + dot(r * 0.36 + 4, -8, 2, "#8a4a2b")
        + k.path(d`M${-r * 0.42} -62L${-r * 0.2} -64L${-r * 0.18} -44L${-r * 0.4} -42Z`, "#ffc27a", 3.5));
}

/** Guild badge, 60 wide, centred. */
export function badgeArt(k: Ink, id: string, [one, two]: readonly [string, string]): string {
  const e = (x: number, y: number) => dot(x, y, 2.8, "#1d0d2e");
  const face = id === "guild-cinderfox" ? k.path("M-19 -14L-20 -26L-8 -17Q0 -20 8 -17L20 -26L19 -14Q18 4 0 17Q-18 4 -19 -14Z", one, 3) + k.path("M-17 -4Q-6 0 0 17Q6 0 17 -4Q14 8 0 17Q-14 8 -17 -4Z", "#fff3dc", 0, "#fff3dc") + e(-7, -4) + e(7, -4) + dot(0, 14, 3.2, "#1d0d2e")
    : id === "guild-mossbear" ? k.egg(-14, -13, 8, 8, one, 3) + k.egg(14, -13, 8, 8, one, 3) + k.egg(0, 1, 19, 17, one, 3) + k.egg(0, 8, 10, 7.5, "#f3ffd0", 0) + e(-8, -2) + e(8, -2) + k.egg(0, 5, 4, 3, "#1d0d2e", 0) + wire("M0 -15Q0 -26 9 -27", "#d8ff7a", 4)
    : id === "guild-moonhare" ? k.path("M-12 -4C-20 -34 -4 -32 -3 -8M3 -8C4 -32 20 -34 12 -4Z", two, 3) + k.egg(0, 5, 16, 14, two, 3) + e(-6, 3) + e(6, 3) + dot(0, 9, 2.6, "#ff7f9c") + dot(-11, 9, 3, "#ffb3cc") + dot(11, 9, 3, "#ffb3cc")
    : k.path("M-20 0C-20 -16 4 -18 12 -6C16 -2 19 -8 17 -16Q25 -18 27 -9Q24 -2 20 2C14 16 -20 18 -20 0Z", one, 3) + k.path("M-18 5Q-4 12 12 6Q0 15 -14 10Z", "#eaffff", 0, "#eaffff") + e(-10, -2) + wire("M-6 -16Q-8 -25 -14 -23M-6 -16Q-4 -25 2 -23", two, 4);
  return k.egg(0, 0, 32, 32, GOLD, 4) + d`<circle r="25" fill="${mix(two, "#321a78", 0.66)}" stroke="${lineOf(GOLD)}" stroke-width="2.5"/>` + face;
}
