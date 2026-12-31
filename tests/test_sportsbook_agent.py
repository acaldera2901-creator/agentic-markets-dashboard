import logging
from unittest.mock import AsyncMock, patch

import pytest

from agents.sportsbook_scraper import SportsbookScraperAgent
from core.sportsbook.common import OddsEvent

# NB (#HERMES-AUDIT-0715 P1-09): il patch di `settings` è un MagicMock → ogni
# flag *_ENABLED non settato esplicitamente risulta truthy e il client REALE del
# book non mockato fa rete dentro i test. Ogni test deve quindi (a) mockare TUTTI
# i client del registry di scrape_once e (b) settare esplicitamente TUTTI i flag.
BOOKS = ("roobet", "stake", "fortuneplay")


def _agent():
    a = SportsbookScraperAgent.__new__(SportsbookScraperAgent)
    a.name = "test"; a.logger = logging.getLogger("test")
    a._running = False; a._fail_counts = {b: 0 for b in BOOKS}
    return a


def _ev(source="roobet"):
    return OddsEvent(source=source, sport="soccer", competitors=["A", "B"],
                     scheduled=1781204400, odds_home=2.0, odds_draw=3.0, odds_away=3.5)


def _patched(settings_mock, clients, enabled=()):
    """Default-deny: tutti i flag OFF tranne quelli in `enabled`; client vuoti."""
    for book in BOOKS:
        setattr(settings_mock, f"{book.upper()}_ENABLED", book in enabled)
        clients[book].fetch_events = AsyncMock(return_value=[])


def _ctx():
    return (patch("agents.sportsbook_scraper.settings"),
            patch("agents.sportsbook_scraper.roobet_client"),
            patch("agents.sportsbook_scraper.stake_client"),
            patch("agents.sportsbook_scraper.fortuneplay_client"),
            patch("agents.sportsbook_scraper.snapshot_odds_to_supabase", new=AsyncMock()))


@pytest.mark.asyncio
async def test_writes_enabled_book_rows():
    a = _agent()
    c1, c2, c3, c4, c5 = _ctx()
    with c1 as s, c2 as rb, c3 as st, c4 as fp, c5 as snap:
        _patched(s, {"roobet": rb, "stake": st, "fortuneplay": fp}, enabled=("roobet",))
        rb.fetch_events = AsyncMock(return_value=[_ev()])
        n = await a.scrape_once()
        assert n == 1
        snap.assert_awaited_once()
        assert snap.await_args.args[0][0]["source"] == "roobet"


@pytest.mark.asyncio
async def test_fortuneplay_enabled_writes_rows():
    a = _agent()
    c1, c2, c3, c4, c5 = _ctx()
    with c1 as s, c2 as rb, c3 as st, c4 as fp, c5 as snap:
        _patched(s, {"roobet": rb, "stake": st, "fortuneplay": fp}, enabled=("fortuneplay",))
        fp.fetch_events = AsyncMock(return_value=[_ev(source="fortuneplay")])
        n = await a.scrape_once()
        assert n == 1
        rb.fetch_events.assert_not_called()
        assert snap.await_args.args[0][0]["source"] == "fortuneplay"


@pytest.mark.asyncio
async def test_disabled_book_skipped():
    a = _agent()
    c1, c2, c3, c4, c5 = _ctx()
    with c1 as s, c2 as rb, c3 as st, c4 as fp, c5 as snap:
        _patched(s, {"roobet": rb, "stake": st, "fortuneplay": fp}, enabled=())
        n = await a.scrape_once()
        assert n == 0
        rb.fetch_events.assert_not_called()
        st.fetch_events.assert_not_called()
        fp.fetch_events.assert_not_called()
        snap.assert_not_called()


