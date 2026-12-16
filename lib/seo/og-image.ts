// lib/seo/og-image.ts — #SEO-AEO-1216
// app/opengraph-image.tsx applies to every route whose metadata does NOT declare its own `openGraph` object. Routes that
// do (tools, tool hubs, blog posts) replace the whole object, image included: they add this one explicitly.
export const DEFAULT_OG_IMAGE = {
  url: "/opengraph-image",
  width: 1200,
  height: 630,
  alt: "BetRedge: sports probability for football and tennis",
};
