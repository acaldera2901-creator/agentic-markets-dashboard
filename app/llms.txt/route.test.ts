import { describe, expect, it } from "vitest";
import { GET } from "./route";
import { LEARN_GUIDES } from "@/lib/learn-links";

describe("/llms.txt (#SEO-AEO-1216)", async () => {
  const res = await GET();
  const body = await res.text();

  it("is plain text", () => {
    expect(res.headers.get("content-type")).toBe("text/plain; charset=utf-8");
  });

  it("links the key pages and every guide", () => {
    for (const path of ["/predictions", "/football-predictions-today", "/tennis-predictions-today", "/history", "/how-it-works", "/blog", "/it/tools"]) {
      expect(body).toContain(`(https://www.betredge.com${path})`);
    }
    for (const g of LEARN_GUIDES) expect(body).toContain(`(https://www.betredge.com/blog/${g.slug})`);
  });

  it("speaks the site's lexicon and links no noindex language", () => {
    expect(body).toContain("eligible pre-match predictions");
    expect(body).not.toMatch(/\bpicks?\b|confidence|11 languages|hreflang/i);
    expect(body).not.toMatch(/betredge\.com\/(es|fr|de|pt|nl|pl|tr|sv|ru)\//);
  });
});
