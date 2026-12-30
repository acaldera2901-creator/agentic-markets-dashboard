import { hrefFor } from "@/lib/affiliate-networks";

// Affiliate scaffolding. Real partner links/odds arrive once bookmaker deals are
// signed (Andrea/Maven). Until then a single placeholder partner is emitted from
// env so the UI + revenue plumbing exist. NEVER fabricates an "edge".
export type AffiliateOffer = {
  bookmaker: string;
  bonus: string;
  url: string;
  odds: number | null; // populated later from partner feed; null for now
};

export function affiliateOffer(): AffiliateOffer | null {
  const bookmaker = process.env.AFFILIATE_BOOKMAKER || "";
  const url = process.env.AFFILIATE_URL || "";
  const bonus = process.env.AFFILIATE_BONUS || "";
  if (!bookmaker || !url) return null; // not configured yet -> no CTA
  return { bookmaker, bonus, url, odds: null };
}

// Attach the offer to a revealed prediction row (no-op if not configured).
export function withAffiliate<T extends Record<string, unknown>>(row: T): T {
  const offer = affiliateOffer();
  return offer ? ({ ...row, affiliate: offer } as T) : row;
}

// #PARTNER-REMOVE-0626: single sportsbook partner for now. "Place bet" links
// straight to the FortunePlay invite link in every geo (the multi-book dropdown
// infra in lib/sportsbooks + PlaceBetMenu is kept but unwired).
// Upgrade path: when more partners return, re-wire PlaceBetMenu via /api/bet-links.
export const FORTUNEPLAY_BET_URL = "https://mediaroosters.com/aacugmydl8";

