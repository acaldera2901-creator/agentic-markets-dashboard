// Fonte unica di verità della vetrina partner (footer + pagina /partners).
// Solo routing affiliato in uscita — mai gestione fondi/scommesse. Gli URL
// sono importati dalle costanti già esistenti (niente duplicazione); slotsbonus
// è l'unica URL centralizzata qui (spostata dal footer). Tutti i partner sono
// gambling → il consumo è SEMPRE geo-gated fail-closed (vedi /api/geo-books).
import { BETWINNER_GEO_URLS, CASEA_FALLBACK_URL, CASEA_GEO_URLS, FORTUNEPLAY_BET_URL, HOLLYWIN_GEO_URLS, IBET_GEO_URLS, LANDING_PARTNERS, N1_CA_GEO_URLS, PUBS_URL, landingUrlOf } from "@/lib/affiliate";
import { BOOKS } from "@/lib/betconstruct-books";
import { hrefFor } from "@/lib/affiliate-networks";

export type PartnerCategory = "sportsbook" | "casino";
export type Partner = {
  id: string;
  name: string;
  category: PartnerCategory;
  logo: string; // path in /public/logos
  // #GEO-PARTNERS-ALWAYS-0917 — landing affiliato di default. Dal 17/09 ce l'hanno
  // tutti: nessun partner è più geo-ristretto, quindi ognuno ha un link da aprire in
  // qualunque paese.
  // #PARTNER-BETWINNER-0924 — torna OPZIONALE per un caso solo, non per rilassare la
  // regola: BetWinner ci ha dato 3 tracker per 9 mercati e NESSUN link neutro, e
  // nessuno dei 3 è eleggibile a fallback (sono campagne di mercati diversi, non
  // localizzazioni della stessa). Chi non ha `url` compare SOLO nelle geo di
  // `geoUrls` — `partnersFor` lo scarta altrove, fail-closed. Regola: si omette
  // `url` solo quando un link da aprire ovunque non esiste davvero.
  url?: string;
  // #PARTNERS-VELOBET-CASEA: partner con un link DIVERSO per paese (Casea: NO/CH/FI).
  // Resta un AFFINAMENTO di `url`, non un'alternativa: dove c'è il mid del paese si
  // usa quello, altrove si cade sul fallback dichiarato in `url` (#CASEA-ALWAYS-0917).
  // Chi renderizza usa `partnersFor(country)`, non `PARTNERS` grezzo.
  geoUrls?: Record<string, string>;
  featured?: boolean;
  // Forma del marchio: un emblema quadrato allo stesso cap d'altezza di un
  // wordmark orizzontale rende ~3x meno massa ottica → cap dedicato (CSS
  // .partner-logo-emblem). Serve solo dove la forma NON è un wordmark.
  logoShape?: "emblem";
};

// Partner già risolto per una geo: `url` è quello giusto per QUEL paese (il mid
// locale se esiste, altrimenti il default) → i componenti non scelgono niente.
// Qui `url` è OBBLIGATORIO: chi non ne aveva uno risolvibile è già stato scartato
// da `partnersFor`, quindi i componenti non devono difendersi da un undefined.
export type ResolvedPartner = Omit<Partner, "url"> & { url: string };

const YBETS_URL = BOOKS.find((b) => b.key === "ybets")?.landing ?? "https://ybetspromo.io/dputempxc";
const BETSCORE_URL = LANDING_PARTNERS.find((p) => p.name === "BetScore")?.url
  ?? "https://bsr.lynmonkel.com/?mid=381903_2215092";
const SLOTSBONUS_URL =
  "https://slotsbonus.bet/?utm_source=betredge&utm_medium=partner&utm_campaign=cross-referral";
// #PARTNER-FELICEBET (2026-07-29): affiliato della rete Bluewin Partners
// (bta=2961065). Solo landing di registrazione — 302 → felicebet<geo>.com col
// btag di attribuzione, nessun feed quote e nessun deep-link per evento.
// L'URL vive in LANDING_PARTNERS (come BetScore): qui si rilegge, non si duplica.
const FELICEBET_URL = LANDING_PARTNERS.find((p) => p.name === "FeliceBet")?.url
  ?? "https://go.bluewinpartners.com/visit/?bta=2961065&nci=5732";
// #PARTNERS-VELOBET-CASEA (2026-07-31): VeloBet ha un link unico (vive in
// LANDING_PARTNERS come gli altri solo-landing); Casea ha un link per paese e
// nessun neutro → qui si riusa la mappa CASEA_GEO_URLS, niente duplicazione.
const VELOBET_URL = LANDING_PARTNERS.find((p) => p.name === "VeloBet")?.url
  ?? "https://track.velobetpartners.com/visit/?bta=42786&nci=6119";
// #PARTNER-GGBET (2026-08-06): sportsbook esports-first. Come gli altri solo-landing
// l'URL vive in LANDING_PARTNERS (fonte unica) e qui si rilegge.
const GGBET_URL = LANDING_PARTNERS.find((p) => p.name === "GG.BET")?.url
  ?? "https://ggbetbestoffer.com/l/6a6ca2b84d683c219008f152?utm_source=Aff&utm_medium=267914&utm_campaign=seo&utm_content=bet&sub_id=betredge";
