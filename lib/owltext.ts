/** Keeps owl post friendly and safe. Run on the way out and again on the way in. */
export const OWL_LIMIT = 140;
export type Cleaned = { ok: true; text: string } | { ok: false; reason: string };

/** Control, zero-width, direction-changing, tag and other invisible characters. */
const HIDDEN = /[\p{Cc}\p{Cf}\p{Co}\p{Cs}\u2028\u2029\u115F\u1160\u3164\uFFA0]/gu;
/** Any name.ending counts as a link, whatever the ending: new ones appear every month. A full stop followed by a space is just a sentence. */
const LINK = /(?:https?|ftp|ipfs|javascript)\s*:|:\/\/|www\s*\.|[a-z0-9-]{2,}\.[a-z]{2,}|\b(?:t|x)\.(?:me|com|co)\b|[a-z0-9-]\s+\.\s*[a-z]{2,}|[a-z0-9-]\s?[([{]\s?(?:dot|\.)\s?[)\]}]\s?[a-z]{2,}|\bdot\s+(?:com|net|org|io|xyz|app|fun)\b/iu;
/** Base58 keys and signatures, and long hex. */
const KEYLIKE = /[1-9A-HJ-NP-Za-km-z]{32,}|(?:0x)?[0-9a-f]{40,}/i;
/** A key exported as a list of byte values. */
const BYTES = /(?:\d{1,3}\s*,\s*){15,}\d{1,3}/;
const SLURS = [
  /\bn[i1!]+gg+(?:[e3]+r+|[a@]+h?)s?\b/, /\bf[a@]+gg?(?:[o0]t)?s?\b/, /\bk[i1]kes?\b/, /\bsp[i1]cs?\b/, /\bch[i1]nks?\b(?! (?:in|of)\b)/,
  /\btr[a@]nn(?:y|ies)\b/, /\br[e3]t[a@]rd(?:ed|s)?\b/, /\bc[o0]{2}ns?\b/, /\bg[o0]{2}ks?\b/, /\bw[e3]tb[a@]cks?\b/, /\bp[a@]kis?\b/, /\bdyk[e3]s?\b/,
];

/**
 * Could this be a wallet recovery phrase? Those are twelve or more plain words of 3 to 8 letters
 * in a row. Ordinary sentences almost never run that long without an "a", "to" or "the", none of
 * which are recovery words; numbering, commas and line breaks between words do not hide one.
 */
function looksLikePhrase(text: string): boolean {
  let run = 0;
  for (const word of text.toLowerCase().split(/[\s,;|/_-]+|\b\d{1,2}[.):]?(?=\s|$)/)) {
    if (!word) continue;
    if (/^[a-z]{3,8}$/.test(word) && !COMMON.has(word)) {
      if (++run >= 12) return true;
    } else run = 0;
  }
  return false;
}
/** Everyday words that are not on the recovery word list, so they break a run. */
const COMMON = new Set(("the and for are was were his her its our your you him they them their this these those not but had has have been being " +
  "from with will would could should who whom whose which where why how did does than then there here out off any all let got get goes going went " +
  "too yes now may might shall into onto upon over very more most some many much every each just like what when").split(" ")
  .filter((w) => !["now", "you", "will", "that", "this", "there", "then", "they", "all", "any", "have", "into", "just", "like", "more", "much", "off", "over", "shall", "upon", "very", "what", "when", "where", "such", "some", "get", "between", "about", "above", "each", "same", "side"].includes(w)));

/** Folds accents and look-alike widths so slurs and links cannot hide behind them. */
const fold = (text: string) => text.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();

export function clean(input: unknown): Cleaned {
  if (typeof input !== "string") return { ok: false, reason: "Your owl needs a few words to carry." };
  // Anything far too long is refused before the patterns run over it.
  if (input.length > 4000) return { ok: false, reason: `Owls carry up to ${OWL_LIMIT} characters.` };
  const spaced = input.normalize("NFC").replace(/[\s\u2028\u2029]+/gu, " ").replace(HIDDEN, (c) => (c === "\u200d" ? c : ""));
  // Joiners stay only between emoji, where they are part of the picture.
  const all = spaced.replace(/(?<![\p{Extended_Pictographic}\p{Emoji_Modifier}\uFE0F])\u200d|\u200d(?!\p{Extended_Pictographic})/gu, "").replace(/\s+/g, " ").trim();
  if (!all) return { ok: false, reason: "Your owl needs a few words to carry." };
  // Check the whole message, so cutting it short cannot hide half a secret.
  const plain = fold(all);
  if (KEYLIKE.test(all) || BYTES.test(all) || looksLikePhrase(plain)) {
    return { ok: false, reason: "That looks like a key or a recovery phrase. Never send one to anybody, not even by owl." };
  }
  if (LINK.test(plain)) return { ok: false, reason: "Owls do not carry links. If that was not one, leave a space after each full stop." };
  if (SLURS.some((s) => s.test(plain))) return { ok: false, reason: "The owl has refused that one. Try something kinder." };
  return { ok: true, text: [...all].slice(0, OWL_LIMIT).join("").replace(/\u200d$/u, "").trim() };
}
