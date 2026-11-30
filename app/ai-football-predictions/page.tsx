// #SEO-PACK-0810 (brief 06, build 3): pillar UK "ai football predictions".
// Sibling di /it/pronostici-calcio-intelligenza-artificiale (arriverà col
// locale routing): stessa struttura, scritto indipendente, hreflang reciproco
// quando il file 01 atterra. Stesse regole dure del pillar tennis: answer-first,
// zero link bookmaker, zero numeri di performance, niente em-dash.
import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd, breadcrumbJsonLd, faqJsonLd } from "@/components/seo/json-ld";
// #SEO-ORPHANS-0908: questa pagina non aveva footer — usciva solo verso
// /predictions ed era un vicolo cieco per lettore e crawler.
import { SiteFooter } from "@/components/SiteFooter";
import ClassicChrome from "@/components/classic/ClassicChrome";

export const metadata: Metadata = {
  title: "AI Football Predictions: Match Probabilities | BetRedge",
  description: "Learn how a football prediction model estimates home-win, draw and away-win probabilities from goals data, expected goals and market odds.",
  alternates: { canonical: "/ai-football-predictions" },
};

const FAQ: Array<[string, string]> = [
  [
    "How does an AI football prediction model work?",
    "Our club-football pipeline starts with a goals-based statistical model and uses expected-goals data where available. It applies a probability adjustment and, when usable odds exist, blends the model with the margin-adjusted market. Coverage and methods can differ for other competitions.",
  ],
  [
    "Are AI football predictions accurate?",
    "They are estimates, not demonstrated accuracy guarantees: a 60 percent probability should win about six times in ten over a large sample, and lose the other four. No model makes a single match predictable, and anyone claiming guaranteed wins is not describing a model.",
  ],
  [
    "What is the hardest outcome to predict in football?",
    "The draw. It is structurally the least likely of the three outcomes in most matches, its causes are diffuse, and it is where models and bookmakers disagree with reality most often. A model that is honest about the draw is honest about its limits.",
  ],
  [
    "Where can I see today's football predictions?",
    "The board lists available fixtures and labels estimates and market-only readings. Pre-match refreshes depend on data availability; predictions are frozen once play begins.",
  ],
];