// #PARTNER-WILDZ-BEAZT (2026-09-02): rete Rootz (bta=1000385). Come gli altri
// solo-landing l'URL vive in LANDING_PARTNERS (fonte unica) e qui si rilegge — vedi
// lì la verifica dei link e la nota sull'atterraggio sulla home invece del prematch.
const BEAZT_URL = LANDING_PARTNERS.find((p) => p.name === "Beazt")?.url
  ?? "https://go.wildzaffiliates.com/visit/?bta=1000385&nci=6056";
const WILDZ_URL = LANDING_PARTNERS.find((p) => p.name === "Wildz")?.url
  ?? "https://go.wildzaffiliates.com/visit/?bta=1000385&nci=5345&utm_campaign=betredge";
// #PARTNERS-N1-0915 / #PARTNER-STONEVEGAS-0915 → #GEO-PARTNERS-ALWAYS-0917: questi
// quattro hanno UN tracking link valido ovunque. Fino al 17/09 la vetrina li leggeva
// come mappa cc→url (`geoUrlsOf`) e li nascondeva fuori NO+DACH; ora sono partner a
// link unico come tutti gli altri e la fonte resta GEO_LANDING_PARTNERS.
const ROLLXO_URL = landingUrlOf("RollXO") ?? "https://rollxo.media/n1xqevdiuw";
const HOLLYWIN_URL = landingUrlOf("Hollywin") ?? "https://hollywin.media/n1fy3vie5j";
const N1BET_URL = landingUrlOf("N1 Bet") ?? "https://n1betpartners.com/n16rrb51wa";
const STONEVEGAS_URL = landingUrlOf("Stonevegas") ?? "https://stnvgs.pleotra.com/?mid=389978_2246288";
// #PARTNER-TONYBET-1020: link unico, vive in LANDING_PARTNERS (fonte unica) e qui si rilegge.
const TONYBET_URL = LANDING_PARTNERS.find((p) => p.name === "Tonybet")?.url
  ?? "https://dro.netavix.com/redirect.aspx?pid=179732&lpid=974&bid=1990";
// #PARTNER-ULTRAPARI-1020: link unico, vive in LANDING_PARTNERS (fonte unica) e qui si rilegge.
const ULTRAPARI_URL = LANDING_PARTNERS.find((p) => p.name === "Ultrapari")?.url
  ?? "https://refpa42156.com/L?tag=d_6109487m_118408c_&site=6109487&ad=118408";

