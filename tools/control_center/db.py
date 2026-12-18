"""Accesso al DB di produzione, in sola lettura e senza sorprese di schema."""

import os
import threading
import time
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]

_SQLALCHEMY_PREFIXES = (
    "postgresql+asyncpg://",
    "postgres+asyncpg://",
    "postgresql+psycopg2://",
    "postgresql+psycopg://",
)


class DbUnavailable(Exception):
    """Il DB non risponde. Diventa un verdict unknown, non un red."""


def normalize_db_url(raw: str | None) -> str:
    """Riporta l'URL alla forma che libpq capisce.

    Trappola #BRCC-0820: il .env del repo tiene DATABASE_URL in forma
    SQLAlchemy (postgresql+asyncpg://). psycopg2 non riconosce quello schema,
    non solleva un errore di schema, e cade sul socket unix locale: l'errore
    che vedi e' "connection to server on socket /tmp/.s.PGSQL.5432 failed",
    cioe' sembra che il database sia giu' quando invece e' l'URL a essere
    nella forma sbagliata.
    """
    if raw is None or not raw.strip():
        raise ValueError("DATABASE_URL assente")
    url = raw.strip().strip('"').strip("'")
    for prefix in _SQLALCHEMY_PREFIXES:
        if url.startswith(prefix):
            return "postgresql://" + url[len(prefix):]
    if not url.startswith(("postgresql://", "postgres://")):
        head = url.split("://", 1)[0]
        raise ValueError(f"schema non riconosciuto: {head!r}")
    return url


def load_env(path: str | None = None) -> dict[str, str]:
    """Legge un file .env in un dict. Nessuna dipendenza, nessuna espansione."""
    target = Path(path) if path else REPO_ROOT / ".env"
    out: dict[str, str] = {}
    if not target.exists():
        return out
    for line in target.read_text().splitlines():
        stripped = line.strip()
        if not stripped or stripped.startswith("#") or "=" not in stripped:
            continue
        key, value = stripped.split("=", 1)
        out[key.strip()] = value.strip().strip('"').strip("'")
    return out


# Le credenziali non vivono tutte nello stesso posto, e copiarle qui sarebbe
# duplicarle: la dashboard legge le fonti dove sono, in ordine di priorita'
# crescente (l'ultima vince). Ogni voce dice perche' esiste.
FONTI_ENV = (
    REPO_ROOT / ".env",
    # I profili Instagram di BetRedge sono pubblicati da questo progetto:
    # IG_ACCESS_TOKEN_EN/IT e IG_USER_ID_EN/IT vivono qui.
    Path.home() / "Desktop/00-SISTEMA/accelerator/studio-instagram/.env",
    # TELEGRAM_CHAT_ID_FREE: l'id del canale pubblico, distinto dalla chat
    # personale di Andrea che sta in TELEGRAM_CHAT_ID.
    Path.home() / "Desktop/00-SISTEMA/accelerator/studio/.env",
    # Chiavi che non stanno in nessun repo: RESEND_API_KEY, che Vercel marca
    # sensitive e non restituisce (verificato: 28 valori su 106 nel pull).
    Path.home() / ".betredge-cc/credentials.env",
)


def load_all_env() -> dict[str, str]:
    """Unione delle fonti dichiarate. I valori vuoti non sovrascrivono i pieni."""
    unione: dict[str, str] = {}
    for fonte in FONTI_ENV:
        for chiave, valore in load_env(str(fonte)).items():
            if valore or chiave not in unione:
                unione[chiave] = valore
    return unione


def _dsn() -> str:
    raw = os.environ.get("DATABASE_URL") or load_env().get("DATABASE_URL")
    return normalize_db_url(raw)


# connect_timeout copre solo l'handshake. Un SELECT gia' partito su un socket
# morto (Mac che si risveglia, NAT che ha dimenticato la connessione) non
# riceve mai risposta e senza keepalive libpq aspetta per sempre: il 02/10 ha
# tenuto vivo il collector 7 ore (#COLLECTOR-0201). Con questi valori un
# socket muto si chiude in ~25 s; statement_timeout ferma una query lenta.
_CONNECT = {"connect_timeout": 8, "keepalives": 1, "keepalives_idle": 10,
            "keepalives_interval": 5, "keepalives_count": 3}
