import { describe, expect, it } from "vitest";
import { acceptable } from "./teller";

describe("the teller's remark", () => {
  it("passes a short remark in voice", () => {
    expect(acceptable("Seventeen marks against, and none of them mine. The dies are broken, which is more than most can say.")).toBe(true);
  });
  it("refuses nothing at all, and anything long", () => {
    expect(acceptable(null)).toBe(false);
    expect(acceptable("Hm.")).toBe(false);
    expect(acceptable(Array(60).fill("coin").join(" "))).toBe(false);
  });
  it("refuses advice, links and markup", () => {
    expect(acceptable("A fine coin; you should buy it before the others do, I think.")).toBe(false);
    expect(acceptable("This one is safe to hold, in the opinion of the bank.")).toBe(false);
    expect(acceptable("Take your business to example.com and see how they count it.")).toBe(false);
    expect(acceptable("*peers over spectacles* It rings true on the counter, I suppose.")).toBe(false);
  });
});