// #PARTNERS-NO-FEATURED (2026-07-29, Andrea): tutti i partner sono partner —
// nessuno sportsbook va "in evidenza" sopra gli altri. Il flag `featured` resta
// nel tipo e la sezione nel componente restano: si riaccende mettendo
// `featured: true` su una riga, senza rimettere mano al layout.
export const PARTNERS: Partner[] = [
  { id: "fortuneplay", name: "FortunePlay", category: "sportsbook", logo: "/logos/fortuneplay.svg", url: FORTUNEPLAY_BET_URL, logoShape: "emblem" },
  { id: "ybets", name: "YBets", category: "sportsbook", logo: "/logos/ybets.svg", url: YBETS_URL },
  { id: "betscore", name: "BetScore", category: "sportsbook", logo: "/logos/betscore.svg", url: BETSCORE_URL },
  // logo raster fornito dal partner (164x88 transparent): stemma quasi quadrato → stesso cap emblema di FortunePlay
  { id: "felicebet", name: "FeliceBet", category: "sportsbook", logo: "/logos/felicebet.png", url: FELICEBET_URL, logoShape: "emblem" },
  // #PARTNER-GGBET: wordmark ufficiale estratto dal file 300×300 fornito dal partner
  // (sfondo nero piatto rimosso col flood-fill dai bordi, autocrop → 400×79, 5.1:1)
  // — la vetrina mette ogni logo su placca scura fissa, un quadrato pieno stonerebbe.
  // Nessun logoShape: 5.1:1 è un wordmark come VeloBet, non un emblema.
  { id: "ggbet", name: "GG.BET", category: "sportsbook", logo: "/logos/ggbet.png", url: GGBET_URL },
  // #PARTNER-BETWINNER-0924 — l'UNICO partner senza `url`: 3 tracker per 9 mercati e
  // nessun link neutro (la nota sta accanto a BETWINNER_GEO_URLS in lib/affiliate).
  // Conseguenza voluta: compare SOLO in IN/BR/NG/KE/AR/MX/CO/ID/MY, e a geo ignota
  // non compare — è la stessa forma che aveva Casea prima del 17/09.
  // Logo = wordmark ufficiale del brand preso dal loro sito affiliati
  // (betwinneraffiliates.com/images/betwinneraff-logo.svg): dal lockup ufficiale sono
  // stati tenuti i due gruppi del marchio, `BET` (#FFCE06) e `WINNER` (#FFFFFF), e
  // rimosso il solo gruppo `affiliates` (che nomina il programma, non il partner);
  // viewBox ricalcolato sull'inchiostro col rasterizzatore (2 0 182.875 19). Nessun
  // ridisegno: i path sono quelli del file del brand. 9.6:1 è largo perfino per un
  // wordmark → nessun logoShape, il cap CSS è `max-width:100%` e lo lascia alto ~22px
  // dentro la placca, in linea con gli altri. Se BetWinner ci manda il suo file
  // ufficiale, si sostituisce public/logos/betwinner.svg e basta.
  { id: "betwinner", name: "BetWinner", category: "sportsbook", logo: "/logos/betwinner.svg", geoUrls: BETWINNER_GEO_URLS },
  // #PARTNER-IBET-1020 — come BetWinner, senza `url`: link solo per NO e FI, nessun
  // link neutro → compare SOLO lì, fail-closed altrove e a geo ignota.
  // Logo = wordmark ufficiale preso dall'header di www.ibet.com (SVG inline, path e
  // colore #FF0000 invariati); aggiunti solo xmlns e width/height intrinseci (186×80)
  // per il cap CSS. Nessun logoShape (decisione Andrea 20/10): al cap emblema era il
  // più grande della riga, al cap standard sta in linea con gli altri wordmark.
  { id: "ibet", name: "ibet", category: "sportsbook", logo: "/logos/ibet.svg", geoUrls: IBET_GEO_URLS },
  // #PARTNER-TONYBET-1020 — link unico in ogni geo (nessuna restrizione: la lista di
  // paesi nel Deal Tracker è ambigua e NON è stata usata, vedi la PR). Logo = file
  // ufficiale dell'header di tonybet.com (/assets/logo.svg, wordmark bianco + marchio),
  // aggiunti solo width/height intrinseci. 4.4:1 è un wordmark → nessun logoShape.
  { id: "tonybet", name: "Tonybet", category: "sportsbook", logo: "/logos/tonybet.svg", url: TONYBET_URL },
  // #PARTNER-ULTRAPARI-1020 — sportsbook (piattaforma con prematch, toto, statistiche:
  // visto dal loro robots.txt). Link unico in ogni geo, vedi la nota in lib/affiliate
  // sulla pagina di blocco da DE/IT. Logo = SVG ufficiale servito dalla loro stessa
  // pagina (v3.traincdn.com/genfiles/cms/media_asset/2606/4268512940_17.svg, letto dal
  // browser di Andrea), wordmark verde #43ffa8; aggiunti solo width/height intrinseci.
  // 3.9:1 è un wordmark → nessun logoShape.
  { id: "ultrapari", name: "Ultrapari", category: "sportsbook", logo: "/logos/ultrapari.svg", url: ULTRAPARI_URL },
  // #PARTNER-PUBS-1115 — crypto casino + sportsbook (il loro og:title: "Crypto Casino,
  // Slots & Online Sportsbook") → categoria casino, come VeloBet/Beazt. Link unico in
  // ogni geo (decisione Andrea 15/11). Logo = pubs-logo.png servito dal loro sito
  // (195×73, wordmark nero con contorno bianco, sfondo trasparente): sta bene sulla
  // placca scura, nessun ridisegno.
  { id: "pubs", name: "Pubs", category: "casino", logo: "/logos/pubs.png", url: PUBS_URL },
  { id: "slotsbonus", name: "slotsbonus", category: "casino", logo: "/logos/slotsbonus.svg", url: SLOTSBONUS_URL },
  // #PARTNERS-VELOBET-CASEA (2026-07-31). Categoria "casino" per entrambi (scelta
  // Andrea): VeloBet è casinò + sportsbook (il suo JSON-LD si chiama "Velobet
  // Casino") anche se il link affiliato atterra sul prematch sportsbook.
  // Loghi = wordmark ufficiali dai siti dei partner, ridimensionati (nessun
  // logoShape: 5.6:1 e 2.8:1 sono wordmark, non emblemi).
  { id: "velobet", name: "VeloBet", category: "casino", logo: "/logos/velobet.png", url: VELOBET_URL },
  // #CASEA-ALWAYS-0917 — Casea è l'UNICO partner con un link diverso per paese.
  // `geoUrls` porta i tre mid veri (NO/CH/FI), `url` il fallback deliberato per
  // tutte le altre geo: NON è un link neutro del partner, è il mid svizzero — la
  // nota completa (e perché proprio quello) sta in lib/affiliate accanto a
  // CASEA_FALLBACK_URL. Prima del 17/09 questa riga non aveva `url` e il partner
  // spariva fuori dai suoi tre paesi.
  { id: "casea", name: "Casea", category: "casino", logo: "/logos/casea.webp", url: CASEA_FALLBACK_URL, geoUrls: CASEA_GEO_URLS },
  // #PARTNER-WILDZ-BEAZT: categoria "casino" per entrambi, come VeloBet — hanno
  // anche uno sportsbook, ma il link affiliato atterra sulla vetrina casinò. La
  // categoria governa solo la sezione della vetrina: nel menu "Piazza la scommessa"
  // ci sono comunque (scelta di Andrea, 02/09), come VeloBet che è anch'esso casino.
  // Loghi = marchi ufficiali SVG dei partner (assets.rootz.com), monocromatici su
  // trasparente → leggibili sulla placca scura senza ritocchi. A wildz.svg è stato
  // aggiunto solo width/height intrinseci: il file della rete ha il solo viewBox e
  // il CSS della placca normalizza per altezza, che senza dimensioni non funziona.
  // Beazt è un wordmark 4.0:1 → cap standard (134×34, 4.568px², in linea con gli
  // altri). Il lockup Wildz è 2.1:1: al cap standard renderebbe 2.380px² contro i
  // 2.856-6.510px² di tutta la vetrina, cioè sembrerebbe il partner minore →
  // logoShape emblema come FortunePlay/FeliceBet (110×54 = 5.961px², misurato).
  { id: "beazt", name: "Beazt", category: "casino", logo: "/logos/beazt.svg", url: BEAZT_URL },
  { id: "wildz", name: "Wildz", category: "casino", logo: "/logos/wildz.svg", url: WILDZ_URL, logoShape: "emblem" },
  // #PARTNERS-N1-0915 — rete N1 Partners. `url` unico letto da GEO_LANDING_PARTNERS
  // (fonte unica lì, qui si rilegge): dal 17/09 compaiono in ogni geo, non più solo
  // NO+DACH — vedi #GEO-PARTNERS-ALWAYS-0917. Categoria "casino" come VeloBet/Beazt/Wildz:
  // hanno anche lo sportsbook (verificato: le tre landing espongono Sports e i
  // conteggi prematch), ma l'offerta d'ingresso è casinò e il link atterra sulla
  // welcome-page, non sul prematch. Loghi = marchi vettoriali dei brand dal loro
  // stesso CDN (netcontent.cc/<brand>/preloader.svg), viewBox stretto sull'inchiostro
  // e altezza intrinseca 88px: il cap CSS è un max-height e non ingrandisce un file
  // più piccolo. Tutti e tre sono marchi quadrati/compatti (0.8:1–1.9:1) → emblema.
  // Se la rete ci manda i lockup ufficiali, si sostituiscono qui.
  { id: "rollxo", name: "RollXO", category: "casino", logo: "/logos/rollxo.svg", url: ROLLXO_URL, logoShape: "emblem" },
  { id: "hollywin", name: "Hollywin", category: "casino", logo: "/logos/hollywin.svg", url: HOLLYWIN_URL, geoUrls: HOLLYWIN_GEO_URLS, logoShape: "emblem" },
  { id: "n1bet", name: "N1 Bet", category: "casino", logo: "/logos/n1bet.svg", url: N1BET_URL, logoShape: "emblem" },
  // #PARTNER-STONEVEGAS-0915 — rete Playfina, stessa forma di deal dei tre N1: link
  // unico letto da GEO_LANDING_PARTNERS, ora senza restrizione di geo (17/09).
  // ATTENZIONE, debito noto e accettato: la sua registration page risponde 403
  // "not available for your country" fuori dal perimetro NO+DACH (misurato da IP
  // spagnolo il 15/09, vedi la nota in lib/affiliate). Mostrarlo ovunque è una scelta
  // esplicita di Andrea: l'utente fuori perimetro può trovare un 403 del PARTNER.
  // Logo = lockup ufficiale del brand (352×186 PNG a sfondo trasparente, preso dalla
  // pagina del partner e autocroppato sull'inchiostro → 333×160). 2.08:1, cioè la
  // forma di Wildz: al cap standard renderebbe 2.406px², sotto tutta la vetrina →
  // emblema, che lo porta a 6.069px² (Wildz emblema: 5.961px²). Categoria "casino"
  // come gli altri solo-landing di questa famiglia: il link atterra sulla pagina di
  // registrazione, non sul prematch.
  { id: "stonevegas", name: "Stonevegas", category: "casino", logo: "/logos/stonevegas.png", url: STONEVEGAS_URL, logoShape: "emblem" },
  // #PARTNERS-N1-1230 — rete N1, SOLO Canada (decisione di Andrea, vedi la nota accanto
  // a N1_CA_GEO_URLS in lib/affiliate): niente `url`, quindi fuori dal Canada e a geo
  // ignota la card non c'è e /go/<id> riporta a /partners.
  // Loghi = lockup ufficiali dell'header dei brand (/images/logos/brand/default/long.svg),
  // path invariati; tolto solo il margine vuoto dal viewBox e altezza intrinseca 88px.
  // 2.4:1–3.6:1 al cap standard → nessun logoShape.
  { id: "slotlounge", name: "Slotlounge", category: "casino", logo: "/logos/slotlounge.svg", geoUrls: N1_CA_GEO_URLS.slotlounge },
  { id: "jet4bet", name: "Jet4Bet", category: "casino", logo: "/logos/jet4bet.svg", geoUrls: N1_CA_GEO_URLS.jet4bet },
  { id: "goldex", name: "Goldex", category: "casino", logo: "/logos/goldex.svg", geoUrls: N1_CA_GEO_URLS.goldex },
  { id: "luckyhunter", name: "Lucky Hunter", category: "casino", logo: "/logos/luckyhunter.svg", geoUrls: N1_CA_GEO_URLS.luckyhunter },
];

