"""#CERTIFICA-1001 — i controlli di coerenza del prodotto e `lab certifica prodotto`."""
import re
from pathlib import Path
from unittest.mock import patch

import pytest

from tools.control_center import certifica_prodotto as cp
from tools.control_center.checks import all_checks, coerenza
from tools.control_center.contract import Check, green, info, red, unknown

REPO = Path(__file__).resolve().parents[1]


# ── 1 · parita' sorgente / unified ──────────────────────────────────────────
@pytest.mark.parametrize("riga,livello", [
    ((142, 0, 0), "red"),        # il 30/09: il tennis sparito da unified
    ((100, 60, 60), "red"),      # sotto il 70%
    ((100, 80, 80), "amber"),
    ((214, 212, 212), "green"),
    ((0, 0, 0), "unknown"),      # niente da confrontare non e' un verde
])
def test_parita(riga, livello):
    with patch.object(coerenza, "fetch_all", return_value=[riga]):
        assert coerenza.check_parita("tennis").level == livello


def test_freschezza_per_lega_vede_la_lega_ferma_anche_se_le_altre_girano():
    with patch.object(coerenza, "fetch_all", return_value=[("LOI", 30.0), ("PL", 1.5)]):
        v = coerenza.check_freschezza_leghe()
    assert v.level == "red" and v.evidence["ferme"] == [("LOI", 30.0)]
    with patch.object(coerenza, "fetch_all", return_value=[("LOI", 5.7), ("PL", 1.5)]):
        assert coerenza.check_freschezza_leghe().level == "green"


# ── 2 · /history = DB ricalcolato col codice vero ───────────────────────────
def _replay(n, won, lost, cov_honest=0.98, dropped=0):
    return {"headline": {"n": n, "won": won, "lost": lost},
            "dedup_dropped": dropped, "route_rows": n,
            "honest": {"coverage": cov_honest, "finished_shown": 100, "counted": 98}}


def test_le_gemelle_note_non_sono_piu_un_rosso_falso():
    # Il vecchio check confrontava una SQL senza dedup: 156 gemelle -> rosso.
    stats = {"n": 3092, "won": 1798, "lost": 1294, "coverage": 0.984}
    with patch.object(coerenza, "misura_history", return_value=(_replay(3092, 1798, 1294, dropped=156), stats)):
        assert coerenza.check_history_coerente().level == "green"


def test_history_diverso_dal_ricalcolo_e_rosso_anche_di_una_riga():
    stats = {"n": 3093, "won": 1799, "lost": 1294}
    with patch.object(coerenza, "misura_history", return_value=(_replay(3092, 1798, 1294), stats)):
        assert coerenza.check_history_coerente().level == "red"


def test_senza_tsx_o_api_e_non_misurato_mai_verde():
    with patch.object(coerenza, "misura_history", side_effect=coerenza.ReplayUnavailable("no tsx")):
        assert coerenza.check_history_coerente().level == "unknown"
        assert coerenza.check_copertura_onesta().level == "unknown"


def test_il_vecchio_check_sql_non_e_piu_registrato_due_volte():
    with patch("tools.control_center.checks.pipeline._providers", return_value=[]):
        ids = [c.id for c in all_checks()]
    assert ids.count("history_coerente") == 1
    for nuovo in ("parita_tennis", "parita_calcio", "freschezza_leghe",
                  "copertura_onesta", "claim_registry"):
        assert nuovo in ids


def test_il_replay_importa_la_pipeline_canonica_e_non_ne_ha_una_copia():
    # #COERENZA-1001: lo snapshot della route usa trackRecordPopulation
    # (lib/track-record.ts). Il replay deve chiamare QUELLA, non riscriverla:
    # una copia locale e' esattamente cio' che diverge al prossimo cambio.
    replay = (REPO / "tools/control_center/checks/history_replay.ts").read_text()
    route = (REPO / "app/api/v2/history/route.ts").read_text()
    importa = re.compile(r'import \{[^}]*\btrackRecordPopulation\b[^}]*\} from "[./]*lib/track-record"')
    assert importa.search(replay) and re.search(r"trackRecordPopulation\(", replay)
    snapshot = (REPO / "lib/history-snapshot.ts").read_text()
    assert re.search(r"\breadHistorySnapshot\(", route), "la route non usa lo snapshot verificato"
    assert re.search(r"\btrackRecordPopulation\(", snapshot), "lo snapshot non usa la funzione canonica"
    for copia in ("function wasShownAsPick", "function isShownPick", "dedupeByFixture("):
        assert copia not in replay, f"copia locale nel replay: {copia}"