@pytest.mark.asyncio
async def test_auto_disable_after_consecutive_fails():
    a = _agent()
    c1, c2, c3, c4, c5 = _ctx()
    with c1 as s, patch("agents.sportsbook_scraper.MAX_FAILS", 2), \
         c2 as rb, c3 as st, c4 as fp, c5:
        _patched(s, {"roobet": rb, "stake": st, "fortuneplay": fp}, enabled=("roobet",))
        rb.fetch_events = AsyncMock(side_effect=RuntimeError("blocked"))
        await a.scrape_once()
        await a.scrape_once()
        assert a._fail_counts["roobet"] >= 2
        assert a._enabled("roobet") is False  # auto-disabled


# ── #DB-CRASHLOOP-1230: scrittura solo al cambio prezzo ──────────────────────
import time as _time
from datetime import datetime as _dt, timedelta as _td, timezone as _tz

import agents.sportsbook_scraper as _mod


def _far(**kw):
    """Evento lontano dal via (10 giorni): fuori dalla finestra 'imminente'."""
    start = int((_dt.now(_tz.utc) + _td(days=10)).timestamp())
    base = dict(source="roobet", sport="soccer", competitors=["A", "B"],
                scheduled=start, odds_home=2.0, odds_draw=3.0, odds_away=3.5)
    base.update(kw)
    return OddsEvent(**base)


async def _cycle(agent, events):
    c1, c2, c3, c4, c5 = _ctx()
    with c1 as s, c2 as rb, c3 as st, c4 as fp, c5 as snap:
        _patched(s, {"roobet": rb, "stake": st, "fortuneplay": fp}, enabled=("roobet",))
        rb.fetch_events = AsyncMock(return_value=events)
        n = await agent.scrape_once()
        return n, snap


@pytest.mark.asyncio
async def test_unchanged_price_is_written_once():
    a = _agent()
    n1, snap1 = await _cycle(a, [_far()])
    n2, snap2 = await _cycle(a, [_far()])
    assert (n1, n2) == (1, 0)
    snap1.assert_awaited_once()
    snap2.assert_not_awaited()


@pytest.mark.asyncio
async def test_changed_price_is_written_again():
    a = _agent()
    await _cycle(a, [_far()])
    n, snap = await _cycle(a, [_far(odds_home=2.1)])
    assert n == 1
    assert snap.await_args.args[0][0]["odds_home"] == 2.1


@pytest.mark.asyncio
async def test_only_changed_series_in_a_mixed_cycle():
    a = _agent()
    await _cycle(a, [_far(), _far(competitors=["C", "D"])])
    n, snap = await _cycle(a, [_far(), _far(competitors=["C", "D"], odds_away=4.0)])
    assert n == 1
    assert "c|d" in snap.await_args.args[0][0]["team_pair_key"]


@pytest.mark.asyncio
async def test_keepalive_rewrites_after_the_interval(monkeypatch):
    a = _agent()
    await _cycle(a, [_far()])
    real = _time.monotonic
    monkeypatch.setattr(_mod.time, "monotonic", lambda: real() + _mod.KEEPALIVE_SECONDS + 1)
    n, _ = await _cycle(a, [_far()])
    assert n == 1


@pytest.mark.asyncio
async def test_imminent_kickoff_always_written():
    """Entro la finestra pre-partita ogni giro scrive: la closing line e' l'ultimo batch."""
    a = _agent()
    soon = int((_dt.now(_tz.utc) + _td(minutes=30)).timestamp())
    n1, _ = await _cycle(a, [_far(scheduled=soon)])
    n2, _ = await _cycle(a, [_far(scheduled=soon)])
    assert (n1, n2) == (1, 1)


@pytest.mark.asyncio
async def test_kill_switch_restores_write_every_cycle(monkeypatch):
    monkeypatch.setattr(_mod, "WRITE_ON_CHANGE", False)
    a = _agent()
    n1, _ = await _cycle(a, [_far()])
    n2, _ = await _cycle(a, [_far()])
    assert (n1, n2) == (1, 1)