# Era 90 s. Il 16-18/12 (#DB-BLACKOUT-1218) le query della torre erano quasi
# tutte le query lente del DB di produzione (taglia Micro), fino a 88 s l'una:
# un osservatore non puo' tenere occupato per un minuto e mezzo il database che
# osserva. Una misura che non sta in 60 s diventa unknown, non un carico.
STATEMENT_TIMEOUT_MS = 60_000

# Interruttore (#DB-BLACKOUT-1218): una sola sonda `select 1` per giro decide se
# i check possono interrogare il DB. Prima, con il DB in crisi, ogni giro
# lanciava comunque ~40 query pesanti (e un unknown non si riusa, quindi
# tornavano tutte al giro dopo): la torre spingeva un database che stava gia'
# cadendo. Con la sonda fallita o lenta i check DB non partono affatto.
GATE_QUERY_MAX_S = 3.0
GATE_TTL_S = 60.0
_GATE: dict = {}
_GATE_LOCK = threading.Lock()


def _connect():
    import psycopg2  # noqa: PLC0415 - non e' in requirements-dev: vedi il perche' la'
    return psycopg2.connect(_dsn(), **_CONNECT)


def _inizio(cur) -> None:
    cur.execute("SET TRANSACTION READ ONLY")
    # LOCAL: vale solo per questa transazione, non resta sulla connessione
    # del pooler che un altro client riusera'.
    cur.execute(f"SET LOCAL statement_timeout = {STATEMENT_TIMEOUT_MS}")


def fetch_all(sql: str, params: tuple = ()) -> list[tuple]:
    """Esegue una query in una transazione dichiarata di sola lettura.

    READ ONLY non e' decorativo: e' il vincolo che rende impossibile a questo
    strumento di osservazione di scrivere su produzione, anche per errore di
    chi aggiungera' un check fra sei mesi.
    """
    import psycopg2  # noqa: PLC0415 - non e' in requirements-dev: vedi il perche' la'
    motivo = db_gate()
    if motivo:
        raise DbUnavailable(f"check saltato per non caricare il DB: {motivo}")
    try:
        with _connect() as conn:
            with conn.cursor() as cur:
                _inizio(cur)
                # Senza params NON si passa la tupla vuota: psycopg2 farebbe
                # comunque l'interpolazione e ogni % letterale nel SQL
                # (ilike '%x%') diventerebbe un segnaposto, con IndexError.
                if params:
                    cur.execute(sql, params)
                else:
                    cur.execute(sql)
                return cur.fetchall()
    except psycopg2.Error as exc:
        raise DbUnavailable(str(exc).strip().splitlines()[0]) from exc


def measure_latency() -> tuple[float, float]:
    """Ritorna (secondi di connessione, secondi di query) separati.

    Misurarli insieme non dice niente sulla salute del DB: verso il pooler in
    eu-west-1 l'handshake TLS costa ~650 ms stabili mentre la query costa ~65
    ms. Una soglia sulla somma segnala la distanza geografica, non un problema,
    e lampeggia per sempre a poche decine di ms dal confine.
    """
    import psycopg2  # noqa: PLC0415 - non e' in requirements-dev: vedi il perche' la'
    inizio = time.monotonic()
    try:
        with _connect() as conn:
            connesso = time.monotonic()
            with conn.cursor() as cur:
                _inizio(cur)
                cur.execute("select 1")
                cur.fetchall()
            return connesso - inizio, time.monotonic() - connesso
    except psycopg2.Error as exc:
        raise DbUnavailable(str(exc).strip().splitlines()[0]) from exc


def db_gate() -> str | None:
    """None se il DB e' sano, altrimenti il motivo. Una sonda ogni GATE_TTL_S.

    Il collector e' un processo per giro, quindi in pratica una sonda per giro;
    il TTL c'e' per i processi lunghi (server), che non devono restare chiusi o
    aperti per sempre su una misura vecchia.
    """
    with _GATE_LOCK:
        if _GATE and time.monotonic() - _GATE["at"] < GATE_TTL_S:
            return _GATE["motivo"]
        try:
            _, query = measure_latency()
            motivo = (None if query < GATE_QUERY_MAX_S
                      else f"DB lento: select 1 in {query * 1000:.0f} ms")
        except DbUnavailable as exc:
            motivo = f"database non raggiungibile: {exc}"
        _GATE.update(at=time.monotonic(), motivo=motivo)
        return motivo