def test_il_replay_esegue_il_codice_vero_dedup_compreso():
    """Integrazione (tsx): gemelle a pick opposte + gemella senza esito."""
    if not coerenza._node() or not (coerenza.REPO_ROOT / "node_modules/tsx/dist/cli.mjs").exists():
        pytest.skip("tsx non disponibile")
    base = {"sport": "football", "competition": "Premier League", "market": "1X2",
            "home_team": "Arsenal", "away_team": "Chelsea", "pick": "HOME", "notes": None,
            "result": "lost", "starts_at": "2026-08-10T15:00:00+00:00",
            "settled_at": "2026-08-10T18:00:00+00:00", "published_at": "2026-08-09T08:00:00+00:00",
            "confidence_score": 70, "verification_state": "verified", "is_historical": True}
    # stessa partita, pick opposta, pubblicata DOPO e settlata dopo: non vince
    gemella = {**base, "pick": "AWAY", "result": "won", "published_at": "2026-08-09T20:00:00+00:00",
               "settled_at": "2026-08-11T18:00:00+00:00"}
    altra = {**base, "home_team": "Leeds", "away_team": "Everton", "result": "won"}
    senza_esito = {**base, "home_team": "Fulham", "away_team": "Brentford", "result": "unresolved",
                   "verification_state": None}
    out = coerenza._replay([base, gemella, altra, senza_esito])
    # vince la pubblicata per prima (lost), come in route.ts
    assert out["headline"] == {"n": 2, "won": 1, "lost": 1}
    assert out["dedup_dropped"] == 1
    assert out["honest"]["finished_shown"] == 3 and out["honest"]["counted"] == 2
    assert out["honest"]["unresolved"] == 1 and out["honest"]["coverage"] == 0.667


# ── 3 · copertura ───────────────────────────────────────────────────────────
def test_copertura_dichiarata_che_ignora_gli_unresolved_e_rossa():
    stats = {"n": 3092, "won": 1, "lost": 1, "coverage": 0.984}
    with patch.object(coerenza, "misura_history", return_value=(_replay(1, 1, 0, cov_honest=0.563), stats)):
        assert coerenza.check_copertura_onesta().level == "red"
    stats["coverage"] = 0.57
    with patch.object(coerenza, "misura_history", return_value=(_replay(1, 1, 0, cov_honest=0.563), stats)):
        assert coerenza.check_copertura_onesta().level == "green"
    del stats["coverage"]
    with patch.object(coerenza, "misura_history", return_value=(_replay(1, 1, 0, cov_honest=0.563), stats)):
        assert coerenza.check_copertura_onesta().level == "unknown"


# ── 4 · registro dei claim ──────────────────────────────────────────────────
def _claim(**kw):
    riga = {"id": "x", "dove": "f.ts:1", "testo": "t", "misura": "sql:select 1",
            "operatore": ">=", "soglia": "1", "stato": "attivo", "atteso": "rotto"}
    return {**riga, **kw}


def test_valuta_claim():
    with patch.object(coerenza, "fetch_all", return_value=[(0,)]):
        assert coerenza.valuta_claim(_claim())["esito"] is False
    with patch.object(coerenza, "fetch_all", return_value=[(3,)]):
        assert coerenza.valuta_claim(_claim())["esito"] is True
    with patch.object(coerenza, "fetch_all", return_value=[(None,)]):
        assert coerenza.valuta_claim(_claim())["esito"] is None  # nessun dato != zero
    assert coerenza.valuta_claim(_claim(misura="-"))["esito"] is None
    assert coerenza.valuta_claim(_claim(stato="ritirato 2026-10-02"))["esito"] == "ritirato"
    # trust boundary: niente scritture, nemmeno dal file versionato
    assert coerenza.valuta_claim(_claim(misura="sql:delete from x"))["esito"] is None
    assert coerenza.valuta_claim(_claim(misura="sql:select 1; delete from x"))["esito"] is None


def test_il_registro_versionato_e_completo_e_valido():
    claims = coerenza.leggi_claims()
    assert len(claims) >= 37
    assert len({c["id"] for c in claims}) == len(claims)
    for c in claims:
        if c["misura"] != "-":
            assert c["misura"].startswith(("sql:", "api:")), c["id"]
            assert c["operatore"] in coerenza._OPERATORI, c["id"]
            float(c["soglia"])
        assert c["stato"] == "attivo" or c["stato"].startswith("ritirato 20"), c["id"]
    # i claim gia' noti rotti sono misurati, non lasciati a '?'
    misurati = {c["id"] for c in claims if c["misura"] != "-"}
    assert {"c01-clv-email", "c03-xg-faq", "c03b-injuries", "c09-creator-picks"} <= misurati


