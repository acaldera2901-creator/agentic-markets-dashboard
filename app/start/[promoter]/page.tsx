// #PROMOTER-LANDING-1230 — the landing for paid promoter traffic: one screen, one button, same page for everyone.
// Outside the public site: noindex, not in the sitemap, not linked, no site navigation (lib/classic/site-navigation).
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { LEGAL_ENTITY } from "@/lib/legal-entity";
import { amountFor, discountedAmountFor } from "@/lib/paygate";
import { canonicalLanding, normalizePromoter, proCheckoutHref } from "@/lib/promoter-landing";
import styles from "./start.module.css";

export const metadata: Metadata = {
  title: "BetRedge Pro: football and tennis match insights",
  description: "Probabilities, form and stats for football and tennis, in one place.",
  robots: { index: false, follow: false },
};

type Props = {
  params: Promise<{ promoter: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const usd = (n: number) => `$${n.toFixed(2)}`;

export default async function StartPage({ params, searchParams }: Props) {
  const { promoter: raw } = await params;
  const query = await searchParams;
  const promoter = normalizePromoter(raw);
  if (!promoter) notFound();
  const canonical = canonicalLanding(raw, promoter, query);
  if (canonical) redirect(canonical);

  // Same function the checkout charges with, evaluated on every request: when the promo ends the price
  // goes back to full by itself. The public flag must agree, because that is what the checkout modal shows
  // (lib/launch-promo-client has hooks, so a server component cannot import it).
  const full = amountFor("premium", "monthly");
  const first = discountedAmountFor("premium", "monthly", { firstPaidOrder: true });
  const deadline = first.discounted && process.env.NEXT_PUBLIC_LAUNCH_PROMO_ENABLED === "true" && process.env.LAUNCH_PROMO_DEADLINE
    ? new Date(process.env.LAUNCH_PROMO_DEADLINE)
    : null;

  return (
    <div className={styles.page}>
      <div className={styles.photo}>
        <Image src="/images/start/hero.webp" alt="" fill sizes="(max-width: 820px) 160vw, 100vw" preload />
      </div>
      <header className={styles.head}>
        <Image src="/logos/betredge-logo-white.png" alt="BetRedge" width={1390} height={459} sizes="160px" loading="eager" />
      </header>
      <main className={styles.main}>
        <h1>
          Smarter match insights for <em>football and tennis</em>
        </h1>
        <p className={styles.lede}>Probabilities, form and stats in one place.</p>
        <ul className={styles.points}>
          <li>Match analysis and probabilities</li>
          <li>Form, ratings and match stats</li>
          <li>All daily readings unlocked</li>
        </ul>
        <a className={styles.cta} href={proCheckoutHref(promoter, query)}>
          Get Pro now <span aria-hidden="true">→</span>
        </a>
        <p className={styles.price}>
          {deadline ? (
            <>
              <strong>{usd(first.amount)}</strong> for your first month, then {usd(full)}/month. Renews by card. Offer ends{" "}
              {deadline.toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" })}.
            </>
          ) : (
            <>
              <strong>{usd(full)}</strong> a month. Renews by card.
            </>
          )}
        </p>
      </main>
      <footer className={styles.foot}>
        <p>18+. Model probabilities, not advice. We don’t place bets. Coverage varies by match.</p>
        <nav aria-label="Legal">
          <Link href="/terms" prefetch={false}>Terms</Link>
          <Link href="/privacy" prefetch={false}>Privacy</Link>
          <a href={`mailto:${LEGAL_ENTITY.contactEmail}`}>Contact</a>
        </nav>
      </footer>
    </div>
  );
}