// #BETSCORE-CTA-1: partner affiliati "solo landing" (nessun feed quote). Compaiono
// come CTA di redirect nella scheda-info, accanto ai book BetConstruct (FortunePlay/
// YBets). Il link è di atterraggio/registrazione (302 → betscore1.com) → nessuna
// quota/deep-link, solo redirect con attribuzione via ?mid=.
export const LANDING_PARTNERS = [
  { name: "BetScore", url: "https://bsr.lynmonkel.com/?mid=381903_2215092" },
  // #PARTNER-FELICEBET: rete Bluewin Partners (bta=2961065). Come BetScore è solo
  // landing/registrazione (302 → felicebet<geo>.com col btag) → nessun deep-link
  // per partita. Fonte unica dell'URL: lib/partners.ts lo rilegge da qui.
  { name: "FeliceBet", url: "https://go.bluewinpartners.com/visit/?bta=2961065&nci=5732" },
  // #PARTNERS-VELOBET-CASEA: rete Velobet Partners (bta=42786). Link unico per
  // tutte le geo — verificato: 302 → 24velobet.com/sportsbook/prematch col cxd di
  // attribuzione. Casinò + sportsbook, ma il link atterra sul prematch.
  { name: "VeloBet", url: "https://track.velobetpartners.com/visit/?bta=42786&nci=6119" },
  // #PARTNER-GGBET: sportsbook esports-first. Il link della rete arriva con i macro
  // `sub_id={sub_id_1}` e `click_id={clickid}` NON risolti: verificato con curl che
  // il sub_id finisce dentro il tag di attribuzione (302 → ggbetconnect.com?…&
  // ref=gg_w267914c385808l8364p210_<sub_id>) → lasciare le graffe letterali ci
  // sporcherebbe il ref. Valorizzato `sub_id=betredge` (identifica la sorgente) e
  // rimosso `click_id` (macro della rete, noi non ne abbiamo uno). Solo landing di
  // registrazione (`encoded_url` = sports#!/auth/register), nessun deep-link evento.
  { name: "GG.BET", url: "https://ggbetbestoffer.com/l/6a6ca2b84d683c219008f152?utm_source=Aff&utm_medium=267914&utm_campaign=seo&utm_content=bet&sub_id=betredge" },
  // #PARTNER-WILDZ-BEAZT (2026-09-02): rete Rootz (go.wildzaffiliates.com, bta=1000385,
  // licenza MGA). Verificati con curl e col browser: nci=6056 → 302 su beazt.com/en/,
  // nci=5345 → 302 su wildz.com/en/, col tag `aff=cxw-1000385_<n>` (n cambia a ogni
  // click: è il click-id della rete, non fa parte del link). L'`utm_campaign=betredge`
  // sul link Wildz è quello consegnato dalla rete e il tracker NON lo propaga alla
  // destinazione (verificato): si tiene perché è il link firmato dal partner, ma non
  // vale come attribuzione. Entrambi hanno casinò + sportsbook.
  // ATTENZIONE — questi due atterrano sulla HOME (non sul prematch come VeloBet):
  // dal menu "Piazza la scommessa" l'utente arriva sulla lobby e deve navigare fino
  // allo sport da solo. Presenza nel menu = scelta esplicita di Andrea (02/09), non
  // una conseguenza del link. Se la rete ci dà un deep-link sportsbook, si sostituisce
  // qui e l'attrito sparisce.
  { name: "Beazt", url: "https://go.wildzaffiliates.com/visit/?bta=1000385&nci=6056" },
  { name: "Wildz", url: "https://go.wildzaffiliates.com/visit/?bta=1000385&nci=5345&utm_campaign=betredge" },
  // #PARTNER-TONYBET-1020 — rete propria (tracker netavix, pid=179732). Link unico per
  // tutte le geo, come consegnato nel Deal Tracker. Verificato con curl (20/10):
  // 307 → tonybet.com/en col `btag=670976_<click-id della rete>` (il suffisso cambia
  // a ogni click, l'id 670976 no). Atterra sulla home sportsbook, nessun deep-link.
  // ATTENZIONE compliance: il partner vieta di mostrare bonus in Alberta e Ontario
  // (dove ha licenza). Dal 15/11 la vetrina mostra le welcome offer, quindi Tonybet è
  // escluso da `PARTNER_OFFERS.tonybet.hideIn` (CA + geo ignota, fail-closed).
  { name: "Tonybet", url: "https://dro.netavix.com/redirect.aspx?pid=179732&lpid=974&bid=1990" },
  // #PARTNER-ULTRAPARI-1020 — rete refpa (site=6109487). Link unico, nessuna geo nel
  // Deal Tracker → tutti i paesi. Verificato con curl (20/10): 303 →
  // ultrapari.com/registration?tag=d_6109487m_118408c_ (il tag arriva alla
  // registrazione). ATTENZIONE: da IP DE e IT il sito risponde con la sua pagina di
  // blocco (/<lang>/block) → in quei paesi l'utente atterra su un blocco del PARTNER,
  // come Stonevegas fuori perimetro. Lasciato ovunque in attesa della decisione di
  // Andrea sul perimetro (non limitato di nostra iniziativa).
  { name: "Ultrapari", url: "https://refpa42156.com/L?tag=d_6109487m_118408c_&site=6109487&ad=118408" },
  // #PARTNER-PUBS-1115 — pubs.com (rete Affilka `affiliatedrinks`, come ibet). Link
  // unico dal Deal Tracker (15/11). Verificato con curl: 301 → pubs.com/en-us?dialog=
  // register&aff=<click-id della rete> (apre la registrazione). Il tracker indica
  // come geo del deal solo CA; Andrea (15/11) ha deciso di mostrarlo comunque in ogni
  // paese, offerta compresa. Non è nel menu "Piazza la scommessa": solo vetrina.
] as const;

export type LandingPartner = { name: string; url: string };

// #PARTNERS-VELOBET-CASEA — Casea (stessa rete di BetScore: lynmonkel, mid=383451_*)
// ci ha dato un link PER PAESE e **nessun link neutro**: ogni mid è una campagna
// SEO di quel paese. Verificati con curl: NO → ca…com/no/registration, FI →
// /fi/registration, CH → /registration (landing di default).
// Decisione Andrea (31/07): **nessun fallback** su un mid di un'altra geo → il
// partner esiste SOLO in questi paesi. Aggiungerne uno = una riga qui.
// ^ ROVESCIATA il 17/09, vedi CASEA_FALLBACK_URL qui sotto.
export const CASEA_GEO_URLS: Record<string, string> = {
  NO: "https://csa.lynmonkel.com/?mid=383451_2222324",
  CH: "https://csa.lynmonkel.com/?mid=383451_2222327",
  FI: "https://csa.lynmonkel.com/?mid=383451_2222329",
};

