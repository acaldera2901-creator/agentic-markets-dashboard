// lib/promoter-landing.ts — #PROMOTER-LANDING-1230: /start/<promoter>, one page, one link per promoter.
// The promoter is the utm_source of the whole journey, so the tracking that already exists (page_view meta,
// profiles.acquisition, docs/analytics/*.sql) splits by promoter with no new table. A new promoter is a new link, not a deploy.
import { sourceFromSearch } from "@/lib/attribution";

type Query = Record<string, string | string[] | undefined>;

/** Lowercase slug, 2-40 chars: the same ceiling sourceFromSearch applies to utm values. Null = not a promoter link. */
export function normalizePromoter(raw: string): string | null {
  const slug = raw.trim().toLowerCase();
  return /^[a-z0-9][a-z0-9-]{1,39}$/.test(slug) ? slug : null;
}

function toParams(query: Query): URLSearchParams {
  const out = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    const first = Array.isArray(v) ? v[0] : v;
    if (first !== undefined) out.set(k, first);
  }
  return out;
}

/** Where the link must be rewritten to before rendering, or null when the URL already names the promoter.
 *  Everything else the network appends (campaign, widget, click id) stays on the URL. */
export function canonicalLanding(raw: string, promoter: string, query: Query): string | null {
  const params = toParams(query);
  if (raw === promoter && params.get("utm_source") === promoter && params.get("utm_medium")) return null;
  params.set("utm_source", promoter);
  if (!params.get("utm_medium")) params.set("utm_medium", "promoter");
  return `/start/${promoter}?${params}`;
}

/** The only button: register, then checkout on Pro. Source params travel on the URL because without cookie
 *  consent nothing is stored and the sign-up reads them from the page it happens on (lib/attribution). */
export function proCheckoutHref(promoter: string, query: Query): string {
  const params = new URLSearchParams(sourceFromSearch(toParams(query).toString()));
  params.set("utm_source", promoter);
  params.set("auth", "register");
  params.set("goto", "plans:premium");
  return `/plans?${params}`;
}
