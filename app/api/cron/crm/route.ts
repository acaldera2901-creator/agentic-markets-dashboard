import { NextResponse } from "next/server";
import { verifyBearer } from "@/lib/admin-auth";
import { dbQuery, dbQueryStrict, dbExecute } from "@/lib/db";
import { buildSegmentQuery } from "@/lib/segments";
import { resolveFlow, dueTriggers, isEligible, flowAllowed, type CrmProfile } from "@/lib/crm";
import { CRM_TOUCHPOINTS, renderCrm, resolveCrmLang, promoGatedKeys } from "@/lib/crm-content";
import { sendTransactional } from "@/lib/notify";
import { launchPromoActive } from "@/lib/paygate";
import { promoEligibility } from "@/lib/creator-promo";

// Le chiavi che parlano di sconto, risolte una volta sola (#CRM-FAKE-OFFERS-0805).
const promoGated = promoGatedKeys();

export const dynamic = "force-dynamic";

// Motore CRM giornaliero. Dry-run di default (logga, NON invia) finché non si
// passa ?send=1 (e l'env CRM_SEND_ENABLED="1"): doppio gate per il primo invio reale.
export async function GET(req: Request) {
  if (!verifyBearer(req, process.env.CRON_SECRET)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const url = new URL(req.url);

  // QA test-send: ?test=<email>&key=<touchpoint>&lang=it|en|es|fr|ru invia UN solo
  // touchpoint brandizzato a quell'indirizzo, SENZA scrivere su crm_trigger_sends
  // (nessun effetto sul giro reale). Per verificare il rendering in una casella
  // vera prima del primo invio ai clienti.
  const testTo = url.searchParams.get("test");
  if (testTo) {
    const key = url.searchParams.get("key") || "onb_activate";
    const lang = resolveCrmLang(url.searchParams.get("lang"));
    const mail = renderCrm(key, lang, testTo);
    if (!mail) return NextResponse.json({ error: `unknown touchpoint key '${key}'`, keys: CRM_TOUCHPOINTS.map((t) => t.key) }, { status: 400 });
    const res = await sendTransactional({
      type: "winback",
      to: testTo,
      subject: `[TEST] ${mail.subject}`,
      html: mail.html,
      text: mail.text,
      headers: { "List-Unsubscribe": `<${mail.unsubUrl}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
      meta: { crm: key, test: true },
    });
    return NextResponse.json({ ok: true, test: true, to: testTo, key, lang, sent: res.sent, error: res.error });
  }

  const live = url.searchParams.get("send") === "1" && process.env.CRM_SEND_ENABLED === "1";

  // #PROMO50-BLAST-1207 — invio una tantum, separato dal giro giornaliero (che per
  // l'acquisition resta spento: flowAllowed("acquisition") = false).
  const campaign = url.searchParams.get("campaign");
  if (campaign !== null) {
    if (campaign !== PROMO50_CAMPAIGN) return NextResponse.json({ error: `unknown campaign '${campaign}'` }, { status: 400 });
    return NextResponse.json(await runPromo50(live));
  }

  const nowISO = new Date().toISOString();

  const profiles = (await dbQuery<CrmProfile>(
    `SELECT identifier, plan, plan_source, language, created_at::text, activated_at::text, plan_expires_at::text, marketing_opt_out, marketing_opt_in
       FROM profiles`
  )) ?? [];

  // mappa identifier -> set di trigger già inviati
  const sentRows = (await dbQuery<{ trigger_key: string; identifier: string }>(
    "SELECT trigger_key, identifier FROM crm_trigger_sends"
  )) ?? [];
  const sentByUser = new Map<string, Set<string>>();
  for (const r of sentRows) {
    const s = sentByUser.get(r.identifier) ?? new Set<string>();
    s.add(r.trigger_key);
    sentByUser.set(r.identifier, s);
  }

  let planned = 0, sent = 0, failed = 0, skipped = 0;
  const preview: { to: string; flow: string; key: string }[] = [];

  for (const p of profiles) {
    if (!isEligible(p)) continue;
    const { flow, dayInFlow } = resolveFlow(p, nowISO);
    if (flow === "none") continue;
    // Consenso per-flow (legale): acquisition (sconti a free) solo con opt-in esplicito.
    if (!flowAllowed(flow, p)) continue;
    let due = dueTriggers(flow, dayInFlow, CRM_TOUCHPOINTS, sentByUser.get(p.identifier) ?? new Set());
    // #CRM-FAKE-OFFERS-0805 — un touchpoint che PARLA di sconto non parte se lo
    // sconto non esiste per chi lo riceve. Prima tre email di acquisition
    // promettevano −20%/72h, −30%/48h e −30% + 3 giorni di prova Pro: nessuno dei
    // tre sconti e nessun trial sono mai esistiti nel codice, e ne sono uscite 8
    // copie a 4 persone reali. Il filtro sta QUI e non nel copy perché la
    // condizione è dinamica: promo attiva E primo acquisto di QUEL cliente.
    if (due.some((t) => promoGated.has(t.key))) {
      let promoOk = launchPromoActive();
      if (promoOk) {
        try {
          promoOk = (await promoEligibility(p.identifier)).firstPaidOrder;
        } catch (e) {
          // Fail-closed: se non sappiamo se ha diritto allo sconto, non glielo
          // promettiamo. Stessa regola del checkout, che in dubbio fa prezzo pieno.
          console.error("[cron/crm] promo eligibility failed:", p.identifier, String(e));
          promoOk = false;
        }
      }
      if (!promoOk) due = due.filter((t) => !promoGated.has(t.key));
    }
    if (due.length === 0) continue;
    const toSend = due[due.length - 1];           // il più recente dovuto
    const toSuppress = due.slice(0, -1);          // dovuti precedenti mancati → consuma senza inviare
    planned++;
    if (preview.length < 50) preview.push({ to: p.identifier, flow, key: toSend.key });
    if (!live) continue;
    const lang = resolveCrmLang(p.language);
    // #CRM-RENEWAL-COND-0819: il rail serve alla clausola sul rinnovo. Passarlo qui
    // e non dentro renderCrm perché è un dato del PROFILO, e il renderer resta una
    // funzione pura del suo input (è quello che lo rende testabile senza DB).
    const mail = renderCrm(toSend.key, lang, p.identifier, { planSource: p.plan_source });
    if (!mail) { console.warn("[cron/crm] no template for", toSend.key); skipped++; continue; }
    let res: { sent: boolean; error?: string };
    try {
      res = await sendTransactional({
        // #MAIL-I18N-5LANG-0805: il flusso VERO, non "winback" per tutti — così
        // `notifications` si può contare per flusso.
        type: flow,
        to: p.identifier,
        subject: mail.subject,
        html: mail.html,
        text: mail.text,
        // One-click unsubscribe (RFC 8058): richiesto da Gmail/Yahoo per invii
        // bulk e per l'obbligo di disiscrizione facile (legale-compliance).
        headers: {
          "List-Unsubscribe": `<${mail.unsubUrl}>`,
          "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
        },
        meta: { crm: toSend.key, flow },
      });
    } catch (e) {
      console.error("[cron/crm] send error:", p.identifier, toSend.key, String(e));
      failed++;
      continue;
    }
    if (res.sent) {
      sent++;
      // Consume the sent touchpoint AND suppress the earlier missed ones, only
      // AFTER a confirmed send — so a render/send failure above never marks a
      // sequence as consumed without an email actually going out.
      for (const t of [...toSuppress, toSend]) {
        try { await dbExecute("INSERT INTO crm_trigger_sends (trigger_key, identifier) VALUES ($1,$2) ON CONFLICT DO NOTHING", [t.key, p.identifier]); } catch (e) { console.error("[cron/crm] dedup insert failed:", String(e)); }
      }
    } else { failed++; }
  }

  return NextResponse.json({ ok: true, live, profiles: profiles.length, planned, sent, failed, skipped, preview });
}

const PROMO50_CAMPAIGN = "promo50_202612";
const PROMO50_KEY = "acq_day14_welcome_offer";
const PROMO50_PACE_MS = 600;

async function runPromo50(live: boolean) {
  // Sconto spento o scaduto: l'email prometterebbe un prezzo che il checkout rifiuta.
  if (!launchPromoActive()) {
    return { ok: true, campaign: PROMO50_CAMPAIGN, live, promoActive: false, planned: 0, sent: 0, reason: "launch promo not active: nothing sent" };
  }
  // Stesso predicato dell'Audience (eligibilitySql): free attivato con opt-in
  // esplicito, nessun opt-out, niente admin né interni. isEligible è la copia TS
  // dello stesso predicato e scarta anche gli identifier senza "@".
  const seg = buildSegmentQuery({ all: [{ field: "plan", op: "eq", value: "free" }] }, { select: "contacts" });
  // Strict: un errore di lettura NON deve sembrare "nessuno ha già ricevuto"
  // (dbQuery lo maschererebbe come [] e il giro reinvierebbe a tutti).
  const candidates = await dbQueryStrict<CrmProfile>(seg.sql, seg.params);
  const already = new Set(
    (await dbQueryStrict<{ identifier: string }>(
      "SELECT identifier FROM crm_trigger_sends WHERE trigger_key = $1", [PROMO50_CAMPAIGN]
    )).map((r) => r.identifier)
  );

  let planned = 0, sent = 0, failed = 0, skipped = 0, notFirstOrder = 0, alreadySent = 0;
  const preview: string[] = [];
  for (const p of candidates) {
    if (p.plan !== "free" || !p.activated_at || !isEligible(p)) continue;
    if (already.has(p.identifier)) { alreadySent++; continue; }
    let first = false;
    try {
      first = (await promoEligibility(p.identifier)).firstPaidOrder;
    } catch (e) {
      console.error("[cron/crm] promo50 eligibility failed:", p.identifier, String(e)); // fail-closed
    }
    if (!first) { notFirstOrder++; continue; }
    planned++;
    if (preview.length < 50) preview.push(p.identifier);
    if (!live) continue;
    const mail = renderCrm(PROMO50_KEY, resolveCrmLang(p.language), p.identifier);
    if (!mail) { skipped++; continue; }
    if (sent + failed > 0) await new Promise((r) => setTimeout(r, PROMO50_PACE_MS));
    let res: { sent: boolean; error?: string };
    try {
      res = await sendTransactional({
        type: "acquisition",
        to: p.identifier,
        subject: mail.subject,
        html: mail.html,
        text: mail.text,
        headers: { "List-Unsubscribe": `<${mail.unsubUrl}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
        meta: { crm: PROMO50_KEY, campaign: PROMO50_CAMPAIGN },
      });
    } catch (e) {
      console.error("[cron/crm] promo50 send error:", p.identifier, String(e));
      failed++;
      continue;
    }
    if (!res.sent) { failed++; continue; }
    sent++;
    // Dedup solo DOPO l'invio confermato, come il giro giornaliero.
    try {
      await dbExecute("INSERT INTO crm_trigger_sends (trigger_key, identifier) VALUES ($1,$2) ON CONFLICT DO NOTHING", [PROMO50_CAMPAIGN, p.identifier]);
    } catch (e) { console.error("[cron/crm] promo50 dedup insert failed:", p.identifier, String(e)); }
  }
  return { ok: true, campaign: PROMO50_CAMPAIGN, live, promoActive: true, candidates: candidates.length, alreadySent, notFirstOrder, planned, sent, failed, skipped, preview };
}
