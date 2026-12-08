// lib/classic/plans-copy.ts — #CLASSIC-PLANS-1014 · la pagina piani a flag acceso.
//
// Due piani soli, Free e Pro (Andrea, 14/10). Le cinque lingue del desk, le
// stesse di PlansTab (en it es fr ru). Parità e lessico vietato in
// plans-copy.test.ts. I FATTI vengono dal codice e da lib/home-faq.ts, non da
// qui: quote giornaliere in lib/access-projection.ts (showcaseAllowance: Free 3
// per sport, Pro tutto); prezzi in lib/commercial-plan.ts (mensile) e
// lib/paygate.ts PAYGATE_PRICES (annuale, 11 mensilità); carta = abbonamento
// che si rinnova e si disdice dall'account; crypto = pagamento singolo da 30
// giorni senza rinnovo (CheckoutModal, home-faq); punteggio live nella scheda
// coi piani a pagamento, stima NON ricalcolata durante il match
// (lib/classic/home-faq.ts); Weekly Model Case inclusa nel Pro, sblocco one-off
// per gli altri (app/weekly-model-case). Mai «battiamo il mercato», mai
// percentuali di successo, mai urgenza.
//
// Segnaposto: {m} prezzo mensile, {y} prezzo annuale, {s} risparmio dell'annuale
// su 12 mensilità, {d} data, {h} ora UTC della scadenza promo, {mp}/{yp} prezzi
// del primo pagamento in promo, {t} tempo che resta.
//
// #PROMO50-PLANS-1207 — le chiavi `offer*` si mostrano SOLO a promo viva e a
// chi non ha mai pagato (lib/launch-promo-client: launchPromoOfferFor). A promo
// spenta la pagina è identica a prima, senza prezzo barrato.

export const PLANS_LANGS = ["en", "it", "es", "fr", "ru"] as const;
export type PlansLang = (typeof PLANS_LANGS)[number];

export type PlansCopy = {
  headline: string;
  lede: string;
  proName: string;
  proTag: string;
  perMonth: string;
  annualLine: string;
  /** le quattro righe che distinguono davvero Pro da Free, ciascuna col suo «Free:» */
  r1: string; f1: string;
  r2: string; f2: string;
  r3: string; f3: string;
  r4: string; f4: string;
  /** #WEEKLY-FREE-1208 — al posto di f4 finché la Weekly è gratis con un account (lib/weekly-free) */
  f4Free: string;
  shared: string;
  ctaStart: string;
  ctaActivate: string;
  ctaUpgrade: string;
  ctaActive: string;
  ctaReview: string;
  nextStep: string;
  billing: string;
  proActive: string;
  accessUntil: string;
  manage: string;
  onBase: string;
  freeName: string;
  freePrice: string;
  freeForever: string;
  freeDesc: string;
  freeStart: string;
  freeActive: string;
  freeIncluded: string;
  seeBoard: string;
  /** #PROMO50-PLANS-1207 — solo a promo viva, per chi è al primo pagamento */
  offerBadge: string;
  offerHeadline: string;
  offerTag: string;
  offerFirst: string;
  offerAnnual: string;
  offerCtaPrice: string;
  offerRule: string;
  offerEnds: string;
};

