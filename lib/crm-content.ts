// lib/crm-content.ts
// Touchpoint email del CRM (#CRM-LIFECYCLE). Copy nelle 5 lingue del sito (it/en/es/fr/ru), tono doc.
import type { Touchpoint } from "./crm";
import { unsubToken } from "./crm-unsub";
import { brandedShell, brandCta, brandHeading, brandText } from "./email";
import { impressumLine } from "./legal-entity";

const SITE = (process.env.NEXT_PUBLIC_SITE_URL || "https://betredge.com").replace(/\/$/, "");

export type CrmLang = "it" | "en" | "es" | "fr" | "ru";
export const CRM_LANGS: readonly CrmLang[] = ["it", "en", "es", "fr", "ru"] as const;

// Normalizza profiles.language ("en-US", "ES", null, …) sulla lingua CRM; fallback it (default sito).
export function resolveCrmLang(raw: string | null | undefined): CrmLang {
  const two = (raw || "").trim().toLowerCase().slice(0, 2);
  return (CRM_LANGS as readonly string[]).includes(two) ? (two as CrmLang) : "it";
}

type L10n = Record<CrmLang, string>;

const UNSUB_LABEL: L10n = {
  it: "Disiscriviti", en: "Unsubscribe", es: "Cancelar suscripción", fr: "Se désinscrire", ru: "Отписаться",
};
const OPEN_LABEL: L10n = {
  it: "Apri BetRedge", en: "Open BetRedge", es: "Abrir BetRedge", fr: "Ouvrir BetRedge", ru: "Открыть BetRedge",
};
const DISCLAIMER: L10n = {
  it: "BetRedge è un servizio di analisi statistica e informativa sportiva, non un operatore di gioco. Contenuto 18+. Il gioco può causare dipendenza. Gioca responsabilmente.",
  en: "BetRedge is a statistical analysis and sports information service, not a gambling operator. 18+. Gambling can be addictive. Play responsibly.",
  es: "BetRedge es un servicio de análisis estadístico e información deportiva, no un operador de juego. Contenido 18+. El juego puede causar adicción. Juega con responsabilidad.",
  fr: "BetRedge est un service d'analyse statistique et d'information sportive, pas un opérateur de jeux d'argent. Contenu 18+. Le jeu peut engendrer une dépendance. Jouez de manière responsable.",
  ru: "BetRedge — сервис статистического анализа и спортивной информации, а не оператор азартных игр. Контент 18+. Азартные игры могут вызывать зависимость. Играйте ответственно.",
};

// Footer legale conforme (legale-compliance 2026-06-28): mittente identificabile
// (identità via lib/legal-entity.ts, non più via env), disclaimer +18 /
// non-gambling, link di disiscrizione one-click. Niente affiliate bookmaker.
function footer(identifier: string, lang: CrmLang): string {
  const contact = process.env.COMPANY_CONTACT_EMAIL || "info@betredge.com";
  const unsub = `${SITE}/api/crm/unsubscribe?t=${unsubToken(identifier)}`;
  // L'identità dell'operatore NON viene più dalle env: le COMPANY_LEGAL_NAME/
  // _ADDRESS/_VAT in prod erano state settate a "Betredge" + l'indirizzo di
  // corrispondenza di Londra, mentre /terms, /privacy e il footer del sito
  // dichiaravano un'altra entità — due identità diverse nello stesso prodotto. Ora la
  // riga arriva da lib/legal-entity.ts, la stessa fonte del sito. Quelle env
  // restano in prod ma sono inerti (rimuoverle è sicuro).
  const idline = impressumLine();
  // Footer legale renderizzato nell'area footer scura del brandedShell.
  return `<p style="font-size:11px;color:#8b98a4;line-height:1.5;margin:0">${idline}<br>${contact} · <a href="${unsub}" style="color:#8b98a4;text-decoration:underline">${UNSUB_LABEL[lang]}</a><br>${DISCLAIMER[lang]}</p>`;
}

// Il nome Weekly Model Case è condiviso con la pagina del prodotto.
const WEEKLY_PICK_CTA: L10n = {
  it: "Vedi la Weekly Model Case", en: "See the Weekly Model Case", es: "Ver la Weekly Model Case",
  fr: "Voir la Weekly Model Case", ru: "Открыть Weekly Model Case",
};

// Una CTA specifica apre il contenuto descritto; il default apre i piani.
type CrmCta = { path: string; label: L10n };
// #CRM-FAKE-OFFERS-0805: `requiresLaunchPromo` marca i touchpoint che PARLANO di
// uno sconto. Il cron non li invia se la promo di lancio non è attiva o se quell
// utente non ne ha diritto (ha già pagato) → un'email non può più promettere un
// prezzo che il checkout rifiuterebbe. Il corpo può usare il token {deadline},
// sostituito con la data REALE di fine campagna: mai un countdown per-utente,
// che è il dark pattern che il resto del prodotto evita di proposito.
type CrmTouchpoint = Touchpoint & {
  subject: L10n;
  body: L10n;
  cta?: CrmCta;
  requiresLaunchPromo?: true;
};

// Locale per la data di scadenza in email. In email un countdown NON ha senso
// (si legge dopo): va una data.
const DATE_LOCALE: Record<CrmLang, string> = {
  it: "it-IT", en: "en-GB", es: "es-ES", fr: "fr-FR", ru: "ru-RU",
};

