// #URL-PATHS-0810: path inglese della tab "plans" (ex /app?tab=plans e l'alias
// legacy ?tab=account). #SEO-PACK-0810: title senza em-dash, description, breadcrumb.
import type { Metadata } from "next";
import { JsonLd, breadcrumbJsonLd } from "@/components/seo/json-ld";
import Dashboard from "../app/page";

export const metadata: Metadata = {
  title: "Plans and Pricing | BetRedge",
  // #CLASSIC-PLANS-1014 — la pagina vende Free e Pro soltanto.
  // #NO-BASE-1207 — il piano Base non esiste più (Andrea, 07/12): una sola
  // description, anche a flag spento.
  description:
    "BetRedge Free or Pro: Free opens three readings per sport a day, Pro opens the whole board with the full analysis. Monthly or annual, cancel anytime.",
  alternates: { canonical: "/plans" },
};

export default function PlansPage() {
  return (
    <>
      <JsonLd data={breadcrumbJsonLd([["Plans and Pricing", "/plans"]])} />
      <Dashboard initialTab="plans" />
    </>
  );
}
