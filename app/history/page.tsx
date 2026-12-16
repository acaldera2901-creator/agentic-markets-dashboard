// #URL-PATHS-0810: path inglese della tab "history" del desk (ex /app?tab=history).
// #SEO-PACK-0810: title senza em-dash, description propria, breadcrumb.
// #SEO-AEO-1216: il record e' client-rendered; sotto va il riepilogo in HTML servito (stessi numeri di /api/v2/history, niente gated).
import type { Metadata } from "next";
import { JsonLd, breadcrumbJsonLd } from "@/components/seo/json-ld";
import { HistoryRecord } from "@/components/seo/HistoryRecord";
import { fetchRecordSummary } from "@/lib/seo/history-record";
import Dashboard from "../app/page";

export const metadata: Metadata = {
  title: "Track Record | BetRedge",
  description: "Browse available settled BetRedge predictions, their results and statistical context. Coverage and data sources are shown alongside the record.",
  alternates: { canonical: "/history" },
};

// ISR: the summary follows settlement, refreshed every 10 minutes rather than per request.
export const revalidate = 600;

export default async function HistoryPage() {
  const summary = await fetchRecordSummary();
  return (
    <>
      <JsonLd data={breadcrumbJsonLd([["Track Record", "/history"]])} />
      <Dashboard initialTab="history" />
      <HistoryRecord summary={summary} />
    </>
  );
}
