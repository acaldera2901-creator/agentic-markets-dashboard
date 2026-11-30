// #SEO-PACK-0810 (brief 06, build 2): pillar UK "ai tennis predictions".
// Regole dure dal pack: answer-first, zero link bookmaker, zero numeri di
// performance (regime ASA tipster: nessun hit rate/ROI finché non c'è firma
// legale), niente em-dash, ogni claim scopato alla sua evidenza, sezione
// "cosa sbaglia il modello" obbligatoria. Monetizzazione = solo prodotto.
import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd, breadcrumbJsonLd, faqJsonLd } from "@/components/seo/json-ld";
// #SEO-ORPHANS-0908: come il gemello calcio, la pagina non aveva footer.
import { SiteFooter } from "@/components/SiteFooter";
import ClassicChrome from "@/components/classic/ClassicChrome";

export const metadata: Metadata = {
  title: "AI Tennis Predictions: Elo and Match Odds | BetRedge",
  description: "Learn how to read tennis match win probabilities and when surface-specific Elo ratings can supplement the market odds.",
  alternates: { canonical: "/ai-tennis-predictions" },
};

const FAQ: Array<[string, string]> = [
  [
    "What does an AI tennis prediction actually give you?",
    "A labelled market probability or an Elo-based estimate, depending on the available data. We do not publish a statistical confidence interval or per-factor numerical attribution for each match.",
  ],
  [
    "Are AI tennis predictions guaranteed to win?",
    "No. BetRedge publishes probabilities, not guarantees. A 70 percent probability is expected to lose roughly three times in ten. The value is in knowing whether a price is fair, not in a promised outcome.",
  ],
  [
    "Why is tennis easier to model than football?",
    "Tennis has no draws, no team-selection noise, and long individual histories. Two players, one winner, and rich point-by-point data make the probability estimate cleaner than in an eleven-a-side sport.",
  ],
  [
    "Where can I see today's tennis predictions?",
    "The board shows available matches with source labels. Some readings are market-only; eligible matches can show an Elo-based estimate. Coverage depends on the available feeds.",
  ],
];