// day: per onboarding/acquisition/winback = giorni dall'ancora; per retention = giorni ALLA scadenza.
export const CRM_TOUCHPOINTS: CrmTouchpoint[] = [
  { key: "onb_activate", flow: "onboarding", day: 2,
    subject: {
      it: "Attiva il tuo BetRedge", en: "Activate your BetRedge", es: "Activa tu BetRedge",
      fr: "Activez votre BetRedge", ru: "Активируйте ваш BetRedge" },
    body: {
      it: "Sei a un passo: accedi e guarda il primo pronostico del modello. È gratis e ti mostra subito come ragiona.",
      en: "You're one step away: log in and see the model's first pick. It's free and shows how it reasons.",
      es: "Estás a un paso: inicia sesión y mira el primer pronóstico del modelo. Es gratis y te enseña enseguida cómo razona.",
      fr: "Vous y êtes presque : connectez-vous et découvrez le premier pronostic du modèle. C'est gratuit et vous montre tout de suite comment il raisonne.",
      ru: "Остался один шаг: войдите и посмотрите первый прогноз модели. Это бесплатно и сразу показывает, как она рассуждает." } },
  // Scala acquisition unita (#CRM-MERGE-0727): i tre touchpoint di valore vengono
  // dai testi di Steve (Resend Templates, EN), tradotti; le tre offerte sono le
  // nostre. Le chiavi delle offerte NON cambiano nome: chi le ha già ricevute non
  // le riprende. Il giorno 0 non è qui — è la welcome transazionale su attivazione
  // (lib/email.ts::welcomeEmail), che è servizio e non richiede consenso marketing.
  { key: "acq_day2_tested", flow: "acquisition", day: 2,
    subject: {
      it: "Hai provato il Free. Pronto per più edge?", en: "You've tested Free. Ready for more edges?",
      es: "Has probado el Free. ¿Listo para más edge?", fr: "Vous avez essayé le Free. Prêt pour plus d'edge ?",
      ru: "Вы попробовали Free. Готовы к большему?" },
    body: {
      it: "Nel Free vedi 3 pick per sport al giorno. BetRedge Pro apre tutte le partite del giorno di calcio e tennis, con l'analisi completa dove disponibile: nessun tetto.",
      en: "Free shows 3 picks per sport a day. BetRedge Pro opens every football and tennis match of the day, with the full analysis where available: no cap.",
      es: "En Free ves 3 picks por deporte al día. BetRedge Pro abre todos los partidos del día de fútbol y tenis, con el análisis completo donde esté disponible: sin límite.",
      fr: "En Free, vous voyez 3 pronostics par sport et par jour. BetRedge Pro ouvre tous les matchs du jour en football et en tennis, avec l'analyse complète quand elle est disponible : aucun plafond.",
      ru: "В Free вы видите 3 пика по каждому виду спорта в день. BetRedge Pro открывает все матчи дня по футболу и теннису, с полным анализом там, где он доступен: без лимита." } },
  { key: "acq_day5_picture", flow: "acquisition", day: 5,
    subject: {
      it: "Vuoi vedere il quadro completo?", en: "Ready to see the full picture?",
      es: "¿Quieres ver el cuadro completo?", fr: "Envie de voir le tableau complet ?",
      ru: "Хотите увидеть полную картину?" },
    body: {
      it: "Una probabilità è il punto di partenza. Con Pro puoi leggere la Deep Analysis dove disponibile, confrontare calcio e tennis e approfondire il Weekly Model Case. Apri una partita e scopri i fattori dietro al modello.",
      en: "A probability is the starting point. With Pro, read Deep Analysis where available, explore football and tennis, and dig into the Weekly Model Case. Open a match to see the factors behind the model.",
      es: "Una probabilidad es el punto de partida. Con Pro, lee el Deep Analysis donde esté disponible, explora fútbol y tenis y profundiza en el Weekly Model Case. Abre un partido y descubre los factores del modelo.",
      fr: "Une probabilité est un point de départ. Avec Pro, consultez la Deep Analysis quand elle est disponible, explorez le football et le tennis et approfondissez le Weekly Model Case. Ouvrez un match pour découvrir les facteurs du modèle.",
      ru: "Вероятность — это отправная точка. С Pro читайте Deep Analysis там, где он доступен, изучайте футбол и теннис и разбирайте Weekly Model Case. Откройте матч, чтобы увидеть факторы модели." } },
  // #CRM-FAKE-OFFERS-0805 — questo touchpoint prometteva "−20% per 72h" a un
  // countdown per-utente. Nel codice il −20% NON È MAI ESISTITO (l'unico sconto è
  // LAUNCH_PROMO_DISCOUNT = 50%, solo primo acquisto), quindi era una promessa che
  // il checkout avrebbe rifiutato — ed era già uscita a clienti reali. Ora dice
  // l'offerta VERA, con la data reale di fine campagna, e non parte affatto se la
  // promo è spenta o se chi la riceve non ne ha diritto.
  // #PROMO50-BLAST-1207: copy riscritto per la campagna promo50_202612 (stesso
  // testo anche nella sequenza). Solo Pro, prezzo pieno dichiarato, rinnovo carta
  // a prezzo pieno dichiarato: niente Base, niente CLV, niente "tutto sbloccato".
  { key: "acq_day14_welcome_offer", flow: "acquisition", day: 10, requiresLaunchPromo: true,
    subject: {
      it: "Regalo di Natale: 50% di sconto su BetRedge Pro", en: "Christmas gift: 50% discount on BetRedge Pro",
      es: "Regalo de Navidad: 50% de descuento en BetRedge Pro",
      fr: "Cadeau de Noël : 50 % de réduction sur BetRedge Pro", ru: "Подарок к Рождеству: скидка 50% на BetRedge Pro" },
    body: {
      it: "BetRedge Pro costa $29.99 al mese o $329.99 l'anno. Fino al {deadline} il primo pagamento, mensile o annuale, costa la metà. Pro apre le partite del giorno di calcio e tennis, l'analisi completa dove disponibile, il Weekly Model Case e le probabilità del modello accanto alle quote di mercato. Lo sconto si applica da solo al checkout. Se paghi con carta, l'abbonamento si rinnova a prezzo pieno finché non lo disdici.",
      en: "BetRedge Pro is $29.99 a month or $329.99 a year. Until {deadline}, your first payment, monthly or annual, is half price. Pro opens the day's football and tennis matches, the full analysis where available, the Weekly Model Case, and the model's probabilities next to the market odds. The discount applies automatically at checkout. If you pay by card, the subscription renews at full price until you cancel.",
      es: "BetRedge Pro cuesta $29.99 al mes o $329.99 al año. Hasta el {deadline}, tu primer pago, mensual o anual, cuesta la mitad. Pro abre los partidos del día de fútbol y tenis, el análisis completo donde esté disponible, el Weekly Model Case y las probabilidades del modelo junto a las cuotas del mercado. El descuento se aplica solo al pagar. Si pagas con tarjeta, la suscripción se renueva a precio completo hasta que la canceles.",
      fr: "BetRedge Pro coûte $29.99 par mois ou $329.99 par an. Jusqu'au {deadline}, votre premier paiement, mensuel ou annuel, coûte moitié moins. Pro ouvre les matchs du jour en football et en tennis, l'analyse complète quand elle est disponible, le Weekly Model Case et les probabilités du modèle à côté des cotes du marché. La remise s'applique automatiquement au paiement. Si vous payez par carte, l'abonnement se renouvelle au plein tarif jusqu'à ce que vous le résiliiez.",
      ru: "BetRedge Pro стоит $29.99 в месяц или $329.99 в год. До {deadline} первый платёж, месячный или годовой, стоит вдвое меньше. Pro открывает матчи дня по футболу и теннису, полный анализ там, где он доступен, Weekly Model Case и вероятности модели рядом с рыночными коэффициентами. Скидка применяется автоматически при оплате. При оплате картой подписка продлевается по полной цене, пока вы её не отмените." },
    cta: { path: "/plans", label: {
      it: "Passa a Pro", en: "Go Pro", es: "Pásate a Pro", fr: "Passer à Pro", ru: "Перейти на Pro" } } },
  { key: "acq_day14_reminder", flow: "acquisition", day: 14,
    subject: {
      it: "Più contesto per leggere una partita",
      en: "More context for every match",
      es: "Más contexto para cada partido",
      fr: "Plus de contexte pour chaque match",
      ru: "Больше контекста для каждого матча" },
    body: {
      it: "Passa dal numero al contesto: Pro apre tutte le partite del giorno di calcio e tennis e l’analisi completa dove disponibile. Puoi confrontare le probabilità del modello con le quote di mercato e valutare tu ogni incontro.",
      en: "Go from numbers to context: Pro opens every football and tennis match of the day and full analysis where available. Compare model probabilities with market odds and make your own assessment.",
      es: "Pasa del número al contexto: Pro abre todos los partidos del día de fútbol y tenis y el análisis completo donde esté disponible. Compara las probabilidades del modelo con las cuotas y haz tu propia valoración.",
      fr: "Passez des chiffres au contexte : Pro ouvre tous les matchs du jour en football et en tennis et l’analyse complète quand elle est disponible. Comparez probabilités du modèle et cotes pour vous faire votre propre avis.",
      ru: "От цифр к контексту: Pro открывает все матчи дня по футболу и теннису и полный анализ там, где он доступен. Сравнивайте вероятности модели с коэффициентами и делайте собственные выводы." } },
  // #CRM-FAKE-OFFERS-0805: prometteva "−30% per 48h", sconto mai esistito.
  { key: "acq_day21_last_chance", flow: "acquisition", day: 21, requiresLaunchPromo: true,
    subject: {
      it: "Il tuo primo Pro a metà prezzo",
      en: "Your first Pro payment at half price",
      es: "Tu primer pago Pro a mitad de precio",
      fr: "Votre premier paiement Pro à moitié prix",
      ru: "Первый платёж Pro за полцены" },
    body: {
      it: "BetRedge Pro costa $29.99 al mese o $329.99 l'anno. Fino al {deadline} il primo pagamento, mensile o annuale, costa la metà. Pro apre le partite del giorno di calcio e tennis, l'analisi completa dove disponibile, il Weekly Model Case e le probabilità del modello accanto alle quote di mercato. Lo sconto si applica da solo al checkout. Se paghi con carta, l'abbonamento si rinnova a prezzo pieno finché non lo disdici.",
      en: "BetRedge Pro is $29.99 a month or $329.99 a year. Until {deadline}, your first payment, monthly or annual, is half price. Pro opens the day's football and tennis matches, the full analysis where available, the Weekly Model Case, and the model's probabilities next to the market odds. The discount applies automatically at checkout. If you pay by card, the subscription renews at full price until you cancel.",
      es: "BetRedge Pro cuesta $29.99 al mes o $329.99 al año. Hasta el {deadline}, tu primer pago, mensual o anual, cuesta la mitad. Pro abre los partidos del día de fútbol y tenis, el análisis completo donde esté disponible, el Weekly Model Case y las probabilidades del modelo junto a las cuotas del mercado. El descuento se aplica solo al pagar. Si pagas con tarjeta, la suscripción se renueva a precio completo hasta que la canceles.",
      fr: "BetRedge Pro coûte $29.99 par mois ou $329.99 par an. Jusqu'au {deadline}, votre premier paiement, mensuel ou annuel, coûte moitié moins. Pro ouvre les matchs du jour en football et en tennis, l'analyse complète quand elle est disponible, le Weekly Model Case et les probabilités du modèle à côté des cotes du marché. La remise s'applique automatiquement au paiement. Si vous payez par carte, l'abonnement se renouvelle au plein tarif jusqu'à ce que vous le résiliiez.",
      ru: "BetRedge Pro стоит $29.99 в месяц или $329.99 в год. До {deadline} первый платёж, месячный или годовой, стоит вдвое меньше. Pro открывает матчи дня по футболу и теннису, полный анализ там, где он доступен, Weekly Model Case и вероятности модели рядом с рыночными коэффициентами. Скидка применяется автоматически при оплате. При оплате картой подписка продлевается по полной цене, пока вы её не отмените." } },
  // #CRM-FAKE-OFFERS-0805: prometteva "−30% + 3 giorni di prova Pro". Nel prodotto
  // NON esiste né il −30% né alcun meccanismo di trial (verificato: l'unico
  // "trialing" è lo stato di una subscription Stripe, che leggiamo, non concediamo).
  // Erano due promesse impossibili nella stessa email, e ne sono uscite 2 copie.
  { key: "acq_day28_final", flow: "acquisition", day: 28, requiresLaunchPromo: true,
    subject: {
      it: "Il tuo primo Pro a metà prezzo",
      en: "Your first Pro payment at half price",
      es: "Tu primer pago Pro a mitad de precio",
      fr: "Votre premier paiement Pro à moitié prix",
      ru: "Первый платёж Pro за полцены" },
    body: {
      it: "BetRedge Pro costa $29.99 al mese o $329.99 l'anno. Fino al {deadline} il primo pagamento, mensile o annuale, costa la metà. Pro apre le partite del giorno di calcio e tennis, l'analisi completa dove disponibile, il Weekly Model Case e le probabilità del modello accanto alle quote di mercato. Lo sconto si applica da solo al checkout. Se paghi con carta, l'abbonamento si rinnova a prezzo pieno finché non lo disdici.",
      en: "BetRedge Pro is $29.99 a month or $329.99 a year. Until {deadline}, your first payment, monthly or annual, is half price. Pro opens the day's football and tennis matches, the full analysis where available, the Weekly Model Case, and the model's probabilities next to the market odds. The discount applies automatically at checkout. If you pay by card, the subscription renews at full price until you cancel.",
      es: "BetRedge Pro cuesta $29.99 al mes o $329.99 al año. Hasta el {deadline}, tu primer pago, mensual o anual, cuesta la mitad. Pro abre los partidos del día de fútbol y tenis, el análisis completo donde esté disponible, el Weekly Model Case y las probabilidades del modelo junto a las cuotas del mercado. El descuento se aplica solo al pagar. Si pagas con tarjeta, la suscripción se renueva a precio completo hasta que la canceles.",
      fr: "BetRedge Pro coûte $29.99 par mois ou $329.99 par an. Jusqu'au {deadline}, votre premier paiement, mensuel ou annuel, coûte moitié moins. Pro ouvre les matchs du jour en football et en tennis, l'analyse complète quand elle est disponible, le Weekly Model Case et les probabilités du modèle à côté des cotes du marché. La remise s'applique automatiquement au paiement. Si vous payez par carte, l'abonnement se renouvelle au plein tarif jusqu'à ce que vous le résiliiez.",
      ru: "BetRedge Pro стоит $29.99 в месяц или $329.99 в год. До {deadline} первый платёж, месячный или годовой, стоит вдвое меньше. Pro открывает матчи дня по футболу и теннису, полный анализ там, где он доступен, Weekly Model Case и вероятности модели рядом с рыночными коэффициентами. Скидка применяется автоматически при оплате. При оплате картой подписка продлевается по полной цене, пока вы её не отмените." } },
  // Chiude la scala: dice "non ti scriviamo più", quindi deve stare DOPO le offerte.
  // Nella sequenza originale di Steve era al giorno 14, prima di due sconti.
  { key: "acq_day35_door_open", flow: "acquisition", day: 35,
    subject: {
      it: "Niente più promemoria, la porta resta aperta", en: "No more reminders — the door stays open",
      es: "No más recordatorios, la puerta sigue abierta", fr: "Plus de rappels — la porte reste ouverte",
      ru: "Больше никаких напоминаний — дверь открыта" },
    body: {
      it: "Qui termina questa sequenza di promemoria. Il tuo piano Free resta disponibile, con 3 pick per sport al giorno. Quando vorrai esplorare tutte le partite di calcio e tennis e le analisi disponibili, troverai Pro nella pagina dei piani.",
      en: "This reminder sequence ends here. Your Free plan stays available, with 3 picks per sport per day. Whenever you want to explore every football and tennis match and the available analysis, find Pro on the plans page.",
      es: "Aquí termina esta secuencia de recordatorios. Tu plan Free sigue disponible, con 3 picks por deporte al día. Cuando quieras explorar todos los partidos de fútbol y tenis y los análisis disponibles, encontrarás Pro en la página de planes.",
      fr: "Cette séquence de rappels se termine ici. Votre plan Free reste disponible, avec 3 pronostics par sport et par jour. Pour explorer tous les matchs de football et de tennis et les analyses disponibles, retrouvez Pro sur la page des plans.",
      ru: "Эта серия напоминаний завершается. Free остаётся доступен: 3 прогноза по каждому виду спорта в день. Когда захотите изучить все матчи по футболу и теннису и доступный анализ, Pro будет на странице тарифов." } },
  { key: "ret_7d_before", flow: "retention", day: 7,
    subject: {
      it: "Il tuo accesso scade tra 7 giorni", en: "Your access expires in 7 days", es: "Tu acceso caduca en 7 días",
      fr: "Votre accès expire dans 7 jours", ru: "Ваш доступ истекает через 7 дней" },
    // #CRM-COPY-TRUTHFUL-0817: prometteva "il riepilogo del mese", che questa
    // email non contiene e che il prodotto non genera. Al suo posto la cosa vera
    // e concreta: alla scadenza si torna al Free, che è 3 pick per sport al giorno.
    // #CRM-RENEWAL-COND-0819: la frase sul rinnovo era FALSA per metà dei clienti.
    // Il 19/08 calde ha verificato nel sorgente che i selling plan Shopify hanno
    // `billingPolicy.recurring.interval` = MONTH/YEAR, quindi si rinnovano da soli;
    // solo gli SKU marcati `recurring:false` non lo fanno. Dire "l'accesso non si
    // rinnova da solo: paga di nuovo" a un abbonato carta è dirgli il contrario del
    // vero, e nella peggiore delle letture è invitarlo a pagare due volte. Ora la
    // clausola è il token {renewal}, risolto per rail di pagamento — e in assenza di
    // informazione NON dice nulla, invece di indovinare.
    body: {
      it: "Alla scadenza torni al piano Free: 3 pick per sport al giorno. {renewal}",
      en: "When it expires you go back to Free: 3 picks per sport a day. {renewal}",
      es: "Al caducar vuelves al plan Free: 3 picks por deporte al día. {renewal}",
      fr: "À l'échéance vous repassez au plan Free : 3 pronostics par sport et par jour. {renewal}",
      ru: "После истечения вы вернётесь на тариф Free: 3 прогноза по каждому виду спорта в день. {renewal}" } },
  { key: "ret_3d_before", flow: "retention", day: 3,
    subject: {
      it: "Rinnova: 3 giorni alla scadenza", en: "Renew: 3 days to expiry", es: "Renueva: quedan 3 días",
      fr: "Renouvelez : 3 jours avant l'échéance", ru: "Продлите: осталось 3 дня" },
    body: {
      it: "Continua da dove sei. Rinnovo rapido, nessuna interruzione del board.",
      en: "Continue where you left off. Quick renewal, no break in the board.",
      es: "Continúa donde estás. Renovación rápida, sin interrupciones del board.",
      fr: "Reprenez là où vous êtes. Renouvellement rapide, aucune interruption du board.",
      ru: "Продолжайте с того же места. Быстрое продление, борд без перерывов." } },
  { key: "ret_1d_before", flow: "retention", day: 1,
    // #CRM-COPY-TRUTHFUL-0817: prometteva un "bonus fedeltà (early access)" e una
    // "streak" che NON esistono nel prodotto (grep: nessun early access, nessuna
    // streak, nessun programma fedeltà). Restano solo fatti verificabili: la data
    // di scadenza e il fatto che lo storico non si perde.
    subject: {
      it: "Ultimo promemoria: domani scade", en: "Final reminder: expires tomorrow", es: "Último recordatorio: caduca mañana",
      fr: "Dernier rappel : expire demain", ru: "Последнее напоминание: завтра истекает" },
    body: {
      it: "Domani scade. Rinnova ora per non interrompere l'accesso al board completo; il tuo storico resta salvato in ogni caso.",
      en: "Expires tomorrow. Renew now to keep the full board without a gap; your history stays saved either way.",
      es: "Mañana caduca. Renueva ahora para no interrumpir el acceso al board completo; tu historial queda guardado en cualquier caso.",
      fr: "Ça expire demain. Renouvelez maintenant pour garder le board complet sans interruption ; votre historique reste sauvegardé dans tous les cas.",
      ru: "Завтра доступ истекает. Продлите сейчас, чтобы не терять полный борд; ваша история сохраняется в любом случае." } },
  { key: "wb_day1_expired", flow: "winback", day: 1,
    subject: {
      it: "Il tuo accesso è scaduto", en: "Your access has expired", es: "Tu acceso ha caducado",
      fr: "Votre accès a expiré", ru: "Ваш доступ истёк" },
    body: {
      it: "Il tuo storico e i risultati sono salvati. Riattiva per riprendere da dove avevi lasciato.",
      en: "Your history and results are saved. Reactivate to pick up where you left off.",
      es: "Tu historial y tus resultados están guardados. Reactiva para retomar donde lo dejaste.",
      fr: "Votre historique et vos résultats sont sauvegardés. Réactivez pour reprendre là où vous en étiez.",
      ru: "Ваша история и результаты сохранены. Активируйте снова, чтобы продолжить с того же места." } },
  { key: "wb_day7_renew", flow: "winback", day: 7,
    subject: {
      it: "Riprendi da dove eri", en: "Continue from where you stopped", es: "Retoma donde lo dejaste",
      fr: "Reprenez là où vous en étiez", ru: "Вернитесь туда, где остановились" },
    body: {
      it: "Vuoi rivedere il modello in azione? Il Weekly Model Case raccoglie un approfondimento settimanale. Apri la pagina per leggere il caso e le condizioni di accesso attuali, poi decidi se tornare a Pro.",
      en: "Want to see the model in action again? The Weekly Model Case brings together a weekly analysis. Open the page to explore the case and current access conditions, then decide whether to return to Pro.",
      es: "¿Quieres volver a ver el modelo en acción? El Weekly Model Case reúne un análisis semanal. Abre la página para explorar el caso y las condiciones de acceso actuales, y decide si vuelves a Pro.",
      fr: "Envie de revoir le modèle en action ? Le Weekly Model Case propose une analyse hebdomadaire. Ouvrez la page pour découvrir le cas et les conditions d’accès actuelles, puis décidez si vous souhaitez revenir à Pro.",
      ru: "Хотите снова увидеть модель в работе? Weekly Model Case — это еженедельный разбор. Откройте страницу, изучите пример и текущие условия доступа, затем решите, возвращаться ли к Pro." },
    // Questo touchpoint apre direttamente il caso settimanale descritto.
    cta: { path: "/weekly-model-case", label: WEEKLY_PICK_CTA } },
  // #CRM-COPY-TRUTHFUL-0817: prometteva "un'offerta riservata / private offer"
  // che non esiste — e NON era nemmeno promo-gated, quindi il CTA portava al
  // prezzo pieno. Nota: la promo di lancio vale sul PRIMO acquisto, quindi per un
  // ex-pagante non sarebbe applicabile comunque: qui non può esistere un'offerta,
  // e la chiave resta `wb_day14_offer` perché è la PK del dedup (rinominarla
  // rimanderebbe l'email a chi l'ha già ricevuta).
  { key: "wb_day14_offer", flow: "winback", day: 14,
    subject: {
      it: "Cosa resta chiuso sul piano Free", en: "What stays locked on Free", es: "Qué sigue cerrado en el plan Free",
      fr: "Ce qui reste fermé sur le plan Free", ru: "Что остаётся закрытым на тарифе Free" },
    body: {
      it: "Il Free ti dà 3 pick per sport al giorno. Pro apre tutte le partite del giorno di calcio e tennis, con l’analisi completa dove disponibile e il Weekly Model Case. Confronta i piani e scegli l’accesso adatto a te.",
      en: "Free gives you 3 picks per sport each day. Pro opens every football and tennis match of the day, full analysis where available, and the Weekly Model Case. Compare plans and choose the access that fits you.",
      es: "Free te da 3 picks por deporte al día. Pro abre todos los partidos del día de fútbol y tenis, el análisis completo donde esté disponible y el Weekly Model Case. Compara los planes y elige tu acceso.",
      fr: "Free vous donne 3 pronostics par sport et par jour. Pro ouvre tous les matchs du jour en football et en tennis, l’analyse complète quand elle est disponible et le Weekly Model Case. Comparez les plans et choisissez votre accès.",
      ru: "Free даёт 3 прогноза по каждому виду спорта в день. Pro открывает все матчи дня по футболу и теннису, полный анализ там, где он доступен, и Weekly Model Case. Сравните тарифы и выберите подходящий доступ." } },
  { key: "wb_day21_final", flow: "winback", day: 21,
    subject: {
      it: "Ultimo promemoria", en: "Last reminder", es: "Último recordatorio",
      fr: "Dernier rappel", ru: "Последнее напоминание" },
    body: {
      it: "Questo è l’ultimo messaggio di questa sequenza. Puoi continuare con il piano Free: il tuo account e lo storico restano disponibili. Se vorrai tornare alle analisi Pro, potrai farlo dalla pagina dei piani.",
      en: "This is the last message in this sequence. You can continue with Free: your account and history remain available. Whenever you want Pro analysis again, you can return from the plans page.",
      es: "Este es el último mensaje de esta secuencia. Puedes seguir con Free: tu cuenta y tu historial siguen disponibles. Si quieres volver a los análisis Pro, puedes hacerlo desde la página de planes.",
      fr: "C’est le dernier message de cette séquence. Vous pouvez continuer avec Free : votre compte et votre historique restent disponibles. Pour retrouver les analyses Pro, rendez-vous sur la page des plans.",
      ru: "Это последнее письмо в этой серии. Вы можете продолжать с Free: аккаунт и история остаются доступны. Вернуться к анализу Pro можно в любое время на странице тарифов." } },
];

