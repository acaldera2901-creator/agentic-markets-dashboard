// app/llms.txt/route.ts — #SEO-AEO-0825
// Sommario del sito in text/plain per i crawler dei modelli, nel formato di
// llmstxt.org: un H1, un blockquote di sintesi, sezioni di link.
// Le rotte NON sono riscritte a mano: vengono dallo stesso registro dei tool e
// dall'elenco delle guide (lib/learn-links) che alimentano sitemap, home e footer.
// Una lista parallela scritta a mano sarebbe la prima cosa a divergere.
import { TOOL_SLUGS, SITE_ORIGIN, INDEXABLE_LOCALES, hubPath, toolPath } from "@/lib/tools/registry";
import { getToolsCopy } from "@/lib/tools/copy";
import { LEARN_GUIDES, guideHref } from "@/lib/learn-links";

// #SEO-AEO-1216: le guide vengono da lib/learn-links (statico, come home e footer),
// non piu' dal DB: niente fail-soft che le fa sparire, e il file e' statico.
// Lessico allineato al sito: «predictions», record solo sulle eligible pre-match
// predictions; nessuna lingua noindex linkata (solo INDEXABLE_LOCALES).

const abs = (path: string) => `${SITE_ORIGIN}${path}`;
const link = (label: string, path: string, note: string) => `- [${label}](${abs(path)}): ${note}`;

const OTHER_LANGUAGE_LABEL: Partial<Record<string, string>> = {
  it: "Strumenti gratuiti (Italiano)",
};

export async function GET(): Promise<Response> {
  const en = getToolsCopy("en");
  const otherLocales = INDEXABLE_LOCALES.filter((l) => l !== "en");

  const lines: string[] = [
    "# BetRedge",
    "",
    "> Football and tennis predictions from a probability model. BetRedge shows the model's",
    "> probability next to the market's for the matches it covers, with the reasoning behind each",
    "> gap, plus free calculators for odds, expected value, staking and bankroll. It is an",
    "> analytics product, not a bookmaker.",
    "",
    "BetRedge states probabilities, never a guaranteed outcome. The public track record covers",
    "eligible pre-match predictions: each one is graded after the match against a confirmed",
    "result, losses included.",
    "",
    "## Predictions",
    "",
    link("Predictions", "/predictions", "today's football and tennis matches, with the model's probability next to the market's"),
    link("Football predictions today", "/football-predictions-today", "today's football fixtures by competition, with UTC kick-off times and available model probabilities"),
    link("Tennis predictions today", "/tennis-predictions-today", "today's tennis matches, with UTC start times and available win probabilities"),
    link("Track record", "/history", "settled results of eligible pre-match predictions, losses included, with coverage stated"),
    link("Weekly Model Case", "/weekly-model-case", "a weekly combination of eligible model selections, with estimated probabilities and recorded results"),
    link("How it works", "/how-it-works", "what a BetRedge reading contains, how the model's probability is compared with the market's, and what BetRedge does not do"),
    link("AI football predictions", "/ai-football-predictions", "how the football model works and what it covers"),
    link("AI tennis predictions", "/ai-tennis-predictions", "how the tennis model works and what it covers"),
    "",
    "## Guides",
    "",
    ...LEARN_GUIDES.map((g) => link(g.title, guideHref(g.slug), `guide to ${g.term.charAt(0).toLowerCase()}${g.term.slice(1)}`)),
    link("All guides", "/blog", "the BetRedge blog"),
    "",
    "## Free tools",
    "",
    link("Tools hub", "/tools", en.hub.lede),
    ...TOOL_SLUGS.map((slug) => link(en.tools[slug].h1, toolPath(slug, "en"), en.tools[slug].lede)),
    "",
    "## About",
    "",
    link("Plans and pricing", "/plans", "what each plan includes"),
    link("Community", "/community", "creator-submitted slips and probabilities, with their source explained"),
    link("Partners", "/partners", "the platforms BetRedge works with; the list itself is geo-restricted"),
    link("Terms of Service", "/terms", "terms, and the legal entity behind the site"),
    link("Privacy Policy", "/privacy", "what data the site collects and why"),
    ...(otherLocales.length
      ? [
          "",
          "## Other languages",
          "",
          "English lives at the unprefixed path and is the canonical version. The free tools are also",
          "published, and indexable, in the languages below.",
          "",
          ...otherLocales.map((l) =>
            link(OTHER_LANGUAGE_LABEL[l] ?? getToolsCopy(l).hub.metaTitle, hubPath(l), getToolsCopy(l).hub.lede)),
        ]
      : []),
  ];

  return new Response(`${lines.join("\n")}\n`, {
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
