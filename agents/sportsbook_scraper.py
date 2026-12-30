"""SportsbookScraperAgent — feed odds Stake/Roobet in tempo reale (#SPORTSBOOK-SCRAPER-1).

Polla i feed dei book a intervalli e scrive le quote correnti in odds_snapshots
(source-tagged 'roobet'/'stake'). La tabella è write-only — nessun consumer live
la rilegge — quindi l'agente NON altera il modello di prediction (isolamento per
costruzione). Fornisce "dati in tempo reale": ogni ciclo aggiorna gli snapshot
che API/analisi/shadow-eval possono leggere.

Sempre attivo; kill-switch per-book (STAKE_ENABLED/ROOBET_ENABLED, default ON) +
auto-disable runtime di un book dopo N fetch falliti consecutivi (segnale ban).

Stato: Roobet operativo (feed BetBy/sptpub pubblico). Stake = client placeholder
finché il feed (login-gated, stake.it/Octavian, nodo ADM) non è decifrato.
"""
import asyncio
import logging
import time
from datetime import datetime, timezone

from config.settings import settings
from core.odds_api_client import snapshot_odds_to_supabase
from core.sportsbook import fortuneplay as fortuneplay_client
from core.sportsbook import roobet as roobet_client
from core.sportsbook import stake as stake_client

logger = logging.getLogger("SportsbookScraperAgent")

POLL_INTERVAL = getattr(settings, "SPORTSBOOK_POLL_INTERVAL", 300)
MAX_FAILS = getattr(settings, "SPORTSBOOK_MAX_CONSECUTIVE_FAILS", 5)

# ── Scrittura solo al cambio prezzo (#DB-CRASHLOOP-1230) ─────────────────────
# Lo scraper riscriveva OGNI quota a OGNI giro di 300 s anche a prezzo fermo:
# su sei partite campione, 83.607 righe per 1.504 prezzi distinti. Questo agente
# produce la gran parte delle righe di odds_snapshots.
# Ora una riga si scrive solo se:
#   · la serie (book, partita, mercato) non e' mai stata scritta da questo processo;
#   · il prezzo e' cambiato rispetto all'ultima riga scritta;
#   · sono passate KEEPALIVE_SECONDS dall'ultima scrittura (prova che il book
#     quotava ancora, e tiene viva la freshness della torre);
#   · il calcio d'inizio e' entro IMMINENT_SECONDS o gia' passato: li' si scrive
#     sempre, perche' mark_closing_lines marca come closing l'ULTIMO batch per
#     captured_at e una closing line non deve dipendere da questa memoria.
# La memoria e' del processo: dopo un riavvio il primo giro riscrive tutto, una
# volta. Kill-switch: SPORTSBOOK_WRITE_ON_CHANGE=false torna al comportamento di prima.
WRITE_ON_CHANGE = bool(getattr(settings, "SPORTSBOOK_WRITE_ON_CHANGE", True))
KEEPALIVE_SECONDS = int(getattr(settings, "SPORTSBOOK_KEEPALIVE_SECONDS", 6 * 3600))
IMMINENT_SECONDS = int(getattr(settings, "SPORTSBOOK_IMMINENT_SECONDS", 2 * 3600))
_FORGET_SECONDS = 24 * 3600   # serie non viste da un giorno: fuori dalla memoria

_PRICE_FIELDS = (
    "odds_home", "odds_draw", "odds_away",
    "ah_line", "ah_home", "ah_away",
    "total_line", "total_over", "total_under",
)


def _series_key(row: dict) -> tuple:
    return (row.get("source"), row.get("match_id"), row.get("market"))


def _price(row: dict) -> tuple:
    return tuple(row.get(f) for f in _PRICE_FIELDS)


def _is_imminent(row: dict, now_utc: datetime) -> bool:
    """True entro IMMINENT_SECONDS dal via, dopo il via, o se l'orario non si legge."""
    raw = row.get("commence_time")
    if not raw:
        return True
    try:
        start = datetime.fromisoformat(str(raw).replace("Z", "+00:00"))
        if start.tzinfo is None:
            start = start.replace(tzinfo=timezone.utc)
    except ValueError:
        return True
    return (start - now_utc).total_seconds() <= IMMINENT_SECONDS


class SportsbookScraperAgent:
    def __init__(self):
        self.name = "SportsbookScraperAgent"
        self.logger = logger
        self._running = False
        self._fail_counts = {"roobet": 0, "stake": 0, "fortuneplay": 0}

    def _enabled(self, book: str) -> bool:
        flag = getattr(settings, f"{book.upper()}_ENABLED", True)
        return bool(flag) and self._fail_counts.get(book, 0) < MAX_FAILS

    def _rows_to_write(self, rows: list[dict]) -> list[dict]:
        """Filtra le righe che ripetono l'ultimo prezzo scritto. Vedi nota in testa."""
        if not WRITE_ON_CHANGE:
            return rows
        seen = getattr(self, "_last_written", None)
        if seen is None:
            seen = self._last_written = {}
        now = time.monotonic()
        now_utc = datetime.now(timezone.utc)
        out = []
        for row in rows:
            key, price = _series_key(row), _price(row)
            last = seen.get(key)
            if (
                last is None
                or last[0] != price
                or now - last[1] >= KEEPALIVE_SECONDS
                or _is_imminent(row, now_utc)
            ):
                out.append(row)
                seen[key] = (price, now, now)
            else:
                seen[key] = (last[0], last[1], now)   # vista, non scritta
        for key in [k for k, v in seen.items() if now - v[2] > _FORGET_SECONDS]:
            del seen[key]
        return out

    async def scrape_once(self) -> int:
        """Un ciclo: fetch di ogni book abilitato → write odds_snapshots. Ritorna righe scritte."""
        written = 0
        clients = {"roobet": roobet_client, "stake": stake_client,
                   "fortuneplay": fortuneplay_client}  # risolti a runtime (patchabili)
        for book, client in clients.items():
            if not self._enabled(book):
                continue
            try:
                events = await client.fetch_events()
                rows = [e.to_snapshot_row() for e in events if e.competitors and e.scheduled]
                self._fail_counts[book] = 0
                fresh = self._rows_to_write(rows)
                if fresh:
                    await snapshot_odds_to_supabase(fresh)
                    written += len(fresh)
                if rows:
                    self.logger.info("[SCRAPER] %s: %d quote lette, %d scritte → odds_snapshots",
                                     book, len(rows), len(fresh))
            except Exception as exc:
                self._fail_counts[book] += 1
                self.logger.warning("[SCRAPER] %s fetch fallito (%d/%d): %s",
                                    book, self._fail_counts[book], MAX_FAILS, exc)
                if self._fail_counts[book] >= MAX_FAILS:
                    self.logger.error("[SCRAPER] %s AUTO-DISABLED dopo %d fail (probabile ban)",
                                      book, MAX_FAILS)
        return written

    async def run(self):
        self._running = True
        self.logger.info("started (poll %ds)", POLL_INTERVAL)
        while self._running:
            try:
                await self.scrape_once()
            except Exception as e:
                self.logger.exception("ciclo crashato: %s", e)
            await asyncio.sleep(POLL_INTERVAL)


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(name)s] %(levelname)s %(message)s")
    asyncio.run(SportsbookScraperAgent().run())