// Le chiavi dei touchpoint che parlano di sconto. Derivata dai dati, non scritta
// a mano: aggiungere un'offerta senza gatarla diventa impossibile per distrazione.
export function promoGatedKeys(): Set<string> {
  return new Set(CRM_TOUCHPOINTS.filter((t) => t.requiresLaunchPromo).map((t) => t.key));
}

// #CRM-FAKE-OFFERS-0805 — la data di fine campagna, localizzata. Legge la stessa
// env che governa lo sconto server-side, così l'email non può annunciare una
// scadenza diversa da quella che il checkout applica.
export function launchDeadlineLabel(lang: CrmLang, iso?: string | null): string | null {
  const raw = iso ?? process.env.LAUNCH_PROMO_DEADLINE;
  if (!raw) return null;
  const d = new Date(raw);
  if (!Number.isFinite(d.getTime())) return null;
  try {
    // timeZone UTC NON è un dettaglio: launchPromoActive() confronta `now < deadline`
    // in UTC, mentre toLocaleDateString userebbe il fuso del server. Con una
    // deadline a 23:59Z e un server in Europa l'email avrebbe annunciato il GIORNO
    // DOPO la scadenza reale — cioè un'altra promessa che il checkout rifiuta.
    // Meglio la data che il server applica davvero.
    return d.toLocaleDateString(DATE_LOCALE[lang], {
      day: "numeric", month: "long", timeZone: "UTC",
    });
  } catch {
    return d.toISOString().slice(0, 10); // fallback: mai un token grezzo in un'email
  }
}

