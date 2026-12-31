"use client";
// components/classic/ClassicPlans.tsx — #CLASSIC-PLANS-1014 · la pagina piani.
//
// Due piani, Free e Pro (Andrea, 14/10): un messaggio solo in testa, il Pro
// come unico punto focale con la sua CTA lime, il Free come alternativa quieta
// a fianco (sotto, sul telefono). Il confronto sta DENTRO le righe del Pro:
// ogni riga dice cosa apre Pro e, in piccolo, cosa fa Free sulla stessa cosa —
// niente tabella a parte, niente terza colonna. Il piano Base non si vende più
// da qui: chi lo ha già lo vede nominato (onBase) con l'upgrade a Pro.
//
// Solo display: i prezzi vengono da lib/commercial-plan (mensile) e dallo
// specchio dichiarato di PAYGATE_PRICES (annuale, lib/classic/plans-copy);
// i gestori di pagamento/attivazione sono quelli del desk (submitCryptoPayment,
// activateFreePlan), identici a PlansTab. Il periodo mensile/annuale si sceglie
// nel CheckoutModal, come prima: qui lo si dichiara, non lo si imposta.
//
// #PROMO50-PLANS-1207 — a promo viva (flag + deadline, lib/launch-promo-client)
// e per chi è al primo pagamento, la pagina intera parla dell'offerta: badge
// con la scadenza, titolo, prezzo pieno barrato accanto a quello del primo
// pagamento, annuale, CTA, regola e countdown. Il prezzo scontato è
// launchPromoPrice() sul listino, lo stesso calcolo del server. A promo spenta
// (env mancanti, deadline passata, già cliente) la pagina è quella di prima.
import { BillingNote } from "@/components/account/BillingNote";
import type { BillingKind } from "@/lib/billing-kind";
import { ClassicIcon } from "@/components/classic/ClassicIcon";
import { planAmountUsdt, type PublicPlanKey } from "@/lib/commercial-plan";
import { PRO_ANNUAL_USD, fillPlans, plansCopy } from "@/lib/classic/plans-copy";
import {
  LAUNCH_PROMO_DISCOUNT_DISPLAY,
  launchPromoCountdown,
  launchPromoDeadline,
  launchPromoOfferFor,
  launchPromoPrice,
  useLaunchPromoNow,
} from "@/lib/launch-promo-client";
import { WEEKLY_FREE_UNTIL, weeklyFreeActive } from "@/lib/weekly-free";
import "./classic-plans.css";

export type ClassicPlansProfile = { plan: string; planExpiresAt?: string | null; billing?: BillingKind } | null;

export type ClassicPlansProps = {
  profile: ClassicPlansProfile;
  lang: string;
  onPaymentSubmit: (plan: PublicPlanKey) => void;
  onActivateFree: () => void;
  onOpenDesk: () => void;
  /** la riga di chiusura del desk (t.plans_footnote): 18+, non consulenza, niente denaro */
  footnote: string;
};

const LOCALE: Record<string, string> = { en: "en-GB", it: "it-IT", es: "es-ES", fr: "fr-FR", ru: "ru-RU" };

function usd(n: number): string {
  return `$${n.toFixed(2)}`;
}

