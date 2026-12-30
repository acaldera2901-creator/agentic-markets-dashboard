import {schedulePurchaseEvent} from '@/lib/business-events';
import { NextResponse } from "next/server";
import {
  verifyShopifyHmac,
  verifyShopifyDisputeHmac,
  extractOrder,
  extractRefund,
  resolveOrderFromVariant,
  isWeeklyPickVariant,
  isShopifyConfigured,
  isFullRefund,
  isCryptoGatewayOrder,
} from "@/lib/shopify";
import { activateShopifyPlan, revokeShopifyPlan } from "@/lib/plan-grant";
import { grantWeeklyPick } from "@/lib/weekly-pick-server";
import { currentWeekStart } from "@/lib/weekly-pick";
import { dbQueryStrict, dbExecute } from "@/lib/db";
import { scheduleAffiliateCommission } from "@/lib/affiliate/ledger";
import { scheduleAffiliateReversal } from "@/lib/affiliate/reversal";
import { shopifyOrderAmounts, shopifyOrderIsNonUsd, shopifyPaidAt, withNonUsdMark, withNotSinglePlanMark } from "@/lib/affiliate/net";
import { opsAlert } from "@/lib/ops-alert";
// #SUB-LIFECYCLE-0828: i topic fuori whitelist non si buttano piu, si osservano.
import {
  isObservedTopic,
  lifecycleEventKey,
  extractResourceId,
  extractLifecycleIdentifier,
} from "@/lib/shopify-lifecycle";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// Traccia l'esito sull'evento. Volutamente non fail-loud: se questa scrittura
// fallisce il grant è già avvenuto, e far throware qui provocherebbe il rollback
// dell'idempotenza e quindi un DOPPIO grant al retry di Shopify.
async function markEvent(orderId: string, status: string, lastError?: string): Promise<void> {
  try {
    await dbExecute(
      `UPDATE shopify_events SET status = $2, last_error = $3 WHERE event_id = $1`,
      [orderId, status, lastError ?? null]
    );
  } catch (e) {
    console.error("[shopify/webhook] markEvent failed:", String(e));
  }
}