// #CRM-RENEWAL-COND-0819 — la clausola sul rinnovo, per rail di pagamento.
// Tre casi e non due, perché `plan_source` non basta a decidere in un caso:
//   - rail one-off (PayGate/crypto, PayPal): il pagamento è singolo → la frase
//     originale è VERA e resta;
//   - Shopify: il selling plan è ricorrente (MONTH/YEAR) ma NESSUNO esegue
//     l'addebito del ciclo successivo (#SHOPIFY-NO-BILLER-0911, sotto) → di fatto
//     l'accesso si ferma alla scadenza come un one-off;
//   - tutto il resto (referral, manuale, admin, sorgente assente): NESSUNA clausola.
//     Chi non ha pagato non deve leggere "paga di nuovo", e su un dato mancante il
//     silenzio è l'unica cosa che non può essere falsa.
const RENEWAL_CLAUSE: Record<"oneoff" | "recurring", L10n> = {
  oneoff: {
    it: "L'accesso non si rinnova da solo: per continuare serve un nuovo pagamento.",
    en: "Access doesn't auto-renew: continuing takes a new payment.",
    es: "El acceso no se renueva solo: para continuar hace falta un nuevo pago.",
    fr: "L'accès ne se renouvelle pas tout seul : continuer demande un nouveau paiement.",
    ru: "Доступ не продлевается сам: чтобы продолжить, нужен новый платёж.",
  },
  recurring: {
    it: "Il tuo piano si rinnova da solo alla scadenza: non devi fare nulla.",
    en: "Your plan renews itself at the end of the period: there's nothing to do.",
    es: "Tu plan se renueva solo al vencimiento: no tienes que hacer nada.",
    fr: "Votre plan se renouvelle tout seul à l'échéance : rien à faire.",
    ru: "Ваш тариф продлевается автоматически: делать ничего не нужно.",
  },
};