function Check() {
  return (
    <svg className="clp-check" viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" focusable="false">
      <path d="M4.5 10.5l3.4 3.4L15.5 6.3" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ClassicPlans({ profile, lang, onPaymentSubmit, onActivateFree, onOpenDesk, footnote }: ClassicPlansProps) {
  const c = plansCopy(lang);
  const plan = profile?.plan ?? null;
  const isPro = plan === "premium" || plan === "admin_full";
  const isBase = plan === "base";
  const isPending = plan === "pending_payment";
  const monthlyUsd = planAmountUsdt("premium");
  const monthly = usd(monthlyUsd);
  const monthlyLine = `${monthly} ${c.perMonth}`;
  // risparmio vero dell'annuale su 12 mensilità (29.99×12 − 329.99 = 29.89):
  // la vecchia frase «11 mesi pagati, uno gratis» era 10 centesimi falsa
  const annualSaving = usd(Math.round((monthlyUsd * 12 - PRO_ANNUAL_USD) * 100) / 100);

  const now = useLaunchPromoNow();
  const deadline = launchPromoOfferFor(plan, now) ? launchPromoDeadline(now) : null;
  const locale = LOCALE[lang] ?? "en-GB";
  const offer = deadline && {
    d: deadline.toLocaleDateString(locale, { day: "numeric", month: "long", timeZone: "UTC" }),
    h: deadline.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "UTC" }),
    t: launchPromoCountdown(deadline, now),
    mp: usd(launchPromoPrice(monthlyUsd)),
    yp: usd(launchPromoPrice(PRO_ANNUAL_USD)),
    off: `−${Math.round(LAUNCH_PROMO_DISCOUNT_DISPLAY * 100)}%`,
  };

  // #WEEKLY-FREE-1208 — finché la Weekly è gratis con un account, la riga Free
  // della Weekly lo dice al posto di «acquisto singolo». Limite accettato: si
  // aggiorna col `now` qui sopra, che ticca ogni 60 s solo a promo Pro accesa
  // (oggi lo è, stessa scadenza); a promo spenta cambia al prossimo render.
  const weeklyFreeLine = weeklyFreeActive(now)
    ? fillPlans(c.f4Free, { d: new Date(WEEKLY_FREE_UNTIL).toLocaleDateString(locale, { day: "numeric", month: "long", timeZone: "UTC" }) })
    : null;

  let until: string | null = null;
  if (isPro && profile?.planExpiresAt) {
    const d = new Date(profile.planExpiresAt);
    if (!Number.isNaN(d.getTime())) {
      until = d.toLocaleDateString(LOCALE[lang] ?? "en-GB", { day: "numeric", month: "long", year: "numeric" });
    }
  }

  const proCta = isPending ? c.ctaReview : isBase ? c.ctaUpgrade : plan ? c.ctaActivate : c.ctaStart;

  return (
    <div className="clp" id="client-plans">
      <header className="clp-head">
        {offer && (
          <p className="clp-offer">
            <span className="clp-offer__off">{offer.off}</span>
            <span>{fillPlans(c.offerBadge, offer)}</span>
          </p>
        )}
        <h2 className="clp-headline">{offer ? c.offerHeadline : c.headline}</h2>
        <p className="clp-lede">{c.lede}</p>
      </header>

      <div className="clp-grid">
        <section className="clp-pro" aria-labelledby="clp-pro-name">
          <div className="clp-pro__top">
            <ClassicIcon name="menu-plans" size={44} className="clp-pro__ico" />
            <div>
              <p className={offer ? "clp-tag clp-tag--offer" : "clp-tag"}>{offer ? c.offerTag : c.proTag}</p>
              <h3 id="clp-pro-name" className="clp-name">{c.proName}</h3>
            </div>
          </div>

          {offer ? (
            <>
              <p className="clp-price">
                <s className="clp-price__was">{monthly}</s>
                <span className="clp-price__n">{offer.mp}</span>
                <span className="clp-price__per">{fillPlans(c.offerFirst, { m: monthly })}</span>
              </p>
              <p className="clp-annual">{fillPlans(c.offerAnnual, { yp: offer.yp, y: usd(PRO_ANNUAL_USD) })}</p>
            </>
          ) : (
            <>
              <p className="clp-price">
                <span className="clp-price__n">{monthly}</span>
                <span className="clp-price__per">{c.perMonth}</span>
              </p>
              <p className="clp-annual">{fillPlans(c.annualLine, { y: usd(PRO_ANNUAL_USD), s: annualSaving })}</p>
            </>
          )}

          <ul className="clp-rows">
            {([["r1", "f1"], ["r2", "f2"], ["r3", "f3"], ["r4", "f4"]] as const).map(([r, f]) => (
              <li key={r}>
                <Check />
                <strong>{c[r]}</strong>
                <span>{f === "f4" && weeklyFreeLine ? weeklyFreeLine : c[f]}</span>
              </li>
            ))}
          </ul>

          {isPro ? (
            <p className="clp-state" role="status">
              <strong>{c.proActive}</strong>
              {until && profile?.billing !== "card_subscription" && <> {fillPlans(c.accessUntil, { d: until })}</>}
              {profile?.billing ? <BillingNote billing={profile.billing} lang={lang} /> : <>{" "}{c.manage}</>}
            </p>
          ) : (
            <div className="clp-buy">
              {isBase && <p className="clp-note">{c.onBase}</p>}
              <button type="button" className={offer ? "clp-cta clp-cta--offer" : "clp-cta"} disabled={isPending} onClick={() => onPaymentSubmit("premium")}>
                {proCta}
                <span className="clp-cta__price">
                  <span className="clp-cta__dot">· </span>{offer ? fillPlans(c.offerCtaPrice, offer) : monthlyLine}
                </span>
              </button>
              {!plan && <p className="clp-next">{c.nextStep}</p>}
              {offer && (
                <p className="clp-rule">
                  {fillPlans(c.offerRule, offer)} <strong>{fillPlans(c.offerEnds, offer)}</strong>
                </p>
              )}
              <p className="clp-billing">{c.billing}</p>
            </div>
          )}

          <p className="clp-shared">{c.shared}</p>
        </section>

        <section className="clp-free" aria-labelledby="clp-free-name">
          <div className="clp-free__top">
            <h3 id="clp-free-name" className="clp-name">{c.freeName}</h3>
            <p className="clp-free__price">
              <span>{c.freePrice}</span> {c.freeForever}
            </p>
          </div>
          <p className="clp-free__desc">{c.freeDesc}</p>
          {isPro || isBase ? (
            <p className="clp-free__included">{c.freeIncluded}</p>
          ) : (
            <button type="button" className="clp-cta clp-cta--ghost" disabled={plan === "free"} onClick={onActivateFree}>
              {plan === "free" ? c.freeActive : c.freeStart}
            </button>
          )}
        </section>
      </div>

      <p className="clp-foot">{footnote}</p>
      <button type="button" className="clp-board" onClick={onOpenDesk}>
        {c.seeBoard} <span aria-hidden="true">→</span>
      </button>
    </div>
  );
}
