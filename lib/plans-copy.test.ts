// lib/plans-copy.test.ts — claim tolti dalla pagina piani, nelle cinque lingue.

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it, expect } from "vitest";

const REPO_ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = readFileSync(join(REPO_ROOT, "app/app/page.tsx"), "utf8");

// #CLAIMS-FIX-0928 — claim tolti dalla pagina piani: «Most popular» su Base
// (nessun pagante reale su cui basarlo) e il lessico da tipster «value bet» /
// «stake» / «betting desk». La guardia legge il sorgente di ClassicPlans e del
// suo copy senza i commenti (che citano le frasi tolte per spiegare perché) e le
// chiavi plans_flow1_desc / plans_base_desc nelle cinque lingue.
describe("pagina piani senza claim non sostenuti", () => {
  const plansPage = ["components/classic/ClassicPlans.tsx", "lib/classic/plans-copy.ts"]
    .map((f) => readFileSync(join(REPO_ROOT, f), "utf8"))
    .join("\n")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\/\/.*$/gm, "");
  const keyLines = src.split("\n").filter((l) => /plans_flow1_desc:|plans_base_desc:/.test(l));

  it("la guardia non è vuota", () => {
    expect(plansPage).toMatch(/clp-pro-name/);
    expect(plansPage).toMatch(/BetRedge Pro/);
    expect(keyLines.length).toBe(10); // 2 chiavi × 5 lingue
  });

  it("nessun superlativo di popolarità su nessun piano", () => {
    expect(plansPage).not.toMatch(/popular|popolare|populaire|популярный/i);
  });

  it("niente «stake» né «value bet» nel copy dei piani", () => {
    expect(plansPage).not.toMatch(/stake|value bet/i);
    for (const l of keyLines) expect(l).not.toMatch(/value bet|desk/i);
  });
});
