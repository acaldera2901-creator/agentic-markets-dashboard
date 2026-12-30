// app/opengraph-image.tsx — #SEO-AEO-1216
// Default share image (1200x630) for every route that does not set its own. Built from the official raster of the
// lockup (public/logos/betredge-logo-white.png, the brand kit's officialRaster) on the brand navy: the lockup is
// used as is, never redrawn, with the clear space of its own height around it. The line below is separate from it.
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { DEFAULT_OG_IMAGE } from "@/lib/seo/og-image";

export const alt = DEFAULT_OG_IMAGE.alt;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// Lockup ratio from the file: 1390x459.
const LOGO_W = 620;
const LOGO_H = Math.round((LOGO_W * 459) / 1390);

export default async function Image() {
  const logo = await readFile(join(process.cwd(), "public/logos/betredge-logo-white.png"));
  const src = `data:image/png;base64,${logo.toString("base64")}`;
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%", height: "100%", display: "flex", flexDirection: "column",
          alignItems: "center", justifyContent: "center", background: "#071329",
        }}
      >
        <img src={src} width={LOGO_W} height={LOGO_H} alt="" />
        <div style={{ marginTop: 72, fontSize: 40, color: "#A8BDD6", letterSpacing: "-0.01em" }}>
          Sports probability for football and tennis
        </div>
      </div>
    ),
    size,
  );
}