export default function AiTennisPredictionsPage() {
  return (
    <div className="min-h-screen font-mono" style={{ background: "var(--am-bg)", color: "var(--am-muted)" }}>
      <ClassicChrome />
      <JsonLd data={breadcrumbJsonLd([["AI Tennis Predictions", "/ai-tennis-predictions"]])} />
      <JsonLd data={faqJsonLd(FAQ)} />
      <main className="mx-auto max-w-3xl px-6 py-12" style={{ lineHeight: 1.7 }}>
        <p className="text-xs uppercase tracking-widest" style={{ color: "var(--am-coral, #f97316)" }}>Tennis</p>
        <h1 className="text-3xl font-bold mt-2 mb-6" style={{ color: "var(--am-text)" }}>
          AI tennis predictions: how to read match win probabilities
        </h1>

        <p className="mb-4">
          Tennis cards distinguish market-only readings from Elo-based estimates. When recent main-tour Elo data and usable market prices are available, the displayed estimate combines 10% Elo and 90% market. It is labelled “Elo-based, not sealed”. Other matches may show only a market probability, or no number when the required data is absent. No statistical confidence interval is published.
        </p>
        <p className="mb-4">
          For upcoming matches, see{" "}
          <Link href="/tennis-predictions-today" style={{ color: "var(--am-text)", textDecoration: "underline" }}>
            today’s tennis predictions and fixtures
          </Link>
          . The rest of this page explains how those numbers are produced, why tennis suits this
          kind of modelling unusually well, and where the model struggles. We think you should
          read the failure modes before you read anything else.
        </p>

        <h2 className="text-xl font-bold mt-10 mb-4" style={{ color: "var(--am-text)" }}>
          What an Elo tennis prediction adds to the odds
        </h2>
        <p className="mb-4">
          Elo is a rating of relative player strength that updates with match results. A surface-specific
          rating uses results on that surface. For example, if the market implies a 60% chance after
          removing its margin and Elo estimates 70%, the 90% market and 10% Elo blend gives 61%.
          This is an illustrative calculation. A card labelled market-only shows the market reading.
        </p>

        <h2 className="text-xl font-bold mt-10 mb-4" style={{ color: "var(--am-text)" }}>
          Why tennis is more modellable than football
        </h2>
        <p className="mb-4">
          Tennis gives a statistical model four structural advantages that football does not.
        </p>
        <p className="mb-4">
          <strong style={{ color: "var(--am-text)" }}>No draws.</strong> Every match has exactly
          two outcomes. A football model spreads its probability across three results, and the
          draw is notoriously the hardest of the three to price. In tennis the question is
          binary. This alone does not establish that a prediction is accurate or calibrated.
        </p>
        <p className="mb-4">
          <strong style={{ color: "var(--am-text)" }}>No team-selection noise.</strong> A football
          prediction can be invalidated an hour before kickoff by a rotated squad. In tennis the
          player who is ranked is the player who walks on court. Injuries and withdrawals exist,
          but there is no manager deciding to rest half the lineup.
        </p>
        <p className="mb-4">
          <strong style={{ color: "var(--am-text)" }}>Long individual histories.</strong> A tour
          professional plays dozens of matches a year, every one of them recorded point by point.
          Head-to-head records, serve percentages, return games won, tiebreak records: the input
          data is deep, individual, and directly attributable to the person playing, not to a
          squad that changes every season.
        </p>
        <p className="mb-4">
          <strong style={{ color: "var(--am-text)" }}>Serve and return splits.</strong> Tennis
          scoring is built from service games, so a model can estimate hold and break
          probabilities separately and compose them into set and match probabilities. That
          bottom-up structure is checkable at every level, which is not true of a football
          scoreline.
        </p>

        <h2 className="text-xl font-bold mt-10 mb-4" style={{ color: "var(--am-text)" }}>
          Surfaces change the answer
        </h2>
        <p className="mb-4">
          Surface-specific Elo data can inform eligible tennis estimates. The displayed blend uses Elo and market probabilities; it does not combine every statistic shown in the detail panel as a separate input. Eligibility depends on the tour, data freshness and available market prices.
        </p>
        <p className="mb-4">
          The card identifies whether its number is market-only or Elo-based. Serve, return, surface and head-to-head fields may provide useful context when available, but they are not a quantified explanation of what moved the displayed estimate.
        </p>

        <h2 className="text-xl font-bold mt-10 mb-4" style={{ color: "var(--am-text)" }}>
          What the model gets wrong
        </h2>
        <p className="mb-4">
          We publish this section on purpose. A probability product that cannot name its own
          failure modes is asking you to trust it blindly, and blind trust is the opposite of
          what an estimate can tell you.
        </p>
        <p className="mb-4">
          <strong style={{ color: "var(--am-text)" }}>Retirements and mid-match injuries.</strong>{" "}
          The model prices the match as played to completion. A retirement resolves it in a way
          no pre-match probability can anticipate.
        </p>
        <p className="mb-4">
          <strong style={{ color: "var(--am-text)" }}>Undisclosed fitness.</strong> A player
          carrying a problem into the match looks, in the data, exactly like a healthy player
          until the points start. Late market moves sometimes know more than the model does, and
          the model watches the market partly for that reason.
        </p>
        <p className="mb-4">
          <strong style={{ color: "var(--am-text)" }}>Limited or old data.</strong> A returning player may have little recent information. The displayed Elo-based estimate requires a recent snapshot and suitable market data; otherwise the card can fall back to a market-only reading. This check does not produce a wider confidence band.
        </p>

        <h2 className="text-xl font-bold mt-10 mb-4" style={{ color: "var(--am-text)" }}>
          How to use a probability without fooling yourself
        </h2>
        <p className="mb-4">
          Convert the odds you are looking at into an{" "}
          <Link href="/blog/implied-probability-from-betting-odds" style={{ color: "var(--am-text)", textDecoration: "underline" }}>
            implied probability
          </Link>{" "}
          (divide 1 by the decimal odds, or let the{" "}
          <Link href="/tools/odds-converter" style={{ color: "var(--am-text)", textDecoration: "underline" }}>
            odds converter
          </Link>{" "}
          do it), then compare it with the model&apos;s number. If a bookmaker&apos;s price
          implies 55 percent and the model says 62 percent, the model believes the price is
          generous. If the model says 48 percent, the price is short. That comparison, repeated
          with discipline, is the entire rational use of this product, and it has a name:{" "}
          <Link href="/blog/positive-expected-value-betting-explained" style={{ color: "var(--am-text)", textDecoration: "underline" }}>
            positive expected value
          </Link>
          .
        </p>
        <p className="mb-4">
          Remember what a probability means in practice: a 70 percent favourite is expected to
          lose about three times in ten. A short losing run proves nothing about the model, and a
          short winning run proves nothing either. Judge it over a sample, not over a weekend.
        </p>

        <h2 className="text-xl font-bold mt-10 mb-4" style={{ color: "var(--am-text)" }}>
          Frequently asked questions
        </h2>
        {FAQ.map(([q, a]) => (
          <div key={q} className="mb-5">
            <h3 className="font-bold mb-1" style={{ color: "var(--am-text)" }}>{q}</h3>
            <p>{a}</p>
          </div>
        ))}

        <p className="mt-10 mb-2 text-sm">
          18+. Gamble responsibly. Probabilities are estimates, not guarantees, and no outcome is
          ever certain. If gambling stops being fun, help is available at{" "}
          <a href="https://www.begambleaware.org" rel="nofollow noopener" style={{ textDecoration: "underline" }}>BeGambleAware</a>.
        </p>
        <p className="mt-6">
          <Link href="/predictions?sport=tennis" className="underline" style={{ color: "var(--am-text)" }}>
            See today&apos;s tennis board
          </Link>
        </p>
        {/* #SEO-ORPHANS-0908: link reciproco al pillar calcio, che questa pagina
            già cita due volte come termine di paragone (pareggi, turnover). */}
        <p className="mt-3 text-sm">
          The three-outcome problem this page keeps referring to:{" "}
          <Link href="/ai-football-predictions" className="underline" style={{ color: "var(--am-text)" }}>
            AI football predictions
          </Link>
          .
        </p>
      </main>
      <SiteFooter lang="en" />
    </div>
  );
}