// Rimborso/chargeback → revoca l'accesso. L'identifier non è nel payload del
// rimborso: lo recuperiamo dall'evento dell'ordine originale.
async function handleRefund(payload: unknown) {
  const refund = extractRefund(payload);
  if (!refund) return NextResponse.json({ received: true, skipped: "no refund id" });

  // Idempotenza su chiave dedicata: un rimborso NON deve collidere con l'ordine.
  const eventKey = `refund:${refund.refundId}`;
  try {
    const seen = await dbQueryStrict<{ event_id: string }>(
      `SELECT event_id FROM shopify_events WHERE event_id = $1 LIMIT 1`,
      [eventKey]
    );
    if (seen.length > 0) return NextResponse.json({ received: true, duplicate: true });
  } catch (e) {
    console.error("[shopify/webhook] refund idempotency unavailable:", String(e));
    return NextResponse.json({ error: "idempotency unavailable" }, { status: 500 });
  }

  let order: { identifier: string | null; variant_id: string | null; amount: number | null } | null = null;
  try {
    const rows = await dbQueryStrict<{
      identifier: string | null;
      variant_id: string | null;
      amount: string | number | null;
    }>(
      `SELECT identifier, variant_id, amount FROM shopify_events WHERE event_id = $1 LIMIT 1`,
      [refund.orderId]
    );
    const r = rows[0];
    order = r
      ? {
          identifier: r.identifier ?? null,
          variant_id: r.variant_id ?? null,
          amount: r.amount == null ? null : Number(r.amount),
        }
      : null;
  } catch (e) {
    console.error("[shopify/webhook] refund lookup failed:", String(e));
    return NextResponse.json({ error: "refund lookup failed" }, { status: 500 });
  }
  const identifier = order?.identifier ?? null;

  // #AFFILIATE-REVERSAL-1022 — storno della commissione affiliato in proporzione
  // al rimborsato (termini §4), qualunque cosa decida sotto la revoca del piano.
  // Queue before the unknown-order branch too: Shopify can deliver the refund
  // first. The durable inbox will replay it when the commission arrives.
  // Gira dopo la risposta e non lancia mai. Solo con un importo
  // rimborsato con successo: `amount` null = nessuna transazione di rimborso
  // riuscita (fallita, solo restock) → nessun denaro restituito, nessuno storno.
  // Idempotente sull'id del rimborso.
  if (refund.amount != null) {
    scheduleAffiliateReversal({
      rail: "shopify",
      paymentRef: refund.orderId,
      eventRef: refund.refundId,
      refundedGrossUsd: refund.amount,
    });
  } else {
    console.warn(`[shopify/webhook] rimborso ${refund.refundId} senza importo riuscito: nessuno storno affiliato`);
  }

  if (!identifier) {
    // Ordine sconosciuto (es. precedente a questa colonna): non tiriamo a
    // indovinare chi disattivare, lo registriamo per revisione manuale.
    console.error("[shopify/webhook] rimborso senza identifier noto", { refund });
    await dbExecute(
      `INSERT INTO shopify_events (event_id, event_type, status, last_error)
       VALUES ($1, 'refunds/create', 'unresolved', 'order non trovato: revoca manuale')
       ON CONFLICT (event_id) DO NOTHING`,
      [eventKey]
    );
    return NextResponse.json({ received: true, unresolved: true });
  }

  // Un rimborso NON è sempre "spegni l'abbonamento". Due casi che la revoca
  // cieca sbagliava, entrambi a nostro danno o del cliente:
  // 1) rimborso della Weekly Pick (SKU one-off): spegneva l'ABBONAMENTO di chi
  //    aveva comprato anche un piano, cioè revocava un piano regolarmente pagato;
  // 2) rimborso PARZIALE su un annuale (una mensilità, un gesto commerciale):
  //    azzerava 12 mesi pagati.
  // In entrambi i casi non indoviniamo: lasciamo l'accesso e chiediamo mani umane.
  const manual = async (status: string, why: string) => {
    console.error(`[shopify/webhook] rimborso da gestire a mano: ${why}`, { refund, order });
    await dbExecute(
      `INSERT INTO shopify_events (event_id, event_type, identifier, status, last_error)
       VALUES ($1, 'refunds/create', $2, $3, $4)
       ON CONFLICT (event_id) DO NOTHING`,
      [eventKey, identifier, status, why]
    );
    await opsAlert("shopify-refund", [`rimborso ${refund.refundId} da gestire a mano: ${why}`]);
    return NextResponse.json({ received: true, manual: why });
  };

  // #SHOPIFY-REFUND-FAILED-1022 — `amount` null = nessuna transazione di rimborso
  // riuscita (fallita, in attesa, errore, oppure solo restock): nessun denaro è
  // tornato al cliente, quindi non si spegne l'accesso di un utente pagante.
  // Prima isFullRefund(null) valeva «totale» e la revoca partiva lo stesso.
  if (refund.amount == null) {
    return manual("refund-not-successful", "nessuna transazione di rimborso riuscita: accesso mantenuto");
  }
  if (isWeeklyPickVariant(order?.variant_id)) {
    return manual("weekly-refund", "rimborso Weekly Pick: entitlement one-off, piano non toccato");
  }
  if (!isFullRefund(refund.amount, order?.amount ?? null)) {
    return manual(
      "partial-refund",
      `rimborso parziale ${String(refund.amount)}/${String(order?.amount)}: accesso mantenuto`
    );
  }

  let revoked: boolean;
  try {
    revoked = await revokeShopifyPlan(identifier);
  } catch (e) {
    // Nessuna riga di idempotenza scritta → Shopify ritenta il rimborso.
    console.error("[shopify/webhook] revoke failed:", String(e));
    return NextResponse.json({ error: "revoke failed" }, { status: 500 });
  }
  await dbExecute(
    `INSERT INTO shopify_events (event_id, event_type, identifier, status)
     VALUES ($1, 'refunds/create', $2, $3)
     ON CONFLICT (event_id) DO NOTHING`,
    [eventKey, identifier, revoked ? "revoked" : "unresolved"]
  );
  return NextResponse.json({ received: true, revoked });
}

