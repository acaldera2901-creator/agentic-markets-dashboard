// #EMAIL-SENDER-IDENTITY-0824 — la riga di identità del mittente e' l'unica cosa
// che tiene insieme i footer di TUTTE le email. Questi test esistono perche' e' gia'
// divergita una volta (PR #221: env con un'identita', sito con un'altra) e perche'
// il requisito e' esplicito: la societa' operativa non deve comparire nelle email.
import { describe, it, expect } from "vitest";
import { impressumLine, LEGAL_ENTITY, PRIVACY_CONTROLLER } from "./legal-entity";
import { activationEmail, welcomeEmail, receiptEmail } from "./email";

describe("impressumLine", () => {
  it("dichiara marchio e indirizzo di corrispondenza", () => {
    expect(impressumLine()).toBe("Betredge · 66 Paul Street, London EC2A 4NA");
  });

  it("NON nomina la societa' operativa ne' la sede svizzera", () => {
    const line = impressumLine().toLowerCase();
    for (const vietato of ["maven", "agency ag", "blegistrasse", "baar", "che-", "uid"]) {
      expect(line, vietato).not.toContain(vietato);
    }
  });

  it("non promette una sede legale che non c'e'", () => {
    // 66 Paul Street e' una casella di corrispondenza: il footer non deve
    // presentarla come sede legale o registro.
    const line = impressumLine().toLowerCase();
    for (const vietato of ["registered office", "sede legale", "company no", "reg. no"]) {
      expect(line, vietato).not.toContain(vietato);
    }
  });
});

describe("tutte le email mostrano la stessa identita'", () => {
  const line = impressumLine();

  it("attivazione (transazionale) la include", () => {
    expect(activationEmail("https://www.betredge.com/x").html).toContain(line);
  });

  it("welcome la include", () => {
    expect(welcomeEmail().html).toContain(line);
  });

  it("ricevuta la include", () => {
    const r = receiptEmail(999, "EUR", "base", "2026-09-24", "en");
    expect(r.html).toContain(line);
  });

  it("nessuna email transazionale nomina la societa' operativa", () => {
    for (const html of [
      activationEmail("https://www.betredge.com/x").html,
      welcomeEmail().html,
    ]) {
      expect(html.toLowerCase()).not.toContain("maven");
    }
  });
});

describe("LEGAL_ENTITY", () => {
  it("non espone piu' campi di registro che il footer non deve dichiarare", () => {
    expect(Object.keys(LEGAL_ENTITY).sort()).toEqual(
      ["brand", "contactEmail", "correspondence", "senderName"].sort(),
    );
  });
});

// #SITE-ENTITY-0824 — guardia sulle superfici PUBBLICHE. La societa' operativa non
// deve comparire in nessuna pagina o componente che l'utente legge. Il test guarda
// il SORGENTE: se qualcuno riscrive l'entita' a mano invece di usare LEGAL_ENTITY,
// diventa rosso prima del deploy. E' gia' successo quattro volte — app/terms,
// app/privacy, components/SiteFooter e app/widget avevano ognuno la propria copia.
//
// #LEGAL-STEVE-1207 — decisione di Andrea del 07/12: le pagine legali sono esattamente
// i doc di dicembre, che nominano "BetRedge, 66 Paul Street, London" come titolare
// (privacy) e come controparte (affiliati). Supera #PRIVACY-CONTROLLER-0915: la
// guardia ora vale per TUTTA /privacy (niente piu' ritaglio della §1) e copre anche
// /affiliates/terms.
function leggi(file: string): string {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { readFileSync } = require("node:fs") as typeof import("node:fs");
  return readFileSync(`${process.cwd()}/${file}`, "utf8");
}

describe("nessuna superficie pubblica nomina la societa' operativa", () => {
  const SUPERFICI = [
    "components/SiteFooter.tsx",
    "app/privacy/page.tsx",
    "app/terms/page.tsx",
    "app/affiliates/terms/page.tsx",
    "app/widget/page.tsx",
  ];
  const VIETATI = [/maven\s*agency/i, /blegistrasse/i, /CHE&#8209;193/i, /CHE-193/i];

  it("nessuna nomina la societa', la sede o il numero di registro", () => {
    for (const file of SUPERFICI) {
      const src = leggi(file);
      for (const vietato of VIETATI) {
        expect(src, `${file} contiene ${vietato}`).not.toMatch(vietato);
      }
    }
  });

  it("nessuna usa PRIVACY_CONTROLLER", () => {
    for (const file of SUPERFICI) {
      expect(leggi(file), `${file} usa PRIVACY_CONTROLLER`).not.toMatch(/PRIVACY_CONTROLLER/);
    }
  });

  // NB: si pretende un IMPORT vero, non la stringa "legal-entity" da qualche parte.
  // La prima versione di questo test passava perche' trovava il nome del modulo
  // dentro un commento, mentre l'import mancava davvero (lo ha beccato tsc).
  it("tutte importano LEGAL_ENTITY invece di riscrivere l'identita'", () => {
    for (const file of SUPERFICI) {
      expect(leggi(file), file).toMatch(/import\s*\{[^}]*LEGAL_ENTITY[^}]*\}\s*from\s*"@\/lib\/legal-entity"/);
    }
  });
});

// #LEGAL-STEVE-1207 — titolare e controparte come nei doc di dicembre, presi da LEGAL_ENTITY.
describe("pagine legali: titolare e controparte come nei doc di dicembre", () => {
  it("/privacy: intestazione e §1 dichiarano BetRedge come titolare", () => {
    const src = leggi("app/privacy/page.tsx");
    expect(src).toContain("Data controller:</strong> {LEGAL_ENTITY.brand}, {LEGAL_ENTITY.correspondence}.");
    const inizio = src.indexOf(">1. Controller and contact</h2>");
    expect(inizio, "app/privacy/page.tsx: sezione '1. Controller and contact' non trovata").toBeGreaterThan(-1);
    const sezione = src.slice(inizio, src.indexOf("</section>", inizio));
    expect(sezione).toContain("BetRedge is the data controller for personal data processed in connection with the BetRedge platform");
  });

  it("/affiliates/terms: controparte e pagatore BetRedge", () => {
    expect(leggi("app/affiliates/terms/page.tsx")).toContain(
      "Contracting party and payer:</strong> {LEGAL_ENTITY.brand}, {LEGAL_ENTITY.correspondence}.",
    );
  });

  // #EMAIL-SENDER-IDENTITY-0824 (Jo) resta in vigore: la societa' non compare nei footer email.
  it("il titolare societario resta fuori dai footer delle email", () => {
    for (const html of [
      activationEmail("https://www.betredge.com/x").html,
      welcomeEmail().html,
      receiptEmail(999, "EUR", "base", "2026-09-24", "en").html,
    ]) {
      for (const vietato of [PRIVACY_CONTROLLER.name, PRIVACY_CONTROLLER.uid, "Blegistrasse"]) {
        expect(html, vietato).not.toContain(vietato);
      }
    }
  });
});