// #PARTNERS-VELOBET-CASEA — UNICO modo di renderizzare la vetrina (pagina + footer).
// #GEO-PARTNERS-ALWAYS-0917 / #CASEA-ALWAYS-0917: non SCARTA più nessuno. Ogni
// partner ha un `url` di default, quindi l'elenco è lo stesso in ogni paese; `cc`
// serve solo a scegliere il mid locale di chi ha `geoUrls` (oggi il solo Casea).
// `country` arriva da /api/geo-books (server-side). Geo ignota ("") → tutti, col
// link di default. Il gate che conta resta quello a monte (`blocked`, fail-closed):
// nelle geo vietate questa riga non viene proprio renderizzata.
// #PARTNER-BETWINNER-0924: torna a SCARTARE qualcuno, ma solo chi non ha proprio un
// link da aprire in quel paese (oggi il solo BetWinner, fuori dalle sue 9 geo). Per
// tutti gli altri niente cambia: hanno `url`, quindi l'elenco è lo stesso ovunque.
// #POSTBACK-1014: `url` is now the href (/go/<id> for network partners, see
// lib/affiliate-networks); the real link of a geo is `targetUrlFor`, which /go opens.
export function partnersFor(country: string | null | undefined): ResolvedPartner[] {
  return PARTNERS.flatMap((p) => {
    const url = targetUrlFor(p.id, country);
    return url ? [{ ...p, url: hrefFor(p.id, url) }] : [];
  });
}

