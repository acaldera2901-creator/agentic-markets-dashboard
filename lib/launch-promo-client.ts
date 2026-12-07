import { useEffect, useState } from "react";

// #PROMO-DEADLINE-0904 — il gemello CLIENT di `launchPromoActive()`
// (lib/paygate). Stesse DUE condizioni: flag ATTIVO **e** deadline reale non
// ancora passata. Esiste separato perché la funzione server legge
// `LAUNCH_PROMO_*`, che al browser non arrivano; al browser arriva la coppia
// `NEXT_PUBLIC_LAUNCH_PROMO_*`.
//
// Perché è un modulo e non tre `if` copiati: al 04/09, con la promo in
// scadenza alle 23:59Z, DUE punti dell'interfaccia gatavano la claim "-50%"
// sul SOLO flag, senza la deadline:
//   - il footnote del pannello Invita (app/app/page.tsx)
//   - la riga "invitato da" del modal di iscrizione (HomeAuthModal)
// Il banner di lancio controllava entrambe le condizioni e alla scadenza
// sparisce; il checkout server torna a prezzo pieno da solo. Quei due punti no:
// avrebbero continuato a promettere il -50% in 5 lingue finché qualcuno non
// avesse cambiato a mano la env e rifatto il deploy. Cioè esattamente il
// deceptive pricing che il commento accanto a quel codice diceva di prevenire.
//
// Regola: ogni claim di sconto nell'interfaccia passa DA QUI. Un secondo punto
// che rilegge `NEXT_PUBLIC_LAUNCH_PROMO_ENABLED` da solo è di nuovo il bug.
//
// NB: `process.env.NEXT_PUBLIC_*` va scritto come accesso letterale — è la
// forma che il bundler sostituisce a build time. Niente lookup dinamici.
export function launchPromoLive(now: number = Date.now()): boolean {
  if (process.env.NEXT_PUBLIC_LAUNCH_PROMO_ENABLED !== "true") return false;
  const raw = process.env.NEXT_PUBLIC_LAUNCH_PROMO_DEADLINE;
  if (!raw) return false; // niente deadline reale = niente claim (A4 FTC)
  const t = new Date(raw).getTime();
  return Number.isFinite(t) && now < t;
}

// Scorciatoia accettata: `launchPromoLive()` si valuta al render, quindi una
// scheda RIMASTA APERTA a cavallo della scadenza continua a mostrare la claim
// finché non si ri-renderizza (il banner, che ha già un tick da 60s, invece
// sparisce). Il caso che conta — ogni caricamento di pagina dopo la scadenza —
// è coperto. Upgrade se servisse: un `useLaunchPromoLive()` con lo stesso
// intervallo da 60s del banner, e i due chiamanti diventano hook.

// ── #PROMO50-PLANS-1207 — il prezzo scontato e chi lo vede ──────────────────
// Il prezzo che /plans e il checkout MOSTRANO durante la promo. Specchio
// dichiarato di `LAUNCH_PROMO_DISCOUNT` + arrotondamento di
// `discountedAmountFor` (lib/paygate, modulo server: importa `crypto`, non
// entra nel bundle del browser). launch-promo-client.test.ts lo confronta con
// la funzione server e con i piani di lancio Shopify (Admin, 07/12/2026:
// mensile 692506820945 = $15,00, annuale 692506853713 = $165,00).
export const LAUNCH_PROMO_DISCOUNT_DISPLAY = 0.5;

export function launchPromoPrice(full: number): number {
  return Math.round(full * (1 - LAUNCH_PROMO_DISCOUNT_DISPLAY) * 100) / 100;
}

/** La deadline della campagna, se la promo è viva; altrimenti null. */
export function launchPromoDeadline(now: number = Date.now()): Date | null {
  if (!launchPromoLive(now)) return null;
  return new Date(process.env.NEXT_PUBLIC_LAUNCH_PROMO_DEADLINE as string);
}

// Lo sconto vale solo sul PRIMO pagamento (lib/creator-promo: nessun ordine
// pagato su nessun rail). Chi è su un piano pagato o ha un pagamento in
// verifica ha già pagato: a lui il prezzo barrato non si mostra. Limite
// accettato: un ex abbonato tornato su Free il browser non lo distingue; per
// lui il checkout addebita (e mostra) il prezzo pieno, e la pagina dice
// «sul primo pagamento». Upgrade se servisse: un flag dal profilo server.
const ALREADY_PAID = new Set(["base", "premium", "admin_full", "pending_payment"]);

export function launchPromoOfferFor(plan: string | null | undefined, now: number = Date.now()): boolean {
  return launchPromoLive(now) && !ALREADY_PAID.has(plan ?? "");
}

/** «24d 3h» / «5h 12m» / «9m»: lo stesso formato del banner di lancio. */
export function launchPromoCountdown(deadline: Date, now: number = Date.now()): string {
  const left = Math.max(0, deadline.getTime() - now);
  const dd = Math.floor(left / 86_400_000);
  const hh = Math.floor((left % 86_400_000) / 3_600_000);
  const mm = Math.floor((left % 3_600_000) / 60_000);
  return dd > 0 ? `${dd}d ${hh}h` : hh > 0 ? `${hh}h ${mm}m` : `${mm}m`;
}

// L'upgrade annunciato sopra: un orologio da 60 s, così una scheda rimasta
// aperta a cavallo della scadenza toglie da sola prezzo barrato e countdown.
export function useLaunchPromoNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_LAUNCH_PROMO_ENABLED !== "true") return;
    const iv = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(iv);
  }, []);
  return now;
}
