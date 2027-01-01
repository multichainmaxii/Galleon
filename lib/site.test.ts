import { expect, it } from "vitest";
import { siteUrl } from "./site";

it("forgives how the address was typed", () => {
  for (const typed of ["galleon.bond", "https://galleon.bond/", " https://galleon.bond/x "]) expect(siteUrl({ NEXT_PUBLIC_SITE_URL: typed })).toBe("https://galleon.bond");
});
it("previews name themselves and localhost never reaches the public site", () => {
  expect(siteUrl({ NEXT_PUBLIC_SITE_URL: "https://galleon.bond", VERCEL: "1", VERCEL_ENV: "preview", VERCEL_URL: "p.vercel.app" })).toBe("https://p.vercel.app");
  expect(siteUrl({ NEXT_PUBLIC_SITE_URL: "http://localhost:3000", VERCEL: "1", VERCEL_PROJECT_PRODUCTION_URL: "galleon.bond" })).toBe("https://galleon.bond");
  expect(siteUrl({ NEXT_PUBLIC_SITE_URL: "http://localhost:3000" })).toBe("http://localhost:3000");
});
