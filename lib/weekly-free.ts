// lib/weekly-free.ts — #WEEKLY-FREE-1208. Il Weekly Model Case è GRATIS per
// ogni utente con un account fino alla fine del 2026 (Andrea, 08/12/2026): il
// pagamento carta della Weekly è rotto (su Shopify il prodotto ha solo la
// variante «Launch -50%», SHOPIFY_VARIANT_WEEKLY punta a un id che non esiste,
// PayGate risponde 403), quindi invece di vendere qualcosa che non si sa
// incassare lo si apre. Scaduta la finestra si torna alla vendita a $12,99.
//
// Perché una costante e non LAUNCH_PROMO_DEADLINE: la data coincide con la promo
// Pro, ma la promo si spegne anche con LAUNCH_PROMO_ENABLED=false (è il suo
// rollback documentato). Agganciata lì, spegnere la promo Pro rimetterebbe in
// vendita la Weekly su un checkout rotto, senza che nessuno lo decida. Qui la
// scadenza è scritta e testata, e vale identica per server e browser (questo
// modulo non importa niente, quindi entra nel bundle client).
//
// Upgrade se la finestra diventasse ricorrente: una env server + NEXT_PUBLIC,
// con la stessa guardia «niente data = niente gratis» di launchPromoLive().
export const WEEKLY_FREE_UNTIL = "2026-12-31T23:59:00Z";

/** Finestra gratuita aperta? L'istante esatto della scadenza è già fuori. */
export function weeklyFreeActive(now: Date | number = Date.now()): boolean {
  const t = typeof now === "number" ? now : now.getTime();
  return t < Date.parse(WEEKLY_FREE_UNTIL);
}