// #AFFILIATE-COMPLETE-1023 — chargeback (Shopify Payments, topic disputes/create):
// the order's affiliate commission is reversed in full, like PayPal REVERSED and
// Stripe charge.dispute.created. An `inquiry` moves no money: nothing reversed.
// The plan is NOT touched here: access is a human decision (ops alert). Idempotent
// on the dispute id (event_ref) in the SQL; a won dispute is restored by hand.
async function handleDispute(payload: unknown) {
  const d = (payload ?? {}) as { id?: unknown; order_id?: unknown; type?: unknown };
  const id = d.id == null ? "" : String(d.id).trim();
  const orderId = d.order_id == null ? "" : String(d.order_id).trim();
  if (!id || !orderId) return NextResponse.json({ received: true, skipped: "no dispute or order id" });
  if (d.type !== "chargeback") return NextResponse.json({ received: true, skipped: `dispute type ${String(d.type)}` });
  scheduleAffiliateReversal({ rail: "shopify", paymentRef: orderId, eventRef: `dispute:${id}`, refundedGrossUsd: null });
  await opsAlert("shopify-dispute", [`chargeback ${id} sull'ordine ${orderId}: commissione affiliato stornata, accesso al piano da valutare a mano`]);
  return NextResponse.json({ received: true, dispute: id });
}

// #SUB-LIFECYCLE-0828 — registra un evento di ciclo di vita SENZA concedere.
//
// Best-effort per costruzione: qualunque errore viene inghiottito e l'handler
// risponde comunque 200. Un webhook senza ack viene ritentato da Shopify per
// giorni, e una riga di osservabilita' non vale un loop di retry sul rail dei
// soldi. `status` e' 'observed': un valore che NESSUNA query della reconcile
// raccoglie (filtra su 'unresolved'/'pending' E event_type = 'orders/paid'),
// doppia difesa perche' una riga di lifecycle non possa mai finire in un
// ri-tentativo di grant.
async function recordLifecycleEvent(topic: string, req: Request, payload: unknown): Promise<void> {
  try {
    const key = lifecycleEventKey(
      topic,
      req.headers.get("x-shopify-webhook-id"),
      extractResourceId(payload)
    );
    await dbExecute(
      `INSERT INTO shopify_events (event_id, event_type, identifier, status)
       VALUES ($1, $2, $3, 'observed')
       ON CONFLICT (event_id) DO NOTHING`,
      [key, topic, extractLifecycleIdentifier(payload)]
    );
  } catch (e) {
    console.error(`[shopify/webhook] lifecycle non registrato (${topic}):`, String(e));
  }
}

// #DISDETTA-1230 — who a renewal belongs to. The first order carries our
// `identifier` cart attribute, but a renewal order is created by the subscription
// app and we have no proof the attribute survives there. Without it we fell back
// to the order email, which the buyer can change at checkout: charged customer, no
// plan. So the first order records customer id → identifier in shopify_events (no
// schema change; every reader of that table filters on event_type).
// Two different accounts for one Shopify customer = ambiguous: never guess, the
// order stays unresolved and alerts a human.
const customerKey = (customerId: string) => `customer:${customerId}`;

async function linkCustomer(customerId: string, identifier: string): Promise<void> {
  await dbExecute(
    `INSERT INTO shopify_events (event_id, event_type, identifier, status)
     VALUES ($1, 'customer-link', LOWER(TRIM($2)), 'linked')
     ON CONFLICT (event_id) DO UPDATE
       SET status = CASE WHEN shopify_events.identifier = EXCLUDED.identifier
                         THEN shopify_events.status ELSE 'ambiguous' END`,
    [customerKey(customerId), identifier]
  );
}