/**
 * Rail → clausola. Sorgente sconosciuta o non-pagante ⇒ stringa vuota (nessun claim).
 *
 * #CRM-RENEWAL-COND-0819, secondo giro: la prima versione trattava `shopify` come
 * AMBIGUO e usava una frase con un "se". Era inutilmente prudente: `plan-grant.ts:370`
 * distingue GIÀ i due casi e lo scrive nel dato —
 *   `shopify`        = dietro c'è un subscription contract
 *   `shopify_oneoff` = 30 giorni comprati una volta, nessun contratto
 *
 * #SHOPIFY-NO-BILLER-0911 — terzo giro, e qui la premessa di cui sopra cade.
 * Su Shopify **il contratto non si addebita da solo**: la piattaforma lo crea al
 * checkout e poi si ferma; il ciclo successivo parte solo se un'app chiama
 * `subscriptionBillingAttemptCreate` sul contratto. Nel repo quella chiamata non
 * esiste (zero occorrenze) e nessuna app di billing possiede i selling plan
 * `692497973585`/`692498071889` — creati dal nostro custom app, che ha solo
 * `read_products,write_products`. Quindi a `plan_source='shopify'` l'accesso
 * scade e basta, esattamente come un one-off, e la frase "si rinnova da solo:
 * non devi fare nulla" era falsa: il cliente carta l'ha ricevuta tre volte
 * (ret_7d/3d/1d) prima di decadere in silenzio.
 * → `shopify` esce dai ricorrenti e prende la clausola one-off, che è l'unica
 * vera oggi e non promette un addebito che nessuno eseguirà.
 * **Quando rimettere `shopify` fra i ricorrenti:** solo dopo che un biller reale
 * (app nativa Shopify Subscriptions o equivalente) possiede i selling plan ED è
 * verificato un secondo ciclo addebitato davvero — non prima.
 * `stripe` resta fra i ricorrenti perché lì l'addebito lo esegue Stripe (c'è
 * `stripe_subscription_id` sul profilo); è dormiente, ma se si accende la frase è
 * giusta senza dover ripassare da qui.
 */
