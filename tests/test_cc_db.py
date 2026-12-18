import pytest

from tools.control_center import db as _db
from tools.control_center.db import load_env, normalize_db_url


@pytest.fixture(autouse=True)
def _gate_pulito():
    # L'interruttore ricorda la sonda per GATE_TTL_S: fra un test e l'altro
    # non deve passare nessuna misura.
    _db._GATE.clear()
    yield
    _db._GATE.clear()


def test_converte_la_forma_sqlalchemy():
    # La trappola misurata il 2026-08-20: psql e psycopg2 ignorano questo
    # schema in silenzio e cadono sul socket locale, dando un errore che
    # sembra "database giu'".
    raw = "postgresql+asyncpg://u:p@aws-0-eu-west-1.pooler.supabase.com:5432/postgres"
    assert normalize_db_url(raw) == "postgresql://u:p@aws-0-eu-west-1.pooler.supabase.com:5432/postgres"


def test_lascia_intatto_un_url_gia_valido():
    raw = "postgresql://u:p@host:5432/postgres"
    assert normalize_db_url(raw) == raw


def test_toglie_le_virgolette_dal_valore_env():
    assert normalize_db_url('"postgresql://u:p@h:5432/d"') == "postgresql://u:p@h:5432/d"


def test_url_assente_e_un_errore_non_un_default():
    with pytest.raises(ValueError, match="assente"):
        normalize_db_url("")
    with pytest.raises(ValueError, match="assente"):
        normalize_db_url(None)


def test_schema_sconosciuto_non_passa_in_silenzio():
    with pytest.raises(ValueError, match="schema"):
        normalize_db_url("mysql://u:p@h/d")


def test_load_env_legge_le_coppie_e_salta_i_commenti(tmp_path):
    f = tmp_path / ".env"
    f.write_text('# commento\nDATABASE_URL="postgresql://a"\nVUOTO=\nTELEGRAM_BOT_TOKEN=abc\n\n')
    env = load_env(str(f))
    assert env["DATABASE_URL"] == "postgresql://a"
    assert env["TELEGRAM_BOT_TOKEN"] == "abc"
    assert env["VUOTO"] == ""
    assert "# commento" not in env


def test_una_query_con_percento_letterale_non_esplode(mocker):
    # Con params=() psycopg2 interpola comunque, e ogni % letterale diventa un
    # segnaposto: "ilike '%mail%'" moriva con IndexError.
    from tools.control_center import db

    # db.py importa psycopg2 DENTRO le funzioni (non e' in requirements-dev):
    # si sostituisce il modulo vero, e si salta dove non e' installato.
    pytest.importorskip("psycopg2")

    finto = mocker.Mock()
    finto.fetchall.return_value = [(1,)]
    cur = mocker.MagicMock()
    cur.__enter__ = mocker.Mock(return_value=finto)
    cur.__exit__ = mocker.Mock(return_value=False)
    conn = mocker.MagicMock()
    conn.__enter__ = mocker.Mock(return_value=conn)
    conn.__exit__ = mocker.Mock(return_value=False)
    conn.cursor.return_value = cur
    mocker.patch("psycopg2.connect", return_value=conn)
    mocker.patch.object(db, "_dsn", return_value="postgresql://x")

    db.fetch_all("select 1 where a ilike '%mail%'")
    # senza params, execute riceve un solo argomento
    chiamate = [c for c in finto.execute.call_args_list if "ilike" in str(c)]
    assert len(chiamate[0][0]) == 1

    db.fetch_all("select 1 where a = %s", ("x",))
    con_params = [c for c in finto.execute.call_args_list if c[0][0].endswith("%s")]
    assert con_params[0][0][1] == ("x",)


def test_la_connessione_ha_keepalive_e_statement_timeout(mocker):
    # #COLLECTOR-0201: connect_timeout copre solo l'handshake. Un SELECT su un
    # socket morto aspettava per sempre e tratteneva il collector 7 ore.
    from tools.control_center import db

    pytest.importorskip("psycopg2")
    finto = mocker.Mock()
    finto.fetchall.return_value = [(1,)]
    cur = mocker.MagicMock()
    cur.__enter__ = mocker.Mock(return_value=finto)
    cur.__exit__ = mocker.Mock(return_value=False)
    conn = mocker.MagicMock()
    conn.__enter__ = mocker.Mock(return_value=conn)
    conn.__exit__ = mocker.Mock(return_value=False)
    conn.cursor.return_value = cur
    connetti = mocker.patch("psycopg2.connect", return_value=conn)
    mocker.patch.object(db, "_dsn", return_value="postgresql://x")

    for funzione in (lambda: db.fetch_all("select 1"), db.measure_latency):
        connetti.reset_mock()
        finto.execute.reset_mock()
        funzione()
        kw = connetti.call_args.kwargs
        assert kw["keepalives"] == 1 and kw["keepalives_idle"] <= 30 and kw["connect_timeout"]
        eseguite = [c[0][0] for c in finto.execute.call_args_list]
        assert eseguite[0] == "SET TRANSACTION READ ONLY"
        assert eseguite[1].startswith("SET LOCAL statement_timeout")


# #DB-BLACKOUT-1218: con il DB in crisi la torre continuava a lanciare ~40
# query pesanti a giro. L'interruttore decide con una sola sonda.

def test_db_giu_nessun_check_tocca_il_db(mocker):
    from tools.control_center import db

    sonda = mocker.patch.object(db, "measure_latency", side_effect=db.DbUnavailable("timeout"))
    connetti = mocker.patch.object(db, "_connect")
    for _ in range(5):
        with pytest.raises(db.DbUnavailable, match="saltato.*timeout"):
            db.fetch_all("select pesante")
    connetti.assert_not_called()
    assert sonda.call_count == 1  # una sonda per giro, non una per check


def test_db_lento_nessun_check_tocca_il_db(mocker):
    from tools.control_center import db

    mocker.patch.object(db, "measure_latency", return_value=(0.7, db.GATE_QUERY_MAX_S + 1))
    connetti = mocker.patch.object(db, "_connect")
    with pytest.raises(db.DbUnavailable, match="DB lento"):
        db.fetch_all("select pesante")
    connetti.assert_not_called()


def test_la_sonda_scade_e_si_ripete(mocker):
    from tools.control_center import db

    sonda = mocker.patch.object(db, "measure_latency", return_value=(0.7, 0.05))
    orologio = mocker.patch.object(db.time, "monotonic", return_value=1000.0)
    assert db.db_gate() is None
    assert db.db_gate() is None
    assert sonda.call_count == 1
    orologio.return_value = 1000.0 + db.GATE_TTL_S + 1
    sonda.side_effect = db.DbUnavailable("timeout")
    assert "non raggiungibile" in db.db_gate()
    assert sonda.call_count == 2