// #CASEA-ALWAYS-0917 (17/09, decisione esplicita di Andrea) — ATTENZIONE, LEGGERE
// PRIMA DI TOCCARE: questo NON è un link neutro di Casea. Un link neutro non
// esiste: il partner ci ha dato tre `mid`, e ogni `mid` È una campagna SEO di un
// paese preciso. Questo è il mid SVIZZERO usato **deliberatamente come fallback**
// per tutte le geo che un mid loro non ce l'hanno.
// Perché proprio il CH e non NO/FI: è l'unico dei tre la cui destinazione non è
// localizzata. Verificato con curl oggi 17/09, i tre tracker rispondono 302 su:
//   NO 2222324 → ca52ea.com/no/registration
//   CH 2222327 → ca52ea.com/registration      ← nessun prefisso di lingua
//   FI 2222329 → ca52ea.com/fi/registration
// Quindi un utente italiano o spagnolo atterra sulla registration di default,
// non su una pagina in norvegese.
// COSTO ACCETTATO, non un bug: fuori da NO/CH/FI l'attribuzione arriva a Casea
// taggata come traffico della campagna svizzera. Andrea ha scelto «meglio
// mostrarlo funzionante che non mostrarlo». Se un giorno la rete ci dà un mid
// neutro (o uno per le altre geo), si sostituisce QUI e in CASEA_GEO_URLS — non
// si aggiunge un terzo posto.
export const CASEA_FALLBACK_URL = CASEA_GEO_URLS.CH;

// #PARTNER-BETWINNER-0924 — BetWinner (rete propria, tracker bwredir/bwref). Come
// Casea prima del 17/09: link PER PAESE e **nessun link neutro**, quindi il partner
// esiste SOLO in queste 9 geo. Differenza da Casea: qui non c'è un mid "di default"
// da eleggere a fallback — i tre link sono domini di tracking diversi consegnati da
// Andrea per mercati precisi, e usarne uno fuori dal suo mercato non è un costo di
// attribuzione ma un link che manda l'utente sulla campagna sbagliata. Per questo
// NON ha `url` in lib/partners e la vetrina lo nasconde fuori lista (fail-closed).
// Verificato con curl (24/09) sul link condiviso: 302 → redirector con
// `"cid":"betwinner"`, `"sid":"betwinner"`, dominio finale `betwinner-72427.pro`.
// I 7 paesi condivisi hanno LO STESSO link: è così che l'ha consegnato Andrea, non
// una svista — bwredir.com è il tracker multi-mercato, IN e BR hanno il loro.
// Aggiungere un paese = una riga qui. Se un giorno arriva un link neutro, si mette
// `url` sulla riga di lib/partners e il partner smette di essere geo-ristretto.
const BETWINNER_SHARED_URL = "https://bwredir.com/3aME?p=%2Fregistration%2F";
export const BETWINNER_GEO_URLS: Record<string, string> = {
  IN: "https://bwref-dfsm2e1i.com/3aME?p=%2Fregistration%2F",
  BR: "https://gbaodm2hp.com/3aME?p=%2Fregistration%2F",
  NG: BETWINNER_SHARED_URL,
  KE: BETWINNER_SHARED_URL,
  AR: BETWINNER_SHARED_URL,
  MX: BETWINNER_SHARED_URL,
  CO: BETWINNER_SHARED_URL,
  ID: BETWINNER_SHARED_URL,
  MY: BETWINNER_SHARED_URL,
};

// #PARTNER-IBET-1020 — ibet (tracker record.ibetaffiliates.com). Stessa forma di
// BetWinner: un link PER PAESE (NO, FI) e **nessun link neutro** → il partner esiste
// SOLO in queste 2 geo, nessun fallback (istruzione di Andrea, 20/10). Verificati con
// curl (20/10): NO → 301 www.ibet03.com/no-NO/promo/sportsbook-signup, FI → 301
// www.ibet.com/fi-FI/signup, entrambi con `aff=<click-id della rete>`.
// Aggiungere un paese = una riga qui.
export const IBET_GEO_URLS: Record<string, string> = {
  NO: "https://record.ibetaffiliates.com/_SS3_CLvKC4DbiNEwjTawKmNd7ZgqdRLk/3/",
  FI: "https://record.ibetaffiliates.com/_SS3_CLvKC4C6ZGR6w30EnmNd7ZgqdRLk/2/",
};

