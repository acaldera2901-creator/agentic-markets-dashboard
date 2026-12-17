// #DB-OUTAGE-1217 — what the board says when its data source is down.
//
// /api/predictions and /api/tennis answer 503 `db_unavailable` when the
// database is unreachable and no recent copy exists, and 200 with
// `served_stale_since` when they serve the last good board. The page used to
// read an empty answer as "season pause, predictions return in July". This turns
// the two answers into one honest line, or null when everything is live.

import type { Lang } from "@/lib/house-banners";

export type BoardFeed = { down: boolean; staleSince: string | null };

export const LIVE_FEED: BoardFeed = { down: false, staleSince: null };

export function readBoardFeed(status: number, body: unknown): BoardFeed {
  const b = (body ?? {}) as { db_unavailable?: unknown; served_stale_since?: unknown };
  if (status === 503 || b.db_unavailable === true) return { down: true, staleSince: null };
  return { down: false, staleSince: typeof b.served_stale_since === "string" ? b.served_stale_since : null };
}

const COPY: Record<Lang, { down: string; stale: (time: string) => string }> = {
  en: {
    down: "Live data is temporarily unavailable: our database is not responding and we are restoring it. Fixtures have not disappeared. Try again in a few minutes.",
    stale: (t) => `Our database is not responding: you are seeing the last update, from ${t}. Fixtures already played have been removed.`,
  },
  it: {
    down: "I dati live sono momentaneamente non disponibili: il nostro database non risponde e lo stiamo ripristinando. Le partite non sono sparite. Riprova fra qualche minuto.",
    stale: (t) => `Il nostro database non risponde: stai vedendo l'ultimo aggiornamento, delle ${t}. Le partite già giocate sono state tolte.`,
  },
  es: {
    down: "Los datos en directo no están disponibles por el momento: nuestra base de datos no responde y la estamos restableciendo. Los partidos no han desaparecido. Vuelve a intentarlo en unos minutos.",
    stale: (t) => `Nuestra base de datos no responde: estás viendo la última actualización, de las ${t}. Los partidos ya jugados se han quitado.`,
  },
  fr: {
    down: "Les données en direct sont momentanément indisponibles : notre base de données ne répond pas et nous la rétablissons. Les matchs n'ont pas disparu. Réessayez dans quelques minutes.",
    stale: (t) => `Notre base de données ne répond pas : vous voyez la dernière mise à jour, de ${t}. Les matchs déjà joués ont été retirés.`,
  },
  ru: {
    down: "Данные в реальном времени временно недоступны: наша база данных не отвечает, и мы её восстанавливаем. Матчи не исчезли. Попробуйте через несколько минут.",
    stale: (t) => `Наша база данных не отвечает: вы видите последнее обновление от ${t}. Уже сыгранные матчи убраны.`,
  },
};

export function boardAvailabilityNotice(
  feeds: BoardFeed[],
  lang: Lang,
  formatTime: (iso: string) => string,
): { kind: "down" | "stale"; text: string } | null {
  const copy = COPY[lang] ?? COPY.en;
  if (feeds.some((f) => f.down)) return { kind: "down", text: copy.down };
  const oldest = feeds
    .map((f) => f.staleSince)
    .filter((s): s is string => Boolean(s))
    .sort()[0];
  return oldest ? { kind: "stale", text: copy.stale(formatTime(oldest)) } : null;
}