export function renewalClause(lang: CrmLang, planSource?: string | null): string {
  const s = (planSource ?? "").trim().toLowerCase();
  if (s === "stripe") return RENEWAL_CLAUSE.recurring[lang];
  if (
    s === "shopify" || s === "shopify_oneoff" ||
    s === "paygate" || s === "paypal" || s === "crypto"
  ) {
    return RENEWAL_CLAUSE.oneoff[lang];
  }
  return "";
}


const ACCOUNT_LABEL: L10n = {
      it: "Gestisci il tuo piano",
      en: "Manage your plan",
      es: "Gestiona tu plan",
      fr: "Gérer votre plan",
      ru: "Управлять тарифом" };
const RECURRING_SUBJECT: L10n = {
      it: "Il prossimo periodo Pro: tra {days} giorni",
      en: "Your next Pro period: in {days} days",
      es: "Tu próximo periodo Pro: en {days} días",
      fr: "Votre prochaine période Pro : dans {days} jours",
      ru: "Следующий период Pro: через {days} дн." };
const RECURRING_BODY: L10n = {
      it: "Il periodo Pro attuale sta per concludersi. Il tuo piano si rinnova da solo, salvo disdetta: non serve un nuovo acquisto. Apri il profilo per verificare lo stato dell’abbonamento e gestirlo. Se hai già cancellato, l’accesso Pro termina alla fine del periodo pagato.",
      en: "Your current Pro period is coming to an end. Your subscription renews automatically unless cancelled: you do not need to buy another plan. Open your profile to check and manage your subscription. If you have already cancelled, Pro access ends at the end of the paid period.",
      es: "Tu periodo Pro actual está por terminar. La suscripción se renueva automáticamente salvo cancelación: no necesitas comprar otro plan. Abre tu perfil para comprobar y gestionar la suscripción. Si ya la has cancelado, Pro termina al finalizar el periodo pagado.",
      fr: "Votre période Pro actuelle arrive à son terme. L’abonnement se renouvelle automatiquement sauf résiliation : aucun nouvel achat n’est nécessaire. Ouvrez votre profil pour vérifier et gérer l’abonnement. Si vous avez déjà résilié, Pro prend fin à la fin de la période payée.",
      ru: "Текущий период Pro подходит к концу. Подписка продлевается автоматически, если не отменена: покупать другой тариф не нужно. Откройте профиль, чтобы проверить статус и управлять подпиской. Если вы уже отменили её, доступ Pro завершится в конце оплаченного периода." };

