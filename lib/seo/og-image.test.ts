import { describe, expect, it } from "vitest";
import { DEFAULT_OG_IMAGE } from "./og-image";
import { hubMetadata, toolMetadata } from "@/lib/tools/seo";

// Routes that declare their own openGraph replace the root one, image included (#SEO-AEO-1216).
describe("default share image on routes with their own openGraph", () => {
  it("tool pages and hubs carry the 1200x630 default", () => {
    for (const meta of [toolMetadata("ev-calculator", "en"), hubMetadata("it")]) {
      expect(meta.openGraph?.images).toEqual([DEFAULT_OG_IMAGE]);
    }
    expect(DEFAULT_OG_IMAGE).toMatchObject({ url: "/opengraph-image", width: 1200, height: 630 });
  });
});
