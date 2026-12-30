import { describe, it, expect } from "vitest";
import { BET_MENU_ORDER, PARTNERS, PARTNER_OFFERS, offerFor, PARTNERS_COPY, PARTNER_TAGLINES, partnerLogoByName, partnersFor, pickPartnersLang, sortBooksForMenu, targetUrlFor } from "@/lib/partners";
import { BETWINNER_GEO_URLS, CASEA_FALLBACK_URL, CASEA_GEO_URLS, GEO_LANDING_PARTNERS, HOLLYWIN_GEO_URLS, IBET_GEO_URLS } from "@/lib/affiliate";

const LANGS = ["it", "en", "es", "fr", "ru"] as const;
// #PARTNERS-N1-1230 — literal on purpose, see the test below.
const N1_CA = {
  slotlounge: "https://slotloungemedia.com/n1quvaokmg",
  jet4bet: "https://jet4betmedia.com/n1bdjk81vk",
  goldex: "https://goldexcasino.media/n1dypmhlzg",
  luckyhunter: "https://luckyhunter.media/n1dyomm0go",
};

describe("partners catalog", () => {
  it("has exactly the approved partners, no Stake/Roobet", () => {
    const ids = PARTNERS.map((p) => p.id).sort();
    expect(ids).toEqual(["beazt", "betscore", "betwinner", "casea", "felicebet", "fortuneplay", "ggbet", "goldex", "hollywin", "ibet", "jet4bet", "luckyhunter", "n1bet", "pubs", "rollxo", "slotlounge", "slotsbonus", "stonevegas", "tonybet", "ultrapari", "velobet", "wildz", "ybets"]);
  });

  // #PARTNERS-NO-FEATURED (2026-07-29, Andrea): sono tutti partner, nessuno
  // sportsbook va in evidenza sopra gli altri. Sostituisce l'asserzione
  // precedente ("FortunePlay è l'unico featured").
  it("marks no partner as featured", () => {
    expect(PARTNERS.filter((p) => p.featured).map((p) => p.id)).toEqual([]);
  });

  // #PARTNER-FELICEBET: il logo può essere raster se è così che lo fornisce il
  // partner (felicebet.png) — l'invariante è che punti dentro /logos, non il formato.
  it("every partner has a logo in /logos, a valid category and a default https link", () => {
    for (const p of PARTNERS) {
      expect(p.logo).toMatch(/^\/logos\/.+\.(svg|png|webp)$/);
      expect(["sportsbook", "casino"]).toContain(p.category);
      // #GEO-PARTNERS-ALWAYS-0917 → #PARTNER-BETWINNER-0924. L'invariante non è più
      // «`url` obbligatorio su tutti» ma «nessuna riga senza un link da aprire»:
      // o c'è `url` (vale ovunque) o c'è almeno una geo in `geoUrls` (e allora il
      // partner esiste solo lì). Una riga con nessuno dei due è una voce morta.
      if (p.url !== undefined) expect(p.url, `${p.id}: url non https`).toMatch(/^https:\/\//);
      for (const u of Object.values(p.geoUrls ?? {})) expect(u).toMatch(/^https:\/\//);
      expect(p.url ?? Object.values(p.geoUrls ?? {})[0], `${p.id} senza nessun link`).toMatch(/^https:\/\//);
    }
  });

  // #GEO-PARTNERS-ALWAYS-0917 / #CASEA-ALWAYS-0917 (17/09, Andrea) — la vetrina
  // (/partners + riga loghi del footer) non nasconde più nessun partner per geo,
  // esattamente come il menu "Piazza la scommessa" dal giro precedente dello stesso
  // giorno. La geo decide solo QUALE link apre Casea, l'unica con un mid per paese.
  describe("partnersFor(country) — nessuno sparisce, la geo sceglie solo il link", () => {
    const idsIn = (cc: string | null | undefined) => partnersFor(cc).map((p) => p.id);

    it("mostra Casea col mid dedicato nei tre paesi che ce l'hanno", () => {
      for (const [cc, url] of Object.entries(CASEA_GEO_URLS)) {
        const casea = partnersFor(cc).find((p) => p.id === "casea");
        expect(casea, `Casea manca in ${cc}`).toBeDefined();
        expect(targetUrlFor("casea", cc)).toBe(url);
      }
      // i 3 mid sono diversi tra loro: sono campagne SEO per paese, non un alias
      expect(new Set(Object.values(CASEA_GEO_URLS)).size).toBe(Object.keys(CASEA_GEO_URLS).length);
    });

    it("mostra Casea anche fuori da NO/CH/FI e a geo ignota, col fallback dichiarato", () => {
      for (const cc of ["AT", "IE", "DK", "CA", "us", "IT", "ES", "", null, undefined]) {
        const casea = partnersFor(cc).find((p) => p.id === "casea");
        expect(casea, `Casea manca in ${String(cc)}`).toBeDefined();
        expect(targetUrlFor("casea", cc), `fallback sbagliato in ${String(cc)}`).toBe(CASEA_FALLBACK_URL);
      }
    });

    it("il paese è case/space-insensitive (l'header arriva già ISO-2, ma non ci fidiamo)", () => {
      expect(targetUrlFor("casea", " no ")).toBe(CASEA_GEO_URLS.NO);
      expect(targetUrlFor("casea", "no")).toBe(CASEA_GEO_URLS.NO);
    });

    // Il caso della richiesta di Andrea scritto per nome: una geo mai coperta dal
    // deal N1/Playfina vede in vetrina gli stessi partner di una coperta.
    // #PARTNER-BETWINNER-0924: l'atteso non è più `PARTNERS` intero ma «tutti quelli
    // con un link di default». BetWinner non ne ha e sta fuori da queste geo — è la
    // sua eccezione, non un allentamento della regola per gli altri.
    // #PARTNER-IBET-1020: ibet si aggiunge in NO e FI (la sua eccezione, come
    // BetWinner nelle sue 9 geo) → lì l'atteso è «quelli con url» + ibet.
    it("la vetrina ha gli stessi id in ogni geo, IT ed ES comprese", () => {
      const atteso = PARTNERS.filter((p) => p.url).map((p) => p.id).sort();
      // #PARTNERS-N1-1230: in CA si aggiungono i quattro N1 solo-Canada.
      expect(idsIn("CA").sort()).toEqual([...atteso, ...Object.keys(N1_CA)].sort());
      for (const cc of ["DE", "AT", "CH", "IT", "ES", "GB", "", null, undefined]) {
        expect(idsIn(cc).sort(), `elenco diverso in ${String(cc)}`).toEqual(atteso);
      }
      for (const cc of ["NO", "FI"]) {
        expect(idsIn(cc).sort(), `elenco diverso in ${cc}`).toEqual([...atteso, "ibet"].sort());
      }
    });

    // #PARTNER-BETWINNER-0924 — le due metà della decisione, insieme: dentro le 9 geo
    // la card c'è col link di QUEL mercato; fuori (e a geo ignota, cioè prima che
    // /api/geo-books risponda) non c'è affatto. Non esiste un fallback da controllare:
    // se un domani qualcuno ne elegge uno, questo test glielo dice in faccia.
    it("BetWinner c'è solo nelle sue 9 geo, col link di quel mercato", () => {
      for (const [cc, url] of Object.entries(BETWINNER_GEO_URLS)) {
        const bw = partnersFor(cc).find((p) => p.id === "betwinner");
        expect(bw, `BetWinner manca in ${cc}`).toBeDefined();
        expect(targetUrlFor("betwinner", cc), `link sbagliato in ${cc}`).toBe(url);
      }
      expect(Object.keys(BETWINNER_GEO_URLS).sort())
        .toEqual(["AR", "BR", "CO", "ID", "IN", "KE", "MX", "MY", "NG"]);
      // IN e BR hanno un tracker proprio, i 7 restanti condividono quello multi-mercato
      expect(new Set(Object.values(BETWINNER_GEO_URLS)).size).toBe(3);
      expect(BETWINNER_GEO_URLS.IN).not.toBe(BETWINNER_GEO_URLS.BR);
      for (const cc of ["KE", "AR", "MX", "CO", "ID", "MY"]) {
        expect(BETWINNER_GEO_URLS[cc], `${cc} non usa il link condiviso`).toBe(BETWINNER_GEO_URLS.NG);
      }
    });

    it("BetWinner non compare fuori dalle sue geo né a geo ignota", () => {
      for (const cc of ["IT", "ES", "NO", "DE", "CH", "FI", "GB", "US", "CA", "", null, undefined]) {
        expect(idsIn(cc), `BetWinner non dovrebbe esserci in ${String(cc)}`).not.toContain("betwinner");
      }
      // case/space-insensitive anche per lui: l'header arriva ISO-2, ma non ci fidiamo
      expect(targetUrlFor("betwinner", " in ")).toBe(BETWINNER_GEO_URLS.IN);
    });

    // #PARTNER-IBET-1020 — stessa forma di BetWinner: dentro NO/FI la card c'è col
    // link di quel paese, fuori (e a geo ignota) non c'è. Nessun fallback.
    it("ibet c'è solo in NO e FI, col link di quel paese", () => {
      expect(Object.keys(IBET_GEO_URLS).sort()).toEqual(["FI", "NO"]);
      expect(IBET_GEO_URLS.NO).not.toBe(IBET_GEO_URLS.FI);
      for (const [cc, url] of Object.entries(IBET_GEO_URLS)) {
        expect(idsIn(cc), `ibet manca in ${cc}`).toContain("ibet");
        expect(targetUrlFor("ibet", cc), `link sbagliato in ${cc}`).toBe(url);
      }
      for (const cc of ["SE", "DK", "DE", "IT", "ES", "GB", "CA", "IN", "", null, undefined]) {
        expect(idsIn(cc), `ibet non dovrebbe esserci in ${String(cc)}`).not.toContain("ibet");
        expect(targetUrlFor("ibet", cc)).toBeUndefined();
      }
      expect(targetUrlFor("ibet", " fi ")).toBe(IBET_GEO_URLS.FI);
    });

    // #PARTNERS-N1-1230 — il perimetro è legale (Andrea, 30/12): AU e NZ sono nel deal
    // della rete ma NON sul sito. URL scritti per esteso: un refuso nella costante
    // manderebbe i click a un'altra campagna senza che nessun altro test lo veda.
    it("i quattro N1 nuovi ci sono solo in Canada, col loro link", () => {
      for (const [id, url] of Object.entries(N1_CA)) {
        for (const cc of ["CA", " ca "]) {
          expect(partnersFor(cc).find((p) => p.id === id)?.url, `${id} in ${cc}`).toBe(`/go/${id}`);
          expect(targetUrlFor(id, cc)).toBe(url);
        }
        for (const cc of ["AU", "NZ", "NO", "DE", "US", "GB", "IT", "", null, undefined]) {
          expect(idsIn(cc), `${id} non dovrebbe esserci in ${String(cc)}`).not.toContain(id);
          expect(targetUrlFor(id, cc)).toBeUndefined();
        }
        for (const cc of ["CA", "NO", ""]) expect(offerFor(id, cc), `${id}: offerta non presente nel tracker`).toBeUndefined();
      }
    });

    it("Hollywin: link nuovo e nessuna offerta in Canada, altrove tutto come prima", () => {
      expect(HOLLYWIN_GEO_URLS).toEqual({ CA: "https://hollywin.media/n13kxchenq" });
      expect(targetUrlFor("hollywin", "CA")).toBe("https://hollywin.media/n13kxchenq");
      expect(offerFor("hollywin", "CA")).toBeUndefined();
      for (const cc of ["NO", "DE", "AT", "CH", "AU", "NZ", "IT", "", null, undefined]) {
        expect(targetUrlFor("hollywin", cc), String(cc)).toBe("https://hollywin.media/n1fy3vie5j");
        expect(offerFor("hollywin", cc), String(cc)).toBe("350% up to €15,000 + 350 FS (4 deposits)");
      }
    });

    it("Tonybet è in vetrina in ogni geo, con l'unico link della rete", () => {
      for (const cc of ["CA", "IE", "FI", "NO", "IT", "", null, undefined]) {
        expect(idsIn(cc), `Tonybet manca in ${String(cc)}`).toContain("tonybet");
        expect(targetUrlFor("tonybet", cc)).toBe("https://dro.netavix.com/redirect.aspx?pid=179732&lpid=974&bid=1990");
      }
    });

    it("Ultrapari è in vetrina in ogni geo, con l'unico link della rete", () => {
      for (const cc of ["DE", "IT", "NO", "BR", "", null, undefined]) {
        expect(idsIn(cc), `Ultrapari manca in ${String(cc)}`).toContain("ultrapari");
        expect(targetUrlFor("ultrapari", cc)).toBe("https://refpa42156.com/L?tag=d_6109487m_118408c_&site=6109487&ad=118408");
      }
    });

    it("i quattro ex NO+DACH sono in vetrina in ogni geo, con l'unico link della rete", () => {
      for (const cc of ["IT", "ES", ""]) {
        for (const p of GEO_LANDING_PARTNERS) {
          const found = partnersFor(cc).find((x) => x.name === p.name);
          expect(found, `${p.name} manca in vetrina (${cc})`).toBeDefined();
          expect(targetUrlFor(found!.id, cc), `${p.name} con un link diverso dal menu (${cc})`).toBe(p.url);
        }
      }
    });

    it("ogni partner risolto ha un url https (niente stringhe vuote in uscita)", () => {
      for (const cc of ["NO", "IT", ""]) {
        for (const p of partnersFor(cc)) expect(targetUrlFor(p.id, cc), `${p.id} in "${cc}"`).toMatch(/^https:\/\//);
      }
    });

    // #POSTBACK-1014 — la vetrina e il footer aprono /go/<id> per chi ha una rete
    // affiliata (che registra il click e fa 302 al link vero) e il link diretto per
    // chi non ce l'ha (slotsbonus).
    it("gli href sono /go/<id> per i partner di rete e diretti per slotsbonus", () => {
      for (const cc of ["NO", "IT", "NG", ""]) {
        for (const p of partnersFor(cc)) {
          if (p.id === "slotsbonus") expect(p.url).toBe(targetUrlFor("slotsbonus", cc));
          else expect(p.url, `${p.id} in "${cc}"`).toBe(`/go/${p.id}`);
        }
      }
    });
  });

  // #BET-MENU-ORDER (2026-08-06, Andrea): ordine deciso da lui per il menu della
  // scheda prediction. I book arrivano da due fonti diverse e in ordine arbitrario
  // → l'ordine è una scelta di presentazione, applicata al render.
  describe("sortBooksForMenu — ordine del menu 'Piazza la scommessa'", () => {
    const names = (bs: { name: string }[]) => sortBooksForMenu(bs).map((b) => b.name);

    it("mette i partner nell'ordine deciso da Andrea, qualunque sia quello d'arrivo", () => {
      const arrivo = ["Wildz", "YBets", "GG.BET", "FortunePlay", "Beazt", "FeliceBet", "BetScore", "VeloBet"].map((name) => ({ name }));
      expect(names(arrivo)).toEqual(["FortunePlay", "BetScore", "VeloBet", "FeliceBet", "GG.BET", "YBets", "Beazt", "Wildz"]);
    });

    it("chi non è nell'ordine (Casea, geo-ristretta) va in coda senza sparire", () => {
      const bs = [{ name: "Casea" }, { name: "YBets" }, { name: "FortunePlay" }].map((b) => b);
      expect(names(bs)).toEqual(["FortunePlay", "YBets", "Casea"]);
    });

    it("più sconosciuti restano nell'ordine d'arrivo (sort stabile), tutti in coda", () => {
      const bs = [{ name: "Zeta" }, { name: "GG.BET" }, { name: "Alfa" }];
      expect(names(bs)).toEqual(["GG.BET", "Zeta", "Alfa"]);
    });

    it("non perde né duplica voci e non muta l'array in ingresso", () => {
      const bs = [{ name: "YBets" }, { name: "FortunePlay" }, { name: "Casea" }];
      const copia = [...bs];
      const out = sortBooksForMenu(bs);
      expect(out).toHaveLength(bs.length);
      expect(new Set(out.map((b) => b.name)).size).toBe(bs.length);
      expect(bs).toEqual(copia);
    });

    it("il match sul nome è case/space-insensitive (i nomi arrivano da fonti diverse)", () => {
      expect(names([{ name: "ybets" }, { name: " fortuneplay " }])).toEqual([" fortuneplay ", "ybets"]);
    });

    it("ogni partner del menu è nel catalogo loghi (l'ordine non inventa nomi)", () => {
      for (const n of BET_MENU_ORDER) expect(partnerLogoByName(n), `nessun logo per ${n}`).toMatch(/^\/logos\//);
    });
  });

  it("has page chrome copy in all 5 languages", () => {
    for (const l of LANGS) {
      expect(PARTNERS_COPY[l].title.length).toBeGreaterThan(0);
      expect(PARTNERS_COPY[l].subtitle.length).toBeGreaterThan(0);
      expect(PARTNERS_COPY[l].unavailableTitle.length).toBeGreaterThan(0);
    }
  });

  it("has a tagline for every partner in every language", () => {
    for (const p of PARTNERS) {
      for (const l of LANGS) {
        expect(PARTNER_TAGLINES[p.id]?.[l]?.length ?? 0).toBeGreaterThan(0);
      }
    }
  });

  it("pickPartnersLang falls back to en for unknown languages", () => {
    expect(pickPartnersLang("de")).toBe("en");
    expect(pickPartnersLang("it")).toBe("it");
  });
  // #PARTNER-OFFERS-1115 — le welcome offer dal Deal Tracker.
  describe("offerFor(id, country)", () => {
    it("ogni partner con una riga nel tracker ha un'offerta, ibet, slotsbonus e i quattro N1 solo-Canada no", () => {
      for (const p of PARTNERS) {
        const has = Boolean(offerFor(p.id, "DE") ?? offerFor(p.id, "IN"));
        expect(has, p.id).toBe(!["ibet", "slotsbonus", ...Object.keys(N1_CA)].includes(p.id));
      }
      expect(Object.keys(PARTNER_OFFERS).every((id) => PARTNERS.some((p) => p.id === id))).toBe(true);
    });

    it("BetWinner: massimale del mercato, e nessuna offerta fuori dalle sue 9 geo", () => {
      expect(offerFor("betwinner", "NG")).toBe("200% up to NGN 50,000");
      expect(offerFor("betwinner", " in ")).toBe("100% up to INR 8,000");
      for (const cc of Object.keys(BETWINNER_GEO_URLS)) expect(offerFor("betwinner", cc), cc).toBeTruthy();
      for (const cc of ["IT", "CA", "", null, undefined]) expect(offerFor("betwinner", cc)).toBeUndefined();
    });

    it("Tonybet: nessun bonus in Canada (Alberta/Ontario) né a geo ignota", () => {
      for (const cc of ["CA", "ca", "", null, undefined]) expect(offerFor("tonybet", cc), String(cc)).toBeUndefined();
      expect(offerFor("tonybet", "IT")).toBe("100% up to $350");
    });

    it("Pubs: scheda e offerta in ogni paese (decisione Andrea 15/11)", () => {
      for (const cc of ["IT", "CA", "US", "", null]) {
        expect(partnersFor(cc).some((p) => p.id === "pubs"), String(cc)).toBe(true);
        expect(offerFor("pubs", cc)).toBe("100% up to 2000 USDT + 100 Free Spins");
      }
      expect(targetUrlFor("pubs", "IT")).toBe("https://record.affiliatedrinks.com/_k-IlDShwbNuZM7hnoUx_dWNd7ZgqdRLk/1/");
    });

    it("id sconosciuto o 'constructor' non esplode", () => {
      expect(offerFor("constructor", "IT")).toBeUndefined();
    });
  });
});