// #POSTBACK-1014 — the real tracking link of a partner in a geo: the local mid if
// there is one, otherwise the default. undefined = no link to open there.
export function targetUrlFor(id: string, country: string | null | undefined): string | undefined {
  const cc = (country ?? "").trim().toUpperCase();
  const p = PARTNERS.find((x) => x.id === id);
  return p && ((cc ? p.geoUrls?.[cc] : undefined) ?? p.url);
}

// #BET-DROPDOWN-1: il menu "Piazza la scommessa" nella scheda partita riceve i
// book per NOME (da lib/affiliate + lib/betconstruct-books, che non conoscono i
// loghi). Qui li risolviamo sul catalogo. Nome sconosciuto → null: la voce resta
// valida, senza logo, invece di rompersi o mostrare un'icona sbagliata.
export function partnerLogoByName(name: string): string | null {
  const key = name.trim().toLowerCase();
  return PARTNERS.find((p) => p.name.toLowerCase() === key)?.logo ?? null;
}

// #BET-MENU-ORDER (2026-08-06, Andrea) — ordine dei partner nel menu "Piazza la
// scommessa" della scheda prediction. È una scelta di presentazione, non dei dati:
// i book arrivano da fonti diverse (BetConstruct via `fp.books` + i solo-landing
// via landingPartnersFor) e nessuna delle due controlla l'ordine finale. Ordinare
// qui, al render, vale per tutte e 3 le superfici (football/tennis desk + World Cup)
// senza toccarne i call-site. Non tocca la vetrina /partners, che ha il suo ordine.
// #PARTNER-WILDZ-BEAZT: Beazt e Wildz in coda all'ordine esistente. Non è una
// gerarchia commerciale: sono gli unici due che atterrano sulla lobby del casinò
// invece che su una superficie di scommessa, quindi chi apre il menu per piazzare
// una giocata trova prima chi lo porta dove vuole andare. Spostarli su = una riga.
export const BET_MENU_ORDER = ["FortunePlay", "BetScore", "VeloBet", "FeliceBet", "GG.BET", "YBets", "Beazt", "Wildz"] as const;

// Chi non è nell'ordine (es. Casea, geo-ristretta) finisce in coda mantenendo
// l'ordine d'arrivo: un partner nuovo compare comunque, non sparisce.
export function sortBooksForMenu<T extends { name: string }>(books: T[]): T[] {
  const rank = (name: string) => {
    const i = BET_MENU_ORDER.findIndex((n) => n.toLowerCase() === name.trim().toLowerCase());
    return i === -1 ? BET_MENU_ORDER.length : i;
  };
  return [...books].sort((a, b) => rank(a.name) - rank(b.name));
}

export type PartnersLang = "it" | "en" | "es" | "fr" | "ru";

export function pickPartnersLang(lang: string): PartnersLang {
  return lang === "it" || lang === "es" || lang === "fr" || lang === "ru" ? lang : "en";
}

export const PARTNERS_COPY: Record<PartnersLang, {
  back: string; title: string; subtitle: string;
  featured: string; sportsbook: string; casino: string;
  visit: string; disclosure: string;
  offerLabel: string; offerTerms: string;
  unavailableTitle: string; unavailableBody: string; unavailableBack: string;
}> = {
  it: {
    back: "← BetRedge",
    title: "I nostri partner",
    subtitle: "Informazioni sui partner indipendenti di BetRedge. BetRedge pubblica analisi e non accetta scommesse.",
    featured: "In evidenza", sportsbook: "Sportsbook", casino: "Casino",
    visit: "Visita", disclosure: "18+ · I link ai partner sono affiliati commerciali · Gioca responsabilmente",
    offerLabel: "Offerta di benvenuto", offerTerms: "Le offerte sono degli operatori, possono variare per paese e sono soggette ai loro termini.",
    unavailableTitle: "Non disponibile nella tua area",
    unavailableBody: "Questa sezione non è disponibile dalla tua posizione.",
    unavailableBack: "← Torna alla home",
  },
  en: {
    back: "← BetRedge",
    title: "Our partners",
    subtitle: "About BetRedge’s independent partners. BetRedge publishes analysis and does not take bets.",
    featured: "Featured", sportsbook: "Sportsbook", casino: "Casino",
    visit: "Visit", disclosure: "18+ · Partner links are commercial affiliates · Gamble responsibly",
    offerLabel: "Welcome offer", offerTerms: "Offers belong to each operator, may vary by country and are subject to their terms.",
    unavailableTitle: "Not available in your region",
    unavailableBody: "This section is not available from your location.",
    unavailableBack: "← Back to home",
  },
  es: {
    back: "← BetRedge",
    title: "Nuestros partners",
    subtitle: "Información sobre los socios independientes de BetRedge. BetRedge publica análisis y no acepta apuestas.",
    featured: "Destacado", sportsbook: "Sportsbook", casino: "Casino",
    visit: "Visitar", disclosure: "18+ · Los enlaces de partners son afiliados comerciales · Juega con responsabilidad",
    offerLabel: "Oferta de bienvenida", offerTerms: "Las ofertas son de cada operador, pueden variar según el país y están sujetas a sus condiciones.",
    unavailableTitle: "No disponible en tu región",
    unavailableBody: "Esta sección no está disponible desde tu ubicación.",
    unavailableBack: "← Volver al inicio",
  },
  fr: {
    back: "← BetRedge",
    title: "Nos partenaires",
    subtitle: "Informations sur les partenaires indépendants de BetRedge. BetRedge publie des analyses et n’accepte pas de paris.",
    featured: "En vedette", sportsbook: "Sportsbook", casino: "Casino",
    visit: "Visiter", disclosure: "18+ · Les liens partenaires sont des affiliés commerciaux · Jouez de manière responsable",
    offerLabel: "Offre de bienvenue", offerTerms: "Les offres appartiennent à chaque opérateur, peuvent varier selon le pays et sont soumises à leurs conditions.",
    unavailableTitle: "Non disponible dans votre région",
    unavailableBody: "Cette section n'est pas disponible depuis votre position.",
    unavailableBack: "← Retour à l'accueil",
  },
  ru: {
    back: "← BetRedge",
    title: "Наши партнёры",
    subtitle: "Информация о независимых партнёрах BetRedge. BetRedge публикует аналитику и не принимает ставки.",
    featured: "В центре внимания", sportsbook: "Букмекеры", casino: "Казино",
    visit: "Перейти", disclosure: "18+ · Партнёрские ссылки — коммерческие аффилиаты · Играйте ответственно",
    offerLabel: "Приветственный бонус", offerTerms: "Предложения принадлежат операторам, могут отличаться по странам и подчиняются их условиям.",
    unavailableTitle: "Недоступно в вашем регионе",
    unavailableBody: "Этот раздел недоступен из вашего местоположения.",
    unavailableBack: "← На главную",
  },
};