def test_check_claims_rosso_se_uno_e_rotto():
    with patch.object(coerenza, "leggi_claims", return_value=[_claim(), _claim(id="y", misura="-")]), \
         patch.object(coerenza, "fetch_all", return_value=[(0,)]):
        v = coerenza.check_claims()
    assert v.level == "red" and len(v.evidence["claims"]) == 2


# ── 6 · il referto ──────────────────────────────────────────────────────────
def _chk(cid, group="g"):
    return Check(cid, group, cid.upper(), lambda: None)


def test_referto_mappa_i_livelli_ed_espande_i_claim():
    lista = [_chk("a"), _chk("b"), _chk("c"), _chk("kpi"), _chk("claim_registry", "coerenza")]
    verdetti = {
        "a": green("ok", "s"), "b": red("ko", "s", evidence={"soglia": "0", "riparo": "fai X"}),
        "c": unknown("non so", "s"), "kpi": info("42", "s"),
        "claim_registry": red("1 rotto", "s", evidence={"claims": [
            {"id": "c1", "dove": "d", "testo": "t", "misura": 0, "soglia": ">= 1",
             "esito": False, "atteso": "rotto"},
            {"id": "c2", "dove": "d", "testo": "t", "misura": "-", "soglia": ">= 1",
             "esito": "ritirato", "atteso": "rotto"}]}),
    }
    voci, n_info = cp.voci_da_verdetti(lista, verdetti)
    assert n_info == 1
    assert [(v["id"], v["esito"]) for v in voci] == [
        ("a", True), ("b", False), ("c", None), ("claim:c1", False)]
    assert voci[1]["soglia"] == "0" and voci[1]["riparo"] == "fai X"
    assert cp.codice_uscita(voci) == 1
    assert cp.codice_uscita(voci[:1]) == 0
    assert cp.codice_uscita([{"esito": None}]) == 1   # un '?' non e' un verde
    assert cp.codice_uscita([]) == 1                  # nessun controllo non e' un passaggio


@pytest.mark.parametrize("arg", ["--boh", "--test"])  # --test tolto: i test girano in CI
def test_argomento_sconosciuto_fallisce(arg):
    with pytest.raises(SystemExit) as e:
        cp.main([arg])
    assert e.value.code == 2


# ── revisione: niente verde senza popolazione misurata ──────────────────────
@pytest.mark.parametrize("db_n,stats,livello", [
    (0, {"n": 0, "won": 0, "lost": 0}, "unknown"),   # DB e API vuoti: non e' coerenza
    (0, {}, "unknown"),                               # API senza campi
    (5, {"won": 3, "lost": 2}, "unknown"),            # 'n' assente nelle stats
    (5, {"n": 0, "won": 0, "lost": 0}, "red"),        # l'API dice 0, il DB no
])
def test_history_senza_popolazione_non_e_verde(db_n, stats, livello):
    rep = _replay(db_n, db_n, 0)
    with patch.object(coerenza, "misura_history", return_value=(rep, stats)):
        assert coerenza.check_history_coerente().level == livello


def test_registro_vuoto_o_tutto_ritirato_non_e_verde():
    with patch.object(coerenza, "leggi_claims", return_value=[]):
        assert coerenza.check_claims().level == "unknown"
    ritirati = [_claim(stato="ritirato 2026-10-02"), _claim(id="y", stato="ritirato 2026-10-03")]
    with patch.object(coerenza, "leggi_claims", return_value=ritirati):
        v = coerenza.check_claims()
    assert v.level == "unknown" and "2 ritirati" in v.headline


def test_ritirato_senza_data_valida_non_si_salta():
    for stato in ("ritirato", "ritirato ieri", "ritirato 2026-13-40"):
        assert coerenza.valuta_claim(_claim(misura="-", stato=stato))["esito"] is None
    assert coerenza.valuta_claim(_claim(stato="boh"))["esito"] is None


def test_registro_con_header_monco_o_troncato_e_illeggibile(tmp_path):
    monco = tmp_path / "a.tsv"
    monco.write_text("id\tdove\ttesto\nx\td\tt\n", encoding="utf-8")
    with pytest.raises(ValueError):
        coerenza.leggi_claims(monco)
    troncato = tmp_path / "b.tsv"
    troncato.write_text("\t".join(coerenza.CAMPI) + "\nx\td\tt\tsql:select 1\n", encoding="utf-8")
    with pytest.raises(ValueError):
        coerenza.leggi_claims(troncato)
    with patch.object(coerenza, "CLAIMS_FILE", monco):
        assert coerenza.check_claims().level == "unknown"