// #PARTNERS-N1-0915 — rete N1 Partners (RollXO, Hollywin, N1 Bet). Terza forma di
// geo, distinta dalle due già in casa: Casea ha un mid DIVERSO per paese (mappa
// cc→url), gli altri hanno un link unico valido ovunque. Qui il deal è un solo
// tracking link valido su PIÙ mercati (NO + DACH) → `{url, geos}`, non una mappa
// con lo stesso URL ripetuto quattro volte.
// Le geo sono il perimetro COMMERCIALE del deal (Andrea, 15/09), non un limite
// tecnico: verificato con curl da IP spagnolo che i tre link N1 risolvono comunque
// (Stonevegas no — vedi la sua nota sotto: il perimetro ce l'ha anche all'edge).
// Gestione identica a Casea, fail-closed: geo fuori lista o ignota → niente voce.
// Verificati con curl (15/09), tutti e tre 302 → welcome-page del brand col tag
// `stag=<id-campagna>_<click-id>`; il click-id cambia a ogni click (è della rete,
// non fa parte del link), l'id-campagna no: 188919 per RollXO e N1 Bet, 190219
// per Hollywin. `tr_src=seo` è aggiunto dal tracker. Nessun deep-link per evento:
// come gli altri solo-landing si atterra sulla welcome-page, non sul prematch.
//
// #GEO-PARTNERS-ALWAYS-0917 (17/09, richiesta esplicita di Andrea) — la restrizione
// geo è RIMOSSA su TUTTE le superfici: il menu "Piazza la scommessa"
// (`landingPartnersFor`) e, dal secondo giro dello stesso giorno, anche la vetrina
// /partners e la riga loghi del footer (`lib/partners`, via `landingUrlOf`). Il
// commento sopra resta perché documenta da dove viene il deal e cosa fu misurato il
// 15/09; quello che è cambiato è la decisione commerciale, non i fatti.
// Il campo `geos` NON si cancella ma da oggi **nessuna superficie lo legge**: è la
// memoria del perimetro originale del deal, cioè la riga da cui ripartire se Andrea
// lo reintroduce o se una rete ce lo impone. Non aggiungerci logica senza dirlo qui.
export const GEO_LANDING_PARTNERS: readonly { name: string; url: string; geos: readonly string[] }[] = [
  { name: "RollXO", url: "https://rollxo.media/n1xqevdiuw", geos: ["NO", "DE", "AT", "CH"] },
  { name: "Hollywin", url: "https://hollywin.media/n1fy3vie5j", geos: ["NO", "DE", "AT", "CH"] },
  { name: "N1 Bet", url: "https://n1betpartners.com/n16rrb51wa", geos: ["NO", "DE", "AT", "CH"] },
  // #PARTNER-STONEVEGAS-0915 — rete Playfina (tracker pleotra, schema `?mid=` come
  // BetScore/Casea su lynmonkel), NON N1: sta qui perché ha la stessa FORMA di deal,
  // un link unico su più mercati. Geo NO+DACH per istruzione esplicita di Andrea
  // (15/09), allineata agli altri tre.
  // Verificato con curl (15/09) da IP spagnolo: il tracker risolve (302 ×2) e il
  // `mid=389978_2246288` sopravvive fino all'URL finale della registration page
  // (stonevegas-1010.com/registration?mid=…&fluid=<click-id della rete>) → l'attribuzione
  // regge. La pagina però risponde 403 "Access restricted — not available for your
  // country for legal reasons": è il gate geo del PARTNER, non della rete (nello stesso
  // minuto BetScore e i tre N1 rispondono 200 dallo stesso IP). Un 403 dalla Spagna è
  // COERENTE con un perimetro NO+DACH, ma NON è una conferma: da qui non si può
  // emettere una richiesta da IP NO/DE/AT/CH. Se Playfina dichiara un perimetro
  // diverso, si corregge questa riga.
  { name: "Stonevegas", url: "https://stnvgs.pleotra.com/?mid=389978_2246288", geos: ["NO", "DE", "AT", "CH"] },
] as const;