export function renderCrm(
  key: string,
  lang: CrmLang,
  identifier: string,
  opts?: { launchDeadline?: string | null; planSource?: string | null }
): { subject: string; html: string; text: string; unsubUrl: string } | null {
  const t = CRM_TOUCHPOINTS.find((x) => x.key === key);
  if (!t) return null;
  // Destinazione: i piani per default, la pagina del prodotto se il touchpoint ne
  // dichiara una. Il parametro `crm=<key>` resta su ENTRAMBE le strade — è quello
  // che permette di attribuire una conversione all'email che l'ha generata, e
  // perderlo sul percorso nuovo renderebbe la Weekly Model Case l'unica cosa non
  // misurabile del CRM.
  const recurring = t.flow === "retention" && ["shopify", "stripe"].includes((opts?.planSource ?? "").trim().toLowerCase());
  const path = recurring ? "/app" : key === "onb_activate" ? "/app" : t.cta?.path ?? "/plans";
  const sep = path.includes("?") ? "&" : "?";
  const href = `${SITE}${path}${sep}crm=${encodeURIComponent(t.key)}`;
  const label = recurring ? ACCOUNT_LABEL[lang] : t.cta?.label[lang] ?? OPEN_LABEL[lang];
  let body = t.body[lang];
  let subject = t.subject[lang];
  if (t.flow === "retention") {
    body = recurring ? RECURRING_BODY[lang] : `${t.body[lang].replace("{renewal}", "")} {renewal}`;
    if (recurring) subject = RECURRING_SUBJECT[lang].replace("{days}", String(t.day));
  }
  // Un token non sostituito finirebbe letteralmente nell'inbox ("fino al
  // {deadline}"), quindi senza una data VERA non si renderizza affatto: chi
  // chiama tratta il null come "niente da inviare". Fail-closed, come lo sconto.
  if (body.includes("{deadline}")) {
    const deadline = launchDeadlineLabel(lang, opts?.launchDeadline);
    if (!deadline) return null;
    body = body.replaceAll("{deadline}", deadline);
  }
  // {renewal}: a differenza di {deadline} NON è fail-closed, perché la stringa vuota
  // è un esito legittimo e desiderato (nessuna affermazione sul rinnovo). Va però
  // ripulita la spaziatura, altrimenti resta un doppio spazio prima del punto finale
  // — il tipo di dettaglio che fa sembrare l'email generata male.
  if (body.includes("{renewal}")) {
    body = body.replaceAll("{renewal}", renewalClause(lang, opts?.planSource))
      .replace(/[ \t]{2,}/g, " ")
      .trim();
  }
  const unsub = `${SITE}/api/crm/unsubscribe?t=${unsubToken(identifier)}`;
  const unl = UNSUB_LABEL[lang];
  const inner = `${brandHeading(subject)}${body.split(/\n\n/).map(brandText).join("")}${brandCta(label, href)}`;
  return {
    subject,
    html: brandedShell(inner, { lang, hero: t.flow === "winback" || t.flow === "retention" ? "history" : "analysis", heroHref: href, footerHtml: footer(identifier, lang) }),
    text: `${body}\n\n${label}: ${href}\n\n— ${unl}: ${unsub}`,
    unsubUrl: unsub,
  };
}