def test_claim_uguale_zero_su_popolazione_vuota_non_e_verde():
    # weekly_pick vuota: 0 gambe partner su 0 gambe non e' «regge»
    zero = _claim(operatore="==", soglia="0", misura="sql:select 0, 0")
    with patch.object(coerenza, "fetch_all", return_value=[(0, 0)]):
        assert coerenza.valuta_claim(zero)["esito"] is None
    with patch.object(coerenza, "fetch_all", return_value=[(0, 3)]):
        assert coerenza.valuta_claim(zero)["esito"] is True
    # '== 0' senza la colonna della popolazione: non misurabile
    with patch.object(coerenza, "fetch_all", return_value=[(0,)]):
        assert coerenza.valuta_claim(_claim(operatore="==", soglia="0"))["esito"] is None


def test_i_claim_uguale_zero_del_registro_dichiarano_la_popolazione():
    for c in coerenza.leggi_claims():
        if c["operatore"] == "==" and c["misura"] != "-":
            assert c["misura"].count(" as popolazione") == 1, c["id"]


def test_parita_conta_partite_distinte_e_segnala_i_duplicati():
    sql, _ = coerenza._PARITA["tennis"]
    assert "count(distinct s.match_id)" in sql and "count(distinct u.source_id)" in sql
    # 100 partite, 100 abbinate ma 150 righe unified: duplicati -> non verde
    with patch.object(coerenza, "fetch_all", return_value=[(100, 100, 150)]):
        assert coerenza.check_parita("tennis").level == "amber"
    # quota impossibile (>110%): anomalia, rosso
    with patch.object(coerenza, "fetch_all", return_value=[(100, 150, 150)]):
        assert coerenza.check_parita("tennis").level == "red"


def test_history_e_copertura_si_rimisurano_una_volta_l_ora():
    # #DB-BLACKOUT-1218: il dump dell'intera history era la query piu' pesante
    # del DB di produzione. CONFIRM_RUNS=2 resta "due misure, non una riusata
    # due volte": lo garantisce alerting (test_la_stessa_misura_riusata_...).
    from tools.control_center.contract import HEAVY_TTL_S
    with patch("tools.control_center.checks.pipeline._providers", return_value=[]):
        ttl = {c.id: c.ttl_seconds for c in all_checks()}
    assert ttl["history_coerente"] == HEAVY_TTL_S and ttl["copertura_onesta"] == HEAVY_TTL_S


def test_history_dichiara_cosa_prova():
    stats = {"n": 2, "won": 1, "lost": 1}
    with patch.object(coerenza, "misura_history", return_value=(_replay(2, 1, 1), stats)):
        v = coerenza.check_history_coerente()
    assert "non la correttezza" in v.evidence["cosa_prova"]


def test_senza_database_url_messaggio_chiaro_e_exit_1(monkeypatch, capsys):
    monkeypatch.delenv("DATABASE_URL", raising=False)
    with patch("tools.control_center.db.load_env", return_value={}):
        assert cp.main([]) == 1
    assert "DATABASE_URL assente" in capsys.readouterr().err


def test_popolazione_completa_anche_oltre_15000():
    # #COERENZA-1001: la popolazione e' quella della route, con il suo tetto.
    snapshot = (REPO / "lib/history-snapshot.ts").read_text()
    assert "STATS_CAP" not in snapshot
    assert "limit 15000" not in coerenza._ROUTE_SQL
    # e le stesse condizioni WHERE di TRACK_RECORD_BASE_CONDITIONS
    tr = (REPO / "lib/track-record.ts").read_text()
    blocco = tr[tr.index("TRACK_RECORD_BASE_CONDITIONS"):]
    blocco = blocco[:blocco.index("];")]
    sql = " ".join(coerenza._ROUTE_SQL.lower().split())
    for cond in re.findall(r'"([^"]+)"', blocco):
        assert " ".join(cond.lower().split()) in sql, cond
    stats = {"n": 1, "won": 1, "lost": 0, "coverage": 0.56}
    rep = _replay(1, 1, 0, cov_honest=0.563)
    rep["finished_rows"] = 20000
    with patch.object(coerenza, "misura_history", return_value=(rep, stats)):
        assert coerenza.check_copertura_onesta().level != "unknown"


