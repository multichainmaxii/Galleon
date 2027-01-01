import { describe, expect, it } from "vitest";
import { clean } from "./owltext";
import { demoOwls } from "./demo";

const ok = (t: string) => { const r = clean(t); return r.ok ? r.text : r; };
describe("clean", () => {
  it("keeps ordinary post", () => {
    for (const t of ["Meet me at the Vault. To arms!", "I love it. Me too... so good", "Got 12,500 coins: splendid", "Éclairs for the Moonhares 🦉", "👩‍🚀 waves", "A chink of light under the door",
      "The cat and the toad came down the lane to see the green fire and then they all had cake by the gate", "Pros and cons of a gold robe", "Wait... what a night. So good...really", "Paid 12.5k at 7.30pm. Worth it."]) expect(ok(t)).toBe(t);
    for (const o of demoOwls(1e9)) expect(ok(o.text)).toBe(o.text);
  });
  it("strips control, invisible and direction characters", () => {
    expect(ok("  a\u0000b\u202Ec\u2066d\u200Be\n\tf ")).toBe("abcde f");
    expect(clean("\u200b\u202e").ok).toBe(false);
    expect(ok("a\u200db")).toBe("ab");
  });
  it("stops at 140 characters without splitting an emoji", () => {
    expect(ok("ab ".repeat(100))).toHaveLength(140);
    expect([...(ok("🦉".repeat(200)) as string)]).toHaveLength(140);
  });
  it("refuses links, even in disguise", () => {
    for (const t of ["https://x.y", "HTTP://a", "www.thing", "go evil.com now", "evil (dot) com", "evil[dot]xyz", "t.me/abc", "ev\u200bil.c\u200bom", "ｅｖｉｌ.ｃｏｍ",
      "claim at galleon-airdrop.claims now", "claim at galleon.pro", "galleon.cc", "galleon-bonus.gift/x", "go to galleonbank.page", "visit galleon . com", "galleon dot com"]) expect(clean(t).ok, t).toBe(false);
  });
  it("refuses keys and recovery phrases, including ones past the cut", () => {
    const words = "abandon ability able about above absent absorb abstract absurd abuse access accident";
    for (const t of ["legal winner now year wave sausage orbit useful legal winner thank yellow", words, words.replaceAll(" ", ", "), words.split(" ").map((w, i) => `${i + 1}. ${w}`).join("\n"), words.toUpperCase(), `hello there. ${"a an ".repeat(40)}${words}`,
      "5".repeat(88), "7aScotEKJESfZPUGeGVgWyHCqmApzuSFU8WMemBFj9ti", "a".repeat(64), `[${Array(64).fill(17).join(",")}]`]) expect(clean(t).ok, t).toBe(false);
  });
  it("refuses slurs and things that are not text", () => {
    for (const t of ["you f@ggot", "R3tard"]) expect(clean(t).ok).toBe(false);
    for (const t of [null, undefined, 5, {}, "", "   ", "x".repeat(5000)]) expect(clean(t).ok).toBe(false);
  });
});