// #PARTNERS-N1-1230 — secondo deal N1: Slotlounge, Jet4Bet, Goldex,
// Lucky Hunter e un secondo link per Hollywin. Il Deal Tracker dice CA, AU, NZ; Andrea
// (30/12) li vuole SOLO in Canada, AU e NZ restano fuori per il rischio pubblicità.
// I quattro nuovi hanno la forma di BetWinner/ibet (nessun link di default → fuori dal
// Canada e a geo ignota non esistono) ma NON sono nel menu «Piazza la scommessa».
// Hollywin tiene il suo link di sempre ovunque e apre quello nuovo in Canada.
// Non aggiungere un paese qui senza una decisione di Andrea: il link risolve ovunque,
// il perimetro è legale, non tecnico.
export const N1_CA_GEO_URLS = {
  slotlounge: { CA: "https://slotloungemedia.com/n1quvaokmg" },
  jet4bet: { CA: "https://jet4betmedia.com/n1bdjk81vk" },
  goldex: { CA: "https://goldexcasino.media/n1dypmhlzg" },
  luckyhunter: { CA: "https://luckyhunter.media/n1dyomm0go" },
} satisfies Record<string, Record<string, string>>;
export const HOLLYWIN_GEO_URLS: Record<string, string> = { CA: "https://hollywin.media/n13kxchenq" };

// #GEO-PARTNERS-ALWAYS-0917 — l'unico tracking link di un partner di questa
// famiglia, valido ovunque. Sostituisce `geoUrlsOf` (che ne derivava una mappa
// cc→url dal perimetro `geos`): la vetrina /partners non filtra più per geo, quindi
// una mappa per paese non ha più un consumatore. Qui si rilegge, non si duplica: la
// fonte resta GEO_LANDING_PARTNERS.
export function landingUrlOf(name: string): string | undefined {
  return GEO_LANDING_PARTNERS.find((x) => x.name === name)?.url;
}

// Partner solo-landing da mostrare in una geo: le voci a link unico (LANDING_PARTNERS
// + GEO_LANDING_PARTNERS) più Casea, che è l'unica con un link PER PAESE.
// `country` viene SEMPRE da /api/geo-books (header server-side, non falsificabile
// dal client) e serve ormai a una cosa sola: scegliere il mid giusto per Casea.
// NON è più fail-closed: #GEO-PARTNERS-ALWAYS-0917 ha tolto il filtro geo ai quattro
// NO+DACH e #CASEA-ALWAYS-0917 ha dato a Casea un fallback. Geo ignota o scoperta →
// l'elenco è comunque completo, solo con il link di default di Casea.
// #POSTBACK-1014: `landingTargetsFor` keeps the REAL tracking links (what /go opens);
// `landingPartnersFor` hands out the hrefs, i.e. /go/<id> for every network partner.
export function landingTargetsFor(country: string | null | undefined): LandingPartner[] {
  const cc = (country ?? "").trim().toUpperCase();
  const casea = (cc ? CASEA_GEO_URLS[cc] : undefined) ?? CASEA_FALLBACK_URL;
  // #PARTNERS-N1-1230 — Hollywin has its own link in Canada, same one /go resolves.
  const n1 = GEO_LANDING_PARTNERS.map(({ name, url }) => ({
    name, url: (name === "Hollywin" ? HOLLYWIN_GEO_URLS[cc] : undefined) ?? url,
  }));
  // #PARTNER-IBET-1020 (Andrea, 20/10: ogni partner anche nel menu) — ibet entra solo
  // dove ha un link suo (NO, FI). Nessun fallback: fuori lista e a geo ignota non c'è.
  const ibet = cc ? IBET_GEO_URLS[cc] : undefined;
  return [...LANDING_PARTNERS, ...n1, { name: "Casea", url: casea }, ...(ibet ? [{ name: "ibet", url: ibet }] : [])];
}

// Menu names -> lib/partners ids ("GG.BET" -> ggbet, "N1 Bet" -> n1bet). A test
// asserts every menu name maps to a catalog id, so this cannot drift silently.
export const slugOf = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, "");

export function landingPartnersFor(country: string | null | undefined): LandingPartner[] {
  return landingTargetsFor(country).map(({ name, url }) => ({ name, url: hrefFor(slugOf(name), url) }));
}

// #PARTNER-PUBS-1115 — vedi la nota sopra: link unico, ogni geo.
export const PUBS_URL = "https://record.affiliatedrinks.com/_k-IlDShwbNuZM7hnoUx_dWNd7ZgqdRLk/1/";