def test_headline_distingue_i_rotti_attesi_dai_peggiorati():
    registro = [_claim(id="noto", atteso="rotto"), _claim(id="nuovo", atteso="regge")]
    with patch.object(coerenza, "leggi_claims", return_value=registro), \
         patch.object(coerenza, "fetch_all", return_value=[(0,)]):
        v = coerenza.check_claims()
    assert v.level == "red"
    assert "1 peggiorati: nuovo" in v.headline and "1 attesi dall'audit" in v.headline
    with patch.object(coerenza, "leggi_claims", return_value=registro[:1]), \
         patch.object(coerenza, "fetch_all", return_value=[(0,)]):
        solo_noti = coerenza.check_claims().headline
    assert solo_noti != v.headline and "0 peggiorati" in solo_noti


# ── #GATE-1001 · ogni lega servita ha una fonte di risultato ────────────────
_FONTI = {"sources": {"football": {"PL": ["football-data"]}, "tennis": {"*": ["espn-tennis"]}},
          "debt": {"owner": "Andrea", "due": "2026-10-08", "leagues": []}}


def _fonti(righe, debito=()):
    tabella = {**_FONTI, "debt": {**_FONTI["debt"], "leagues": list(debito)}}
    with patch.object(coerenza, "fetch_all", return_value=righe), \
            patch.object(coerenza, "leggi_fonti", return_value=tabella):
        return coerenza.check_fonti_risultato()


def test_fonti_tutte_dichiarate_verde():
    assert _fonti([("football", "PL", 9), ("tennis", "Partner feed", 2520)]).level == "green"


def test_fonti_lega_servita_senza_fonte_rosso():
    v = _fonti([("football", "PL", 9), ("football", "JPN", 3)])
    assert v.level == "red" and v.evidence["senza_fonte"] == ["football:JPN"]


def test_fonti_debito_non_vuoto_ambra():
    assert _fonti([("football", "XYZ", 4)], debito=["football:XYZ"]).level == "amber"
    # anche se la lega in debito oggi non e' servita: il debito va chiuso
    assert _fonti([("football", "PL", 9)], debito=["football:XYZ"]).level == "amber"


def test_fonti_registrato_e_file_reale_leggibile():
    with patch("tools.control_center.checks.pipeline._providers", return_value=[]):
        assert "fonti_risultato" in [c.id for c in all_checks()]
    assert "football" in coerenza.leggi_fonti()["sources"]


def test_fonti_nessuna_riga_servita_e_unknown_non_verde():
    assert _fonti([]).level == "unknown"


def test_fonti_json_mancante_o_corrotto_e_unknown(tmp_path):
    rotto = tmp_path / "result_sources.json"
    rotto.write_text("{non json", encoding="utf-8")
    with patch.object(coerenza, "fetch_all", return_value=[("football", "PL", 9)]), \
            patch.object(coerenza, "FONTI_FILE", rotto):
        assert coerenza.check_fonti_risultato().level == "unknown"
    with patch.object(coerenza, "fetch_all", return_value=[("football", "PL", 9)]), \
            patch.object(coerenza, "FONTI_FILE", tmp_path / "assente.json"):
        assert coerenza.check_fonti_risultato().level == "unknown"


def test_fonti_usa_la_regola_unica_del_gate():
    # una regola sola: il codice normalizzato come in core/surfacing_gate
    assert _fonti([("football", " pl ", 9)]).level == "green"
    testo = Path(coerenza.__file__).read_text(encoding="utf-8")
    assert "result_source_for" in testo and 'per_sport.get("*")' not in testo


@pytest.mark.parametrize("sport,ts,funzione", [
    ("calcio", "lib/unified-adapter.ts", "syncMatchPredictionsToUnified"),
    ("tennis", "lib/tennis-adapter.ts", "syncTennisPredictionsToUnified"),
])
def test_parita_conta_solo_la_finestra_del_sync(sport, ts, funzione):
    # Il 02/10 parita_calcio dava 215/270 = ambra: il sync pubblica le prime
    # 200 partite per kickoff, non tutte. Dentro la finestra era 200/200.
    # La finestra del controllo e' quella del sync, letta dal sorgente TS.
    corpo = (REPO / ts).read_text(encoding="utf-8").split(f"function {funzione}", 1)[1][:800]
    limite = re.search(r"LIMIT (\d+)", corpo).group(1)
    margine = re.search(r"> NOW\(\) - INTERVAL '([^']+)'", corpo).group(1)
    sql = coerenza._PARITA[sport][0].lower()
    assert f"limit {limite}" in sql and f"interval '{margine}'" in sql
    if "winner IS NULL" in corpo:
        assert "winner is null" in sql
    assert coerenza.SYNC_LIMITE == int(limite)
