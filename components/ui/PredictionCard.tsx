// components/ui/PredictionCard.tsx — #RESTYLING-0921
//
// L'interfaccia della scheda prediction (livello 1, discovery). La resa è la
// Slab (components/classic/ClassicSlab.tsx, #CLASSIC-CARD-1008): ogni chiamante
// importa da qui e non conosce il componente che disegna.
//
// La card NON è un link intero (accessibilità: un solo target, testo
// leggibile): il link è la CTA. `onOpen` è l'hook analytics del click.
import type { MouseEvent } from "react";
import { ClassicSlab } from "@/components/classic/ClassicSlab";
import type { PredictionCardData } from "@/lib/ui/prediction-card";
import type { Lang } from "@/lib/house-banners";

export type PredictionCardVariant = "compact" | "featured" | "live" | "premiumLocked";
export type PredictionCardBadgeKind = "high-edge" | "starting-soon" | "featured";

export type PredictionCardProps = {
  data: PredictionCardData;
  variant?: PredictionCardVariant;
  /** Rotta della match/detail page. */
  href: string;
  /** undefined o null = nessun badge; oggetto = esplicito, con label a scelta
   *  (es. «Starts in 40 min», calcolata dal chiamante). */
  badge?: { kind: PredictionCardBadgeKind; label?: string } | null;
  saved?: boolean;
  onToggleWatchlist?: () => void;
  /** Click sulla CTA. Riceve l'evento: chi ha già la scheda in pagina (la
   *  lobby del desk) fa preventDefault e apre il modal, mentre `href` resta un
   *  link vero — tasto centrale, «apri in nuova scheda» e condivisione
   *  continuano a funzionare. #RESTYLING-0921 */
  onOpen?: (ev: MouseEvent<HTMLAnchorElement>) => void;
  className?: string;
  /** #I18N-CTA-0924 — la CTA («View analysis»/«Unlock analysis») era
   *  fissa in inglese: unico testo non tradotto della card, su tutte le
   *  lingue del desk. `en` di default per i chiamanti che non lo passano
   *  ancora (nessuna regressione). */
  lang?: Lang;
  /** #INCLUDED-TODAY-0928 — la card che la quota GIORNALIERA del piano ha già
   *  aperto (free 3, base 7 per sport: lib/access-projection.ts). Fino a oggi
   *  «aperta» si vedeva solo per sottrazione — niente lucchetto, CTA come
   *  link — e la card chiusa, con la sua CTA lime in outline, era la più
   *  vistosa delle due: l'occhio andava su ciò che manca. Con `included` la
   *  card porta una linguetta sul filo del bordo («Inclusa oggi») e il bordo
   *  prende il lime: è la cosa che l'utente HA, e si deve vedere per prima.
   *  Lo decide il chiamante (la lobby sa il piano): mai per il Pro, che non
   *  ha quota — per lui ogni card è inclusa e la linguetta non direbbe nulla. */
  included?: boolean;
};

export function PredictionCard(props: PredictionCardProps) {
  return <ClassicSlab {...props} />;
}