// #PARTNER-OFFERS-1115 — welcome offer mostrata nella scheda del partner. Fonte: il
// Deal Tracker (foglio "Betredge", colonna Welcome Offer, letto il 15/11), riportata
// com'è: cifre e valute sono dell'operatore, non le traduciamo né le arrotondiamo.
// Chi non ha una riga qui (ibet, slotsbonus, i quattro N1 solo-Canada) non mostra nulla. Regole:
//  - `geo`: offerta per paese (BetWinner, che nel tracker ha un massimale per mercato);
//    senza `text` di default l'offerta c'è SOLO in quei paesi.
//  - `hideIn`: paesi in cui non si mostra. "" = geo ignota (fail-closed: Tonybet ha
//    licenza in Alberta e Ontario e lì non può mostrare bonus, ma noi vediamo solo
//    il paese, "CA", e prima che /api/geo-books risponda non vediamo niente).
// Pubs: nel tracker l'offerta è indicata per CA; Andrea (15/11) vuole scheda e offerta
// in ogni paese. Non toccata qui: è una decisione commerciale, non un refuso.
export type PartnerOffer = { text?: string; geo?: Record<string, string>; hideIn?: readonly string[] };
export const PARTNER_OFFERS: Record<string, PartnerOffer> = {
  fortuneplay: { text: "€300 Free Bets · $450 Free Bets" },
  ybets: { text: "20% cashback" },
  betscore: { text: "Sports: 100% up to €100 · Crypto sports: 100% up to 200 USDT" },
  felicebet: { text: "150% up to 250" },
  ggbet: { text: "Up to 1000 EUR + 250 EUR freebets" },
  velobet: { text: "150% up to 1000 + 10 Free Bet" },
  casea: { text: "100% up to 200" },
  beazt: { text: "100% extra up to €100" },
  wildz: { text: "Up to €200 1st deposit match" },
  rollxo: { text: "350% up to €15,000 + 350 FS (4 deposits)" },
  // #PARTNERS-N1-1230: this offer belongs to the NO/DACH deal; the tracker lists none for CA.
  hollywin: { text: "350% up to €15,000 + 350 FS (4 deposits)", hideIn: ["CA"] },
  n1bet: { text: "300% up to 500,000 NOK + 200 FS" },
  stonevegas: { text: "100% up to €500 + 200 FS + 1 Bonus Crab" },
  ultrapari: { text: "200% up to 200 EUR" },
  tonybet: { text: "100% up to $350", hideIn: ["CA", ""] },
  pubs: { text: "100% up to 2000 USDT + 100 Free Spins" },
  // Sports bonus del primo deposito: 100% ovunque, 200% in Nigeria; massimali per
  // mercato dal tracker (senza il +30% col promo code: non abbiamo un codice).
  betwinner: {
    geo: {
      IN: "100% up to INR 8,000",
      BR: "100% up to BRL 700",
      NG: "200% up to NGN 50,000",
      KE: "100% up to KES 15,000",
      AR: "100% up to ARS 200,000",
      MX: "100% up to MXN 2,000",
      CO: "100% up to COP 400,000",
      ID: "100% up to IDR 1,700,000",
      MY: "100% up to MYR 500",
    },
  },
};

export function offerFor(id: string, country: string | null | undefined): string | undefined {
  const cc = (country ?? "").trim().toUpperCase();
  const o = Object.hasOwn(PARTNER_OFFERS, id) ? PARTNER_OFFERS[id] : undefined;
  if (!o || o.hideIn?.includes(cc)) return undefined;
  return (cc ? o.geo?.[cc] : undefined) ?? o.text;
}