export async function POST(req: Request) {
  if (!isShopifyConfigured()) {
    return NextResponse.json({ error: "shopify not configured" }, { status: 503 });
  }

  const raw = await req.text(); // raw body obbligatorio per l'HMAC
  const hmac = req.headers.get("x-shopify-hmac-sha256");
  const topic = req.headers.get("x-shopify-topic");
  if (!verifyShopifyHmac(raw, hmac) &&
      !(topic === "disputes/create" && verifyShopifyDisputeHmac(raw, hmac))) {
    console.error("[shopify/webhook] bad signature");
    return NextResponse.json({ error: "invalid signature" }, { status: 401 });
  }

  let payload: unknown;
  try {
    payload = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "bad json" }, { status: 400 });
  }
  // Il topic decide il ramo. NIENTE default a orders/paid: un header assente o
  // un topic sconosciuto NON deve concedere (whitelist esplicita sotto).

  if (topic === "refunds/create") {
    return handleRefund(payload);
  }
  if (topic === "disputes/create") {
    return handleDispute(payload);
  }
  // Whitelist: solo orders/paid concede. Qualunque altro topic (o header assente,
  // es. un topic aggiunto in futuro sullo stesso URL) → ack senza grant, così non
  // si concede mai su un ordine non pagato.
  //
  // #SUB-LIFECYCLE-0828: la whitelist del GRANT resta identica — qui sotto non si
  // concede, non si revoca e non si tocca nessun piano. Cambia solo che l'evento
  // viene REGISTRATO invece di essere buttato: senza questo, un contratto
  // disdetto, un addebito rifiutato e un contratto mai creato sono
  // indistinguibili fra loro e dal nulla (misurato il 28/08: un cliente a cui il
  // CRM dichiarava "si rinnova da solo" e' decaduto senza un solo evento a
  // spiegarlo).
  if (topic !== "orders/paid") {
    if (isObservedTopic(topic)) {
      await recordLifecycleEvent(topic as string, req, payload);
    } else if (topic) {
      // Non registrato per non trasformare la tabella in una discarica, ma il
      // nome finisce nei log: se un topic utile ci e' sfuggito si vede qui, e si
      // aggiunge un prefisso in OBSERVED_TOPIC_PREFIXES.
      console.log(`[shopify/webhook] topic non osservato: ${topic}`);
    }
    return NextResponse.json({ received: true, ignored: topic ?? null });
  }

  const order = extractOrder(payload);
  if (!order) {
    return NextResponse.json({ received: true, skipped: "no order id" });
  }

  let ambiguousCustomer = false;
  if (!order.identifierFromCheckout && order.customerId) {
    try {
      const [link] = await dbQueryStrict<{ identifier: string | null; status: string | null }>(
        `SELECT identifier, status FROM shopify_events WHERE event_id = $1 AND event_type = 'customer-link' LIMIT 1`,
        [customerKey(order.customerId)]
      );
      ambiguousCustomer = link?.status === "ambiguous";
      if (link) order.identifier = ambiguousCustomer ? null : link.identifier;
    } catch (e) {
      // Nothing written yet: a 500 makes Shopify redeliver the order.
      console.error("[shopify/webhook] customer link lookup failed:", String(e));
      return NextResponse.json({ error: "customer link unavailable" }, { status: 500 });
    }
  }

  // Idempotenza ATOMICA: l'INSERT È il gate. ON CONFLICT DO NOTHING → chi non
  // ha inserito la riga è una redelivery (duplicato): ack senza grant. Elimina la
  // race SELECT-poi-INSERT — due delivery concorrenti dello stesso ordine
  // passavano entrambe la SELECT → doppio activateShopifyPlan → 2x giorni.
  // #SHOPIFY-CLAIM-1022: NON con `RETURNING`. exec_sql avvolge lo statement in
  // `SELECT … FROM (<stmt>) t`, che per una scrittura è invalido: ricade
  // sull'esecuzione nuda e risponde [] → ogni ordine sembrava un duplicato e il
  // piano non veniva mai concesso (stesso limite documentato in stripe/webhook e
  // crypto/checkout). Ora l'INSERT porta un gettone unico di questa delivery in
  // last_error e una SELECT separata dice chi ha vinto: solo chi ritrova il
  // PROPRIO gettone procede. markEvent sovrascrive last_error su ogni esito.
  // identifier e variant vengono registrati perché la reconcile possa ri-tentare
  // un ordine rimasto senza grant: senza di essi l'evento è irrecuperabile.
  const claim = `claim:${crypto.randomUUID()}`;
  let won: { event_id: string }[];
  let inserted = false;
  try {
    await dbExecute(
      `INSERT INTO shopify_events (event_id, event_type, identifier, variant_id, amount, status, last_error)
       VALUES ($1, 'orders/paid', $2, $3, $4, 'pending', $5)
       ON CONFLICT (event_id) DO NOTHING`,
      [order.orderId, order.identifier, order.variantId, order.totalPrice, claim]
    );
    inserted = true;
    won = await dbQueryStrict<{ event_id: string }>(
      `SELECT event_id FROM shopify_events WHERE event_id = $1 AND last_error = $2 LIMIT 1`,
      [order.orderId, claim]
    );
  } catch (e) {
    console.error("[shopify/webhook] idempotency unavailable:", String(e));
    // Se la riga è forse nostra (INSERT passato, SELECT fallita) la si toglie —
    // SOLO se porta il nostro gettone — così il retry di Shopify non la vede come
    // duplicato e il piano viene concesso. Best-effort: se fallisce, resta
    // `pending` e la reconcile la segnala come stale.
    if (inserted) {
      try {
        await dbExecute(`DELETE FROM shopify_events WHERE event_id = $1 AND last_error = $2`, [order.orderId, claim]);
      } catch (delErr) {
        console.error("[shopify/webhook] claim rollback failed:", String(delErr));
      }
    }
    return NextResponse.json({ error: "idempotency unavailable" }, { status: 500 });
  }
  if (won.length === 0) {
    return NextResponse.json({ received: true, duplicate: true });
  }

  try {
    // #SHOPIFY-MULTILINE-0804 — l'ordine si legge per RIGHE, non solo la prima.
    // Il nostro checkout ne manda sempre una, ma lo storefront è pubblico e un
    // carrello con piano + Weekly Pick concedeva una cosa sola: l'altra era
    // pagata e persa in silenzio, con status "granted"/"weekly" a coprire tutto.
    // `lineItems` vuoto = payload senza righe → si ricade sul singolo variantId
    // così il comportamento su ordini legacy/monoriga resta identico.
    const items = order.lineItems.length > 0
      ? order.lineItems
      : order.variantId
        ? [{ variantId: order.variantId, quantity: 1 }]
        : [];
    const weeklyItems = items.filter((li) => isWeeklyPickVariant(li.variantId));
    const planItems = items.filter((li) => resolveOrderFromVariant(li.variantId) != null);
    const unknownItems = items.filter(
      (li) => !isWeeklyPickVariant(li.variantId) && resolveOrderFromVariant(li.variantId) == null
    );

    // Due piani nello stesso ordine, o due settimane: non si indovina come si
    // sommano (stackare 2 abbonamenti? raddoppiare i giorni?). Si lascia tutto
    // fermo e si chiama una persona — è denaro incassato, non un caso di test.
    const doubled =
      planItems.length > 1 ||
      weeklyItems.length > 1 ||
      planItems.some((li) => li.quantity > 1) ||
      weeklyItems.some((li) => li.quantity > 1);
    // #AFFILIATE-V2-0930 — il totale è il prezzo di UN piano solo se l'ordine ha
    // una sola riga di piano e nient'altro. Sulle righe 'unresolved' lo si scrive
    // in last_error, perché la reconcile (che vede solo variant e amount) non
    // paghi una commissione su un totale che include Weekly Pick o altro.
    const notSinglePlan = doubled || weeklyItems.length > 0 || unknownItems.length > 0;
    if (doubled) {
      const why = withNotSinglePlanMark(
        `ordine con quantità multiple (piani=${planItems.length} weekly=${weeklyItems.length}): grant manuale`,
        true
      );
      console.error(`[shopify/webhook] ${why}`, { order });
      await markEvent(order.orderId, "unresolved", why);
      await opsAlert("shopify-multiline", [`ordine ${order.orderId}: ${why}`]);
      return NextResponse.json({ received: true, unresolved: true });
    }

    // Righe che non sappiamo mappare (SKU nuova, merch, add-on): NON bloccano il
    // resto dell'ordine, ma non spariscono nemmeno — l'incasso c'è stato.
    if (unknownItems.length > 0) {
      const why = `righe non mappabili: ${unknownItems.map((li) => li.variantId).join(",")}`;
      console.error(`[shopify/webhook] ${why}`, { order });
      await opsAlert("shopify-multiline", [`ordine ${order.orderId}: ${why}`]);
    }

    // Weekly Pick: SKU one-off → entitlement della settimana corrente, non un
    // piano. La settimana la decide il SERVER al momento dell'ordine (mai il
    // payload), e grantWeeklyPick è idempotente sulla UNIQUE identifier+week.
    if (weeklyItems.length > 0 && planItems.length === 0) {
      if (!order.identifier) {
        console.error("[shopify/webhook] weekly pick senza identifier", { order });
        // 'unresolved' e non 'pending': così resta visibile invece di sparire
        // (la weekly pick non la ri-tenta la reconcile, che gestisce solo i piani).
        await markEvent(order.orderId, "unresolved", "weekly pick senza identifier");
        return NextResponse.json({ received: true, unresolved: true });
      }
      await grantWeeklyPick(order.identifier, currentWeekStart(new Date()), null);
      await markEvent(order.orderId, unknownItems.length > 0 ? "weekly-partial" : "weekly");
      if(!isCryptoGatewayOrder(order.gatewayNames))schedulePurchaseEvent({identifier:order.identifier,rail:"shopify",paymentRef:order.orderId,grossUsd:null,plan:"weekly_pick"});
      return NextResponse.json({ received: true, weeklyPick: true });
    }

    const resolved = resolveOrderFromVariant(order.variantId);
    if (!order.identifier || !resolved) {
      if (ambiguousCustomer) {
        await opsAlert("shopify-ambiguous-customer", [
          `order ${order.orderId}: Shopify customer ${order.customerId} pays for more than one account, grant by hand`,
        ]);
      }
      // Non mappabile: NON scartare in silenzio → resta 'unresolved' e la
      // reconcile lo ri-tenta (es. l'utente si registra DOPO aver pagato).
      console.error("[shopify/webhook] unresolved order", { order });
      await markEvent(
        order.orderId,
        "unresolved",
        withNonUsdMark(withNotSinglePlanMark("identifier o variant non risolvibili", notSinglePlan), shopifyOrderIsNonUsd(payload))
      );
      return NextResponse.json({ received: true, unresolved: true });
    }
    // #SHOPIFY-CRYPTO-2 — chi concede il piano. Un ordine crypto è PAGATO da
    // PayGate: il grant lo fa il callback PayGate (verifica on-chain + claim
    // atomico). Questo webhook scatta perché SIAMO NOI a marcare l'ordine
    // pagato via Admin API, quindi concedere qui significherebbe stackare altri
    // 30 giorni sopra quelli già dati. Solo bookkeeping.
    if (isCryptoGatewayOrder(order.gatewayNames)) {
      console.log(`[shopify/webhook] crypto order=${order.orderId}: grant owned by paygate callback`);
      await markEvent(order.orderId, "crypto-paygate");
      return NextResponse.json({ received: true, cryptoPaygate: true });
    }
    // Before the grant on purpose: if this throws, the rollback below lets
    // Shopify retry the whole order without granting twice.
    if (resolved.recurring && order.identifierFromCheckout && order.customerId) {
      await linkCustomer(order.customerId, order.identifier);
    }
    // Il periodo viene dal variant id, non hardcoded: un ordine annuale deve
    // valere 365 giorni, non 30. `recurring:false` = SKU one-off (30 giorni
    // comprati una volta): pagata con carta va concessa qui, ma con plan_source
    // distinto perché non c'è nessun contratto da rinnovare.
    const granted = await activateShopifyPlan(
      order.identifier,
      resolved.plan,
      resolved.period,
      !resolved.recurring
    );
    if (!granted) {
      console.error("[shopify/webhook] grant null (utente inesistente o grandfather)", {
        identifier: order.identifier,
      });
      await markEvent(
        order.orderId,
        "unresolved",
        withNonUsdMark(withNotSinglePlanMark("grant null: profilo inesistente o grandfather", notSinglePlan), shopifyOrderIsNonUsd(payload))
      );
    } else {
      // #SHOPIFY-MULTILINE-0804 — carrello misto piano + Weekly Pick: vanno
      // concesse ENTRAMBE, sono due prodotti pagati. Il piano non include la
      // settimana per i tier che non la hanno, e grantWeeklyPick è idempotente
      // sulla UNIQUE identifier+week, quindi concederla a un Pro che la ha già
      // inclusa non produce un doppio entitlement.
      let weeklyToo = false;
      if (weeklyItems.length > 0) {
        await grantWeeklyPick(order.identifier, currentWeekStart(new Date()), null);
        weeklyToo = true;
      }
      await markEvent(
        order.orderId,
        weeklyToo ? "granted+weekly" : unknownItems.length > 0 ? "granted-partial" : "granted"
      );
      // #AFFILIATE-V2-0930 — ledger affiliati, dopo il grant (non lancia mai;
      // off = no-op). Commissione solo sull'abbonamento: se l'ordine contiene
      // altre righe il totale non è il prezzo del piano, quindi lordo ignoto →
      // nessuna commissione, solo un log.
      const amounts = notSinglePlan
        ? { grossUsd: null, taxUsd: null }
        : shopifyOrderAmounts(payload, order.totalPrice);
      schedulePurchaseEvent({
        plan:resolved.plan,
identifier: order.identifier,
        rail: "shopify",
        paymentRef: order.orderId,
        grossUsd: amounts.grossUsd,
        paidAt: new Date(),
        meta: { taxUsd: amounts.taxUsd },
      });
      scheduleAffiliateCommission({
        identifier: order.identifier,
        rail: "shopify",
        paymentRef: order.orderId,
        grossUsd: amounts.grossUsd,
        // #SHOPIFY-RECONCILE-USD-1022 (D5): data dell'incasso dal payload, non della consegna.
        paidAt: shopifyPaidAt(payload),
        meta: { taxUsd: amounts.taxUsd },
      });
      if (weeklyToo) return NextResponse.json({ received: true, weeklyPick: true });
    }
  } catch (e) {
    console.error("[shopify/webhook] handler error:", String(e));
    // Rollback idempotenza così Shopify ritenta (pattern Stripe).
    try {
      await dbExecute(`DELETE FROM shopify_events WHERE event_id = $1`, [order.orderId]);
    } catch (delErr) {
      console.error("[shopify/webhook] idempotency rollback failed:", String(delErr));
    }
    return NextResponse.json({ error: "handler error" }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}
