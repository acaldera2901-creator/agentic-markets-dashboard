// lib/plans-hook-copy.test.ts — #PLANS-HOOK-C-0928
//
// Il gancio C sulla pagina piani: il disclaimer sul mercato sta in coda; da
// anonimo il bottone vende il piano invece di chiedere la registrazione; le
// feature parlano di esito, non di gergo. Guardia sul sorgente della pagina
// (ClassicPlans e il suo copy), come plans-copy.test.ts.

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it, expect } from "vitest";
import { plansCopy } from "@/lib/classic/plans-copy";

const REPO_ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (f: string) => readFileSync(join(REPO_ROOT, f), "utf8");
const noComments = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");

const src = read("app/app/page.tsx");
const plansPage = noComments(read("components/classic/ClassicPlans.tsx"));
const copy = noComments(read("lib/classic/plans-copy.ts"));

const keyLines = (key: string) => src.split("\n").filter((l) => new RegExp(`^\\s+${key}:`).test(l));

describe("coda della pagina piani", () => {
  it("il disclaimer sul mercato resta, ma in coda alla pagina", () => {
    const footnotes = keyLines("plans_footnote");
    expect(footnotes.length).toBe(5);
    for (const l of footnotes) {
      expect(l).toMatch(/18\+/);
      expect(l).toMatch(/market|mercato|mercado|marché|рынок/i);
      // «calibrate» è un claim che entra solo con la firma di ml-engineer-agentic
      expect(l).not.toMatch(/calibrat|калибров/i);
    }
    // dopo i due piani (l'ultimo è Free)
    const lastPlan = plansPage.lastIndexOf('id="clp-free-name"');
    const footnoteAt = plansPage.indexOf("{footnote}");
    expect(lastPlan).toBeGreaterThan(0);
    expect(footnoteAt).toBeGreaterThan(lastPlan);
  });

  // #PLANS-FLOW-OFF-0928 — Andrea, 28/09: via la strip 01–04 sotto le card.
  it("la strip 01/02/03/04 (Signal/Explain/Decide/Track) non è più resa", () => {
    expect(plansPage).not.toMatch(/plan-flow/);
    expect(src).not.toMatch(/\bt\w*\.plans_flow\d/);
  });
});

describe("CTA da anonimo", () => {
  it("vende il piano, non chiede più «crea profilo prima»", () => {
    // né la chiave nei blocchi di traduzione, né un uso `t.crypto_create_first`
    // (il commento che spiega la rimozione può citarla)
    expect(src).not.toMatch(/crypto_create_first:|t\.crypto_create_first/);
    expect(plansCopy("en").ctaStart).toBe("Start with Pro");
    expect(plansCopy("en").freeStart).toBe("Start free");
    expect(plansPage).toMatch(/c\.ctaStart/);
    expect(plansPage).toMatch(/c\.freeStart/);
  });
});

describe("feature in linguaggio di esito, non di gergo", () => {
  it("niente «Live V4», «Model Edges», «Deep Analysis», «stake», «value bet» nelle card", () => {
    expect(plansPage + copy).not.toMatch(/Live V4|Model Edges|Deep Analysis|\+EV|stake|value bet/i);
  });

  it("nessun superlativo di popolarità", () => {
    expect(plansPage + copy).not.toMatch(/popular|popolare|populaire|популярный/i);
  });
});