export const PARTNER_TAGLINES: Record<string, Record<PartnersLang, string>> = {
  fortuneplay: {
    it: "Sportsbook con quote live, collegato direttamente dalle schede BetRedge.",
    en: "Sportsbook with live odds, linked straight from BetRedge cards.",
    es: "Sportsbook con cuotas en vivo, enlazado desde las fichas de BetRedge.",
    fr: "Sportsbook avec cotes en direct, lié depuis les fiches BetRedge.",
    ru: "Букмекер с live-коэффициентами, связан прямо с карточками BetRedge.",
  },
  ybets: {
    it: "Sportsbook della rete BetConstruct, ampia copertura di campionati.",
    en: "BetConstruct-network sportsbook with broad league coverage.",
    es: "Sportsbook de la red BetConstruct, amplia cobertura de ligas.",
    fr: "Sportsbook du réseau BetConstruct, large couverture de ligues.",
    ru: "Букмекер сети BetConstruct с широким охватом лиг.",
  },
  betscore: {
    it: "Sportsbook partner con registrazione rapida.",
    en: "Partner sportsbook with a quick sign-up.",
    es: "Sportsbook partner con registro rápido.",
    fr: "Sportsbook partenaire avec inscription rapide.",
    ru: "Партнёрский букмекер с быстрой регистрацией.",
  },
  felicebet: {
    it: "Sportsbook partner, registrazione diretta dalla vetrina.",
    en: "Partner sportsbook, sign up straight from the showcase.",
    es: "Sportsbook partner, registro directo desde la vitrina.",
    fr: "Sportsbook partenaire, inscription directe depuis la vitrine.",
    ru: "Партнёрский букмекер — регистрация прямо из витрины.",
  },
  // #PARTNER-GGBET: copy FTC-safe, nessun claim su bonus o quote (la loro landing li
  // pubblicizza, noi non li abbiamo verificati → non li dichiariamo).
  ggbet: {
    it: "Sportsbook con copertura esports, oltre agli sport tradizionali.",
    en: "Sportsbook covering esports alongside traditional sports.",
    es: "Sportsbook con cobertura de esports, además de deportes tradicionales.",
    fr: "Sportsbook couvrant l'esport, en plus des sports traditionnels.",
    ru: "Букмекер с киберспортом и традиционными видами спорта.",
  },
  // #PARTNER-BETWINNER-0924: copy FTC-safe — nessun claim su bonus o quote. Quello
  // che possiamo dire con certezza è il fatto verificato: il link porta alla
  // registrazione della campagna del tuo paese (è l'unica ragione per cui questo
  // partner è geo-ristretto).
  betwinner: {
    it: "Sportsbook internazionale, registrazione dedicata al tuo paese.",
    en: "International sportsbook, with a sign-up dedicated to your country.",
    es: "Sportsbook internacional, con registro dedicado a tu país.",
    fr: "Sportsbook international, avec une inscription dédiée à votre pays.",
    ru: "Международный букмекер с регистрацией для вашей страны.",
  },
  // #PARTNER-IBET-1020 / #PARTNER-TONYBET-1020: copy FTC-safe — nessun claim su bonus
  // o quote. ibet: il link apre la registrazione sportsbook del tuo paese (fatto
  // verificato, NO/FI). Tonybet: sportsbook + casinò visti sulla loro home; il partner
  // vieta i bonus in Alberta/Ontario e qui non ce ne sono.
  ibet: {
    it: "Sportsbook partner, registrazione dedicata al tuo paese.",
    en: "Partner sportsbook, with a sign-up dedicated to your country.",
    es: "Sportsbook partner, con registro dedicado a tu país.",
    fr: "Sportsbook partenaire, avec une inscription dédiée à votre pays.",
    ru: "Партнёрский букмекер с регистрацией для вашей страны.",
  },
  // #PARTNER-ULTRAPARI-1020: copy FTC-safe — nessun claim su bonus o quote. Il solo
  // fatto verificato è che il link apre la registrazione (il sito da qui è bloccato).
  ultrapari: {
    it: "Sportsbook partner, registrazione diretta dalla vetrina.",
    en: "Partner sportsbook, sign up straight from the showcase.",
    es: "Sportsbook partner, registro directo desde la vitrina.",
    fr: "Sportsbook partenaire, inscription directe depuis la vitrine.",
    ru: "Партнёрский букмекер — регистрация прямо из витрины.",
  },
  // #PARTNER-PUBS-1115: copy FTC-safe — solo ciò che dichiarano loro stessi (casinò
  // crypto + sportsbook); l'offerta sta nel suo campo, non nel tagline.
  pubs: {
    it: "Casino crypto e sportsbook: slot, tavoli live e scommesse sportive.",
    en: "Crypto casino and sportsbook: slots, live tables and sports betting.",
    es: "Casino crypto y sportsbook: slots, mesas en vivo y apuestas deportivas.",
    fr: "Casino crypto et sportsbook : machines, tables live et paris sportifs.",
    ru: "Крипто-казино и букмекер: слоты, live-столы и ставки на спорт.",
  },
  tonybet: {
    it: "Sportsbook e casino in un unico conto.",
    en: "Sportsbook and casino in a single account.",
    es: "Sportsbook y casino en una sola cuenta.",
    fr: "Sportsbook et casino sur un seul compte.",
    ru: "Букмекер и казино в одном аккаунте.",
  },
  // #PARTNERS-VELOBET-CASEA: copy FTC-safe, nessun claim su bonus (i loro siti li
  // pubblicizzano, noi non li abbiamo verificati → non li dichiariamo).
  velobet: {
    it: "Casino e sportsbook: slot, tavoli live e prematch.",
    en: "Casino and sportsbook: slots, live tables and prematch.",
    es: "Casino y sportsbook: slots, mesas en vivo y prematch.",
    fr: "Casino et sportsbook : machines, tables live et prématch.",
    ru: "Казино и букмекер: слоты, live-столы и прематч.",
  },
  casea: {
    it: "Casino online, registrazione localizzata sul tuo paese.",
    en: "Online casino with a sign-up localised to your country.",
    es: "Casino online con registro localizado en tu país.",
    fr: "Casino en ligne, inscription localisée pour votre pays.",
    ru: "Онлайн-казино с регистрацией на языке вашей страны.",
  },
  // #PARTNER-WILDZ-BEAZT: copy FTC-safe. Beazt dichiara casinò + sport sulla sua
  // stessa landing; su Wildz il link atterra sulla vetrina casinò (lo sportsbook
  // non c'è in ogni mercato) → non lo promettiamo. Nessun claim su bonus o quote.
  beazt: {
    it: "Casino e sportsbook: slot, tavoli live e sport in un unico conto.",
    en: "Casino and sportsbook: slots, live tables and sports in one account.",
    es: "Casino y sportsbook: slots, mesas en vivo y deportes en una sola cuenta.",
    fr: "Casino et sportsbook : machines, tables live et sport sur un seul compte.",
    ru: "Казино и букмекер: слоты, live-столы и спорт в одном аккаунте.",
  },
  wildz: {
    it: "Casino online: slot e tavoli live, con pagamenti rapidi.",
    en: "Online casino: slots and live tables, with fast payouts.",
    es: "Casino online: slots y mesas en vivo, con pagos rápidos.",
    fr: "Casino en ligne : machines et tables live, retraits rapides.",
    ru: "Онлайн-казино: слоты и live-столы, быстрые выплаты.",
  },
  // #PARTNERS-N1-0915: copy FTC-safe — nessun claim su bonus o quote. I bonus
  // d'ingresso li dichiara l'operatore sulla sua welcome-page, non noi.
  rollxo: {
    it: "Casino e sportsbook: slot, tavoli live, sport ed esports.",
    en: "Casino and sportsbook: slots, live tables, sports and esports.",
    es: "Casino y sportsbook: slots, mesas en vivo, deportes y esports.",
    fr: "Casino et sportsbook : machines, tables live, sport et esport.",
    ru: "Казино и букмекер: слоты, live-столы, спорт и киберспорт.",
  },
  hollywin: {
    it: "Casino e sportsbook in un unico conto.",
    en: "Casino and sportsbook in a single account.",
    es: "Casino y sportsbook en una sola cuenta.",
    fr: "Casino et sportsbook sur un seul compte.",
    ru: "Казино и букмекер в одном аккаунте.",
  },
  n1bet: {
    it: "Sportsbook e casino: prematch, live ed esports.",
    en: "Sportsbook and casino: prematch, live and esports.",
    es: "Sportsbook y casino: prematch, en vivo y esports.",
    fr: "Sportsbook et casino : prématch, live et esport.",
    ru: "Букмекер и казино: прематч, live и киберспорт.",
  },
  // #PARTNER-STONEVEGAS-0915: copy FTC-safe. Il bonus d'ingresso (100% fino a €500
  // + 200 FS + 1 Bonus Crab) lo dichiara l'operatore sulla sua pagina, non noi — e
  // non abbiamo nessuna superficie che mostri il bonus di un solo-landing. Qui si
  // parla SOLO di casinò: la landing è 403 dalla nostra geo, quindi uno sportsbook
  // non l'abbiamo visto e non lo promettiamo.
  stonevegas: {
    it: "Casino online: slot e tavoli live.",
    en: "Online casino: slots and live tables.",
    es: "Casino online: slots y mesas en vivo.",
    fr: "Casino en ligne : machines et tables live.",
    ru: "Онлайн-казино: слоты и live-столы.",
  },
  // #PARTNERS-N1-1230: copy FTC-safe — nessun claim su bonus. Solo le sezioni viste sulle
  // loro welcome-page il 30/12: lo sportsbook c'è solo su Lucky Hunter.
  slotlounge: {
    it: "Casino online: slot e tavoli live.",
    en: "Online casino: slots and live tables.",
    es: "Casino online: slots y mesas en vivo.",
    fr: "Casino en ligne : machines et tables live.",
    ru: "Онлайн-казино: слоты и live-столы.",
  },
  jet4bet: {
    it: "Casino online: slot e tavoli live.",
    en: "Online casino: slots and live tables.",
    es: "Casino online: slots y mesas en vivo.",
    fr: "Casino en ligne : machines et tables live.",
    ru: "Онлайн-казино: слоты и live-столы.",
  },
  goldex: {
    it: "Casino online: slot e tavoli live.",
    en: "Online casino: slots and live tables.",
    es: "Casino online: slots y mesas en vivo.",
    fr: "Casino en ligne : machines et tables live.",
    ru: "Онлайн-казино: слоты и live-столы.",
  },
  luckyhunter: {
    it: "Casino e sportsbook: slot, tavoli live, sport ed esports.",
    en: "Casino and sportsbook: slots, live tables, sports and esports.",
    es: "Casino y sportsbook: slots, mesas en vivo, deportes y esports.",
    fr: "Casino et sportsbook : machines, tables live, sport et esport.",
    ru: "Казино и букмекер: слоты, live-столы, спорт и киберспорт.",
  },
  slotsbonus: {
    it: "Portale di bonus e offerte casino.",
    en: "A portal of casino bonuses and offers.",
    es: "Portal de bonos y ofertas de casino.",
    fr: "Portail de bonus et offres de casino.",
    ru: "Портал казино-бонусов и предложений.",
  },
};