export default function AiFootballPredictionsPage() {
  return (
    <div className="min-h-screen font-mono" style={{ background: "var(--am-bg)", color: "var(--am-muted)" }}>
      <ClassicChrome />
      <JsonLd data={breadcrumbJsonLd([["AI Football Predictions", "/ai-football-predictions"]])} />
      <JsonLd data={faqJsonLd(FAQ)} />
      <main className="mx-auto max-w-3xl px-6 py-12" style={{ lineHeight: 1.7 }}>
        <p className="text-xs uppercase tracking-widest" style={{ color: "var(--am-coral, #f97316)" }}>Football</p>
        <h1 className="text-3xl font-bold mt-2 mb-6" style={{ color: "var(--am-text)" }}>
          AI football predictions: how match probabilities work
        </h1>

        <p className="mb-4">
          The board distinguishes our estimates from market-only readings. For club football, the standard priced estimate combines 30% of a temperature-adjusted goals model with 70% of the margin-adjusted market. Without usable odds, the pipeline may provide a model-only estimate or omit the fixture, depending on its competition. Other football pipelines can use different methods.
        </p>
        <p className="mb-4">
          For current matches, see{" "}
          <Link href="/football-predictions-today" style={{ color: "var(--am-text)", textDecoration: "underline" }}>
            today’s football predictions and fixtures
          </Link>
          . This page explains what happens before a number appears there, in enough detail that
          you can judge the method instead of taking our word for it.
        </p>

        <h2 className="text-xl font-bold mt-10 mb-4" style={{ color: "var(--am-text)" }}>
          How to read home, draw and away probabilities
        </h2>
        <p className="mb-4">
          A football match prediction can show three probabilities for the result after regular time: home win,
          draw and away win. For example, 50% home, 28% draw and 22% away means the home team is the
          most likely single outcome, while a draw or away win together are equally likely. These example
          percentages illustrate how to read a 1X2 prediction.
        </p>

        <h2 className="text-xl font-bold mt-10 mb-4" style={{ color: "var(--am-text)" }}>
          The factors, in the order they matter
        </h2>
        <p className="mb-4">
          <strong style={{ color: "var(--am-text)" }}>Team strength, estimated from goals.</strong>{" "}
          The backbone is a goals-based model: how many goals a team scores and concedes against
          opposition of known strength, updated match by match. Attack and defence are estimated
          separately, because a leaky defence and a blunt attack fail in different ways.
        </p>
        <p className="mb-4">
          <strong style={{ color: "var(--am-text)" }}>Expected goals, not just results.</strong>{" "}
          Results are noisy: a team can win while creating almost nothing.{" "}
          {/* #SEO-ORPHANS-0908: la guida spiega esattamente questo passaggio. */}
          <Link href="/blog/how-xg-affects-football-odds" style={{ color: "var(--am-text)", textDecoration: "underline" }}>
            Expected goals (xG)
          </Link>{" "}
          measures the quality of chances created and conceded, which stabilises the strength
          estimate and catches teams whose results are about to catch up with their performances,
          in either direction.
        </p>
        <p className="mb-4">
          <strong style={{ color: "var(--am-text)" }}>Schedule and context.</strong> Rotation, congestion and competition context can matter to a match. They are not independent numerical inputs to the club-football probability calculation described here. Available context may appear in the analysis without changing that probability.
        </p>
        <p className="mb-4">
          <strong style={{ color: "var(--am-text)" }}>The market itself.</strong> Bookmaker odds
          embed information the raw data cannot see: late team news, money from informed bettors,
          weather. The model reads the market as one input among several. When our number and the
          market disagree sharply, that disagreement is flagged rather than hidden, because one
          of the two is wrong and it is not always the market.
        </p>
        <p className="mb-4">
          Match details show the available statistical context. They do not provide a measured attribution of how much every displayed factor changed the probability; some fields are background information.
        </p>

        <h2 className="text-xl font-bold mt-10 mb-4" style={{ color: "var(--am-text)" }}>
          Why the model refuses to pick some matches
        </h2>
        <p className="mb-4">
          Not every fixture has a clear favourite, and a model that always produces a pick is
          overfitting to your desire for one. When the probabilities come out flat, the BetRedge
          board says there is no clear favourite and shows the probabilities anyway. A flat
          distribution is information: it tells you the match is genuinely open, which is exactly
          when short odds on either side are poor value.
        </p>

        <h2 className="text-xl font-bold mt-10 mb-4" style={{ color: "var(--am-text)" }}>
          What the model gets wrong
        </h2>
        <p className="mb-4">
          <strong style={{ color: "var(--am-text)" }}>The draw.</strong> It is the hardest of the
          three outcomes for any model, ours included. Draws happen for diffuse reasons that
          resist measurement, and some leagues produce structurally more of them than others.
        </p>
        <p className="mb-4">
          <strong style={{ color: "var(--am-text)" }}>Rotation and availability.</strong> The estimate may precede confirmed lineups. Late changes can leave it missing important information. We do not publish a statistical confidence interval around each probability.
        </p>
        <p className="mb-4">
          <strong style={{ color: "var(--am-text)" }}>Newly promoted and rebuilt squads.</strong> Limited historical data can make a team difficult to assess. The club model checks the number of observations per team and can withhold a pick when the sample is too small; this is a reliability rule, not a confidence interval.
        </p>
        <p className="mb-4">
          <strong style={{ color: "var(--am-text)" }}>Unmodelled context.</strong> A derby or a substantially changed squad may behave differently from its historical averages. The current club pipeline does not calculate a special uncertainty band for those situations.
        </p>

        <h2 className="text-xl font-bold mt-10 mb-4" style={{ color: "var(--am-text)" }}>
          Reading the number like an adult
        </h2>
        <p className="mb-4">
          Divide 1 by the decimal odds and you get the bookmaker&apos;s{" "}
          <Link href="/blog/implied-probability-from-betting-odds" style={{ color: "var(--am-text)", textDecoration: "underline" }}>
            implied probability
          </Link>
          , margin included, and the free{" "}
          <Link href="/tools/odds-converter" style={{ color: "var(--am-text)", textDecoration: "underline" }}>
            odds converter
          </Link>{" "}
          does the arithmetic for you. Compare it with the model&apos;s number. The gap, not the
          pick, is the product: a 55 percent model probability against a price implying 45 percent
          is a different proposition from the same pick priced at 60. That gap has a name,{" "}
          <Link href="/blog/positive-expected-value-betting-explained" style={{ color: "var(--am-text)", textDecoration: "underline" }}>
            expected value
          </Link>
          , and over a long sample the discipline of measuring it is what separates using
          probabilities from collecting tips.
        </p>
        <p className="mb-4">
          And keep the base fact in view: a 60 percent favourite loses four times in ten. That is
          not the model failing. That is what 60 percent means.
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
          <Link href="/predictions?sport=football" className="underline" style={{ color: "var(--am-text)" }}>
            See today&apos;s football board
          </Link>
        </p>
        {/* #SEO-ORPHANS-0908: il modello di tennis è un'altra cosa (niente
            pareggio, niente turnover) e la pagina gemella lo spiega. Link
            reciproco, non incrociato per il gusto di incrociare. */}
        <p className="mt-3 text-sm">
          The same engine on a sport that behaves differently:{" "}
          <Link href="/ai-tennis-predictions" className="underline" style={{ color: "var(--am-text)" }}>
            AI tennis predictions
          </Link>
          .
        </p>
      </main>
      <SiteFooter lang="en" />
    </div>
  );
}