export const PLANS_COPY: Record<PlansLang, PlansCopy> = {
  en: {
    headline: "Understand a match first. Go deeper with Pro.",
    lede: "Start free with up to 3 readings per sport a day: probability, source and a short explanation. Pro adds the available detailed analysis, the full board and Weekly Model Case.",
    proName: "BetRedge Pro",
    proTag: "The whole board",
    perMonth: "/ month",
    annualLine: "Or {y} a year: {s} less than 12 monthly payments. You pick monthly or annual at checkout.",
    r1: "Every match of the day, football and tennis",
    f1: "Free: up to 3 per sport",
    r2: "The full analysis: form, expected goals, Elo, serve and return, surface",
    f2: "Free: pick, probability and the reasoning in short",
    r3: "Score and minute on the card while the match is on",
    f3: "Free: kick-off time only",
    r4: "Weekly Model Case included",
    f4: "Free: one-off purchase",
    f4Free: "Free: unlocked until {d}",
    shared: "Review eligible pre-match predictions in the public record, including losses. Coverage and available analysis vary by match.",
    ctaStart: "Start with Pro",
    ctaActivate: "Activate Pro",
    ctaUpgrade: "Upgrade to Pro",
    ctaActive: "Pro is active",
    ctaReview: "Payment under review",
    nextStep: "Account and payment at the next step.",
    billing: "Card: a subscription that renews every month (or every year) until you cancel it, any day, from your account. Nothing is charged after that. Crypto: one payment, 30 days, no renewal.",
    proActive: "Pro is active on this account.",
    accessUntil: "Access until {d}.",
    manage: "Manage it from your account menu.",
    onBase: "You’re on Base: up to 7 per sport a day. Pro opens the rest of the board and the full analysis.",
    freeName: "BetRedge Free",
    freePrice: "$0",
    freeForever: "forever",
    freeDesc: "Up to 3 readings per sport a day, open in full: pick, probability, reasoning. Profile and public record.",
    freeStart: "Start free",
    freeActive: "Free is active",
    freeIncluded: "Already in your plan.",
    seeBoard: "Not sure yet? Open today’s board first",
    offerBadge: "Christmas offer · until {d}",
    offerHeadline: "Your first Pro payment is half price.",
    offerTag: "Half price on the first payment",
    offerFirst: "the first month, then {m} / month until you cancel",
    offerAnnual: "Or {yp} for the first year instead of {y}, then {y} a year. You pick monthly or annual at checkout.",
    offerCtaPrice: "{mp} the first month",
    offerRule: "Half price applies to your first BetRedge payment, monthly or annual, made by {d}, {h} UTC. Checkout shows the final amount; renewals are at full price.",
    offerEnds: "Ends in {t}.",
  },
  it: {
    headline: "Prima capisci una partita. Approfondisci con Pro.",
    lede: "Inizia gratis con fino a 3 letture per sport al giorno: probabilità, fonte e spiegazione breve. Pro aggiunge l’analisi dettagliata disponibile, tutto il board e Weekly Model Case.",
    proName: "BetRedge Pro",
    proTag: "Tutto il board",
    perMonth: "/ mese",
    annualLine: "Oppure {y} all’anno: {s} in meno di 12 mensilità. Mensile o annuale lo scegli al checkout.",
    r1: "Ogni partita del giorno, calcio e tennis",
    f1: "Free: fino a 3 per sport",
    r2: "L’analisi completa: forma, gol attesi, Elo, servizio e risposta, superficie",
    f2: "Free: pick, probabilità e il ragionamento in breve",
    r3: "Punteggio e minuto sulla scheda mentre la partita è in corso",
    f3: "Free: solo l’ora del calcio d’inizio",
    r4: "Weekly Model Case inclusa",
    f4: "Free: acquisto singolo",
    f4Free: "Free: sbloccata fino al {d}",
    shared: "Consulta nello storico le previsioni pre-partita ammissibili, incluse quelle perse. Copertura e analisi disponibili variano per partita.",
    ctaStart: "Inizia con Pro",
    ctaActivate: "Attiva Pro",
    ctaUpgrade: "Passa a Pro",
    ctaActive: "Pro è attivo",
    ctaReview: "Pagamento in verifica",
    nextStep: "Account e pagamento al passaggio successivo.",
    billing: "Carta: un abbonamento che si rinnova ogni mese (o ogni anno) finché non lo disdici, in qualsiasi giorno, dal tuo account. Da lì non addebitiamo più niente. Crypto: pagamento singolo, 30 giorni, nessun rinnovo.",
    proActive: "Pro è attivo su questo account.",
    accessUntil: "Accesso fino al {d}.",
    manage: "Lo gestisci dal menu del tuo account.",
    onBase: "Sei su Base: fino a 7 per sport al giorno. Pro apre il resto del board e l’analisi completa.",
    freeName: "BetRedge Free",
    freePrice: "$0",
    freeForever: "per sempre",
    freeDesc: "Fino a 3 letture per sport al giorno, aperte del tutto: pick, probabilità, ragionamento. Profilo e registro pubblico.",
    freeStart: "Inizia gratis",
    freeActive: "Free è attivo",
    freeIncluded: "Già nel tuo piano.",
    seeBoard: "Non sei convinto? Apri prima il board di oggi",
    offerBadge: "Offerta di Natale · fino al {d}",
    offerHeadline: "Il tuo primo pagamento Pro costa la metà.",
    offerTag: "Metà prezzo sul primo pagamento",
    offerFirst: "il primo mese, poi {m} / mese finché non disdici",
    offerAnnual: "Oppure {yp} il primo anno invece di {y}, poi {y} all’anno. Mensile o annuale lo scegli al checkout.",
    offerCtaPrice: "{mp} il primo mese",
    offerRule: "La metà prezzo vale sul tuo primo pagamento BetRedge, mensile o annuale, fatto entro il {d}, ore {h} UTC. Al checkout vedi l’importo finale; i rinnovi sono a prezzo pieno.",
    offerEnds: "Scade tra {t}.",
  },
  es: {
    headline: "Primero entiende un partido. Profundiza con Pro.",
    lede: "Empieza gratis con hasta 3 análisis por deporte al día: probabilidad, fuente y explicación breve. Pro añade el análisis detallado disponible, todo el tablero y Weekly Model Case.",
    proName: "BetRedge Pro",
    proTag: "Todo el board",
    perMonth: "/ mes",
    annualLine: "O {y} al año: {s} menos que 12 pagos mensuales. Mensual o anual lo eliges al pagar.",
    r1: "Cada partido del día, fútbol y tenis",
    f1: "Free: hasta 3 por deporte",
    r2: "El análisis completo: forma, goles esperados, Elo, saque y resto, superficie",
    f2: "Free: pick, probabilidad y el razonamiento en breve",
    r3: "Marcador y minuto en la ficha mientras se juega el partido",
    f3: "Free: solo la hora de inicio",
    r4: "Weekly Model Case incluida",
    f4: "Free: compra única",
    f4Free: "Free: desbloqueada hasta el {d}",
    shared: "Consulta los pronósticos previos al partido elegibles en el registro, incluidas las pérdidas. La cobertura y el análisis disponible varían por partido.",
    ctaStart: "Empieza con Pro",
    ctaActivate: "Activar Pro",
    ctaUpgrade: "Pasar a Pro",
    ctaActive: "Pro está activo",
    ctaReview: "Pago en revisión",
    nextStep: "Cuenta y pago en el siguiente paso.",
    billing: "Tarjeta: una suscripción que se renueva cada mes (o cada año) hasta que la canceles, cualquier día, desde tu cuenta. Después no se cobra nada más. Crypto: pago único, 30 días, sin renovación.",
    proActive: "Pro está activo en esta cuenta.",
    accessUntil: "Acceso hasta el {d}.",
    manage: "Lo gestionas desde el menú de tu cuenta.",
    onBase: "Estás en Base: hasta 7 por deporte al día. Pro abre el resto del board y el análisis completo.",
    freeName: "BetRedge Free",
    freePrice: "$0",
    freeForever: "para siempre",
    freeDesc: "Hasta 3 lecturas por deporte al día, abiertas del todo: pick, probabilidad, razonamiento. Perfil y registro público.",
    freeStart: "Empieza gratis",
    freeActive: "Free está activo",
    freeIncluded: "Ya está en tu plan.",
    seeBoard: "¿Aún no lo ves claro? Abre primero el board de hoy",
    offerBadge: "Oferta de Navidad · hasta el {d}",
    offerHeadline: "Tu primer pago de Pro, a mitad de precio.",
    offerTag: "Mitad de precio en el primer pago",
    offerFirst: "el primer mes, después {m} / mes hasta que canceles",
    offerAnnual: "O {yp} el primer año en vez de {y}, después {y} al año. Mensual o anual lo eliges al pagar.",
    offerCtaPrice: "{mp} el primer mes",
    offerRule: "La mitad de precio vale para tu primer pago en BetRedge, mensual o anual, hecho antes del {d}, {h} UTC. Al pagar ves el importe final; las renovaciones son a precio completo.",
    offerEnds: "Termina en {t}.",
  },
  fr: {
    headline: "Comprenez d’abord un match. Approfondissez avec Pro.",
    lede: "Commencez gratuitement avec jusqu’à 3 analyses par sport et par jour : probabilité, source et explication courte. Pro ajoute les analyses détaillées disponibles, tous les matchs et Weekly Model Case.",
    proName: "BetRedge Pro",
    proTag: "Tout le board",
    perMonth: "/ mois",
    annualLine: "Ou {y} par an : {s} de moins que 12 paiements mensuels. Mensuel ou annuel, vous choisissez au paiement.",
    r1: "Chaque match du jour, football et tennis",
    f1: "Free : jusqu’à 3 par sport",
    r2: "L’analyse complète : forme, buts attendus, Elo, service et retour, surface",
    f2: "Free : choix, probabilité et le raisonnement en bref",
    r3: "Score et minute sur la fiche pendant le match",
    f3: "Free : l’heure du coup d’envoi seulement",
    r4: "Weekly Model Case inclus",
    f4: "Free : achat à l’unité",
    f4Free: "Free : débloqué jusqu’au {d}",
    shared: "Consultez les pronostics avant-match admissibles dans le registre, y compris les pertes. La couverture et les analyses disponibles varient selon le match.",
    ctaStart: "Commencer avec Pro",
    ctaActivate: "Activer Pro",
    ctaUpgrade: "Passer à Pro",
    ctaActive: "Pro est actif",
    ctaReview: "Paiement en vérification",
    nextStep: "Compte et paiement à l’étape suivante.",
    billing: "Carte : un abonnement qui se renouvelle chaque mois (ou chaque année) jusqu’à ce que vous l’annuliez, n’importe quel jour, depuis votre compte. Rien n’est prélevé ensuite. Crypto : paiement unique, 30 jours, sans renouvellement.",
    proActive: "Pro est actif sur ce compte.",
    accessUntil: "Accès jusqu’au {d}.",
    manage: "Gérez-le depuis le menu de votre compte.",
    onBase: "Vous êtes sur Base : jusqu’à 7 par sport et par jour. Pro ouvre le reste du board et l’analyse complète.",
    freeName: "BetRedge Free",
    freePrice: "0 $",
    freeForever: "pour toujours",
    freeDesc: "Jusqu’à 3 lectures par sport et par jour, ouvertes en entier : choix, probabilité, raisonnement. Profil et registre public.",
    freeStart: "Commencer gratuitement",
    freeActive: "Free est actif",
    freeIncluded: "Déjà dans votre plan.",
    seeBoard: "Pas encore convaincu ? Ouvrez d’abord le board du jour",
    offerBadge: "Offre de Noël · jusqu’au {d}",
    offerHeadline: "Votre premier paiement Pro à moitié prix.",
    offerTag: "Moitié prix sur le premier paiement",
    offerFirst: "le premier mois, puis {m} / mois jusqu’à résiliation",
    offerAnnual: "Ou {yp} la première année au lieu de {y}, puis {y} par an. Mensuel ou annuel, vous choisissez au paiement.",
    offerCtaPrice: "{mp} le premier mois",
    offerRule: "Le demi-tarif s’applique à votre premier paiement BetRedge, mensuel ou annuel, effectué avant le {d}, {h} UTC. Le paiement affiche le montant final ; les renouvellements sont au plein tarif.",
    offerEnds: "Se termine dans {t}.",
  },
  ru: {
    headline: "Сначала разберитесь в матче. Изучайте глубже с Pro.",
    lede: "Начните бесплатно: до 3 разборов на вид спорта в день с вероятностью, источником и кратким объяснением. Pro добавляет доступный подробный анализ, все матчи и Weekly Model Case.",
    proName: "BetRedge Pro",
    proTag: "Весь борд",
    perMonth: "/ месяц",
    annualLine: "Или {y} в год: на {s} меньше, чем 12 ежемесячных платежей. Месяц или год выбираете при оплате.",
    r1: "Каждый матч дня, футбол и теннис",
    f1: "Free: до 3 на вид спорта",
    r2: "Полный разбор: форма, ожидаемые голы, Elo, подача и приём, покрытие",
    f2: "Free: выбор, вероятность и краткое обоснование",
    r3: "Счёт и минута на карточке по ходу матча",
    f3: "Free: только время начала",
    r4: "Weekly Model Case включён",
    f4: "Free: разовая покупка",
    f4Free: "Free: открыт до {d}",
    shared: "Изучайте подходящие предматчевые прогнозы в публичном реестре, включая проигрыши. Покрытие и доступный анализ зависят от матча.",
    ctaStart: "Начать с Pro",
    ctaActivate: "Активировать Pro",
    ctaUpgrade: "Перейти на Pro",
    ctaActive: "Pro активен",
    ctaReview: "Платёж на проверке",
    nextStep: "Аккаунт и оплата на следующем шаге.",
    billing: "Карта: подписка продлевается каждый месяц (или каждый год), пока вы её не отмените — в любой день, в своём аккаунте. После этого ничего не списывается. Крипто: разовый платёж, 30 дней, без продления.",
    proActive: "Pro активен на этом аккаунте.",
    accessUntil: "Доступ до {d}.",
    manage: "Управление — в меню аккаунта.",
    onBase: "У вас Base: до 7 на вид спорта в день. Pro открывает остальной борд и полный разбор.",
    freeName: "BetRedge Free",
    freePrice: "$0",
    freeForever: "навсегда",
    freeDesc: "До 3 чтений на вид спорта в день, открытых полностью: выбор, вероятность, обоснование. Профиль и публичный реестр.",
    freeStart: "Начать бесплатно",
    freeActive: "Free активен",
    freeIncluded: "Уже в вашем плане.",
    seeBoard: "Ещё сомневаетесь? Сначала откройте сегодняшний борд",
    offerBadge: "Рождественское предложение · до {d}",
    offerHeadline: "Первый платёж за Pro — за полцены.",
    offerTag: "Полцены на первый платёж",
    offerFirst: "первый месяц, затем {m} / мес. до отмены",
    offerAnnual: "Или {yp} за первый год вместо {y}, затем {y} в год. Месяц или год выбираете при оплате.",
    offerCtaPrice: "{mp} за первый месяц",
    offerRule: "Полцены действует на ваш первый платёж в BetRedge, месячный или годовой, сделанный до {d}, {h} UTC. Итоговую сумму показывает страница оплаты; продления — по полной цене.",
    offerEnds: "Заканчивается через {t}.",
  },
};

/** Lingue senza traduzione propria → inglese (la stessa regola di classicCopy). */
export function plansCopy(lang: string): PlansCopy {
  const base = lang.toLowerCase().split(/[-_]/)[0];
  return (PLANS_LANGS as readonly string[]).includes(base) ? PLANS_COPY[base as PlansLang] : PLANS_COPY.en;
}

export function fillPlans(s: string, v: Record<string, string | number>): string {
  return s.replace(/\{(\w+)\}/g, (_, k: string) => (k in v ? String(v[k]) : `{${k}}`));
}

// #CLASSIC-PLANS-1014 — il prezzo annuale del Pro, in USD, come lo addebita
// PayGate: PAYGATE_PRICES.premium.annual in lib/paygate.ts (modulo server, non
// importabile qui). Specchio dichiarato, lo stesso di ANNUAL_PRICE nel
// CheckoutModal; plans-copy.test.ts lo confronta con la fonte.
export const PRO_ANNUAL_USD = 329.99;
