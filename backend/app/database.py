"""SQLite database connection, schema initialization, and helpers."""

from contextlib import contextmanager
from pathlib import Path
import sqlite3
from typing import Iterator

from app.config import get_db_path


SCHEMA_SQL = """
CREATE TABLE IF NOT EXISTS hosted_zones (
    id TEXT PRIMARY KEY,
    domain_name TEXT NOT NULL UNIQUE,
    zone_type TEXT NOT NULL CHECK (zone_type IN ('Public', 'Private')),
    comment TEXT NOT NULL DEFAULT '',
    vpc_id TEXT,
    vpc_region TEXT,
    caller_reference TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_hosted_zones_domain
    ON hosted_zones (domain_name);

CREATE TABLE IF NOT EXISTS dns_records (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    zone_id TEXT NOT NULL,
    name TEXT NOT NULL,
    record_type TEXT NOT NULL CHECK (
        record_type IN ('A', 'AAAA', 'CNAME', 'TXT', 'MX', 'NS', 'PTR', 'SRV', 'CAA', 'SOA')
    ),
    ttl INTEGER NOT NULL DEFAULT 300 CHECK (ttl >= 60 AND ttl <= 86400),
    values_json TEXT NOT NULL,
    routing_policy TEXT NOT NULL DEFAULT 'Simple',
    is_alias INTEGER NOT NULL DEFAULT 0 CHECK (is_alias IN (0, 1)),
    alias_target TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (zone_id) REFERENCES hosted_zones(id) ON DELETE CASCADE,
    UNIQUE (zone_id, name, record_type)
);

CREATE INDEX IF NOT EXISTS idx_dns_records_zone_id
    ON dns_records (zone_id);

CREATE INDEX IF NOT EXISTS idx_dns_records_type
    ON dns_records (zone_id, record_type);
"""


def _configure_connection(conn: sqlite3.Connection) -> sqlite3.Connection:
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


def init_db(db_path: str | None = None) -> None:
    """Create database directory, tables, and indexes if they do not exist."""
    resolved_path = db_path or get_db_path()
    Path(resolved_path).parent.mkdir(parents=True, exist_ok=True)
    with sqlite3.connect(resolved_path) as conn:
        _configure_connection(conn)
        conn.execute("PRAGMA journal_mode = WAL;")
        conn.executescript(SCHEMA_SQL)
        conn.commit()


@contextmanager
def get_connection(db_path: str | None = None) -> Iterator[sqlite3.Connection]:
    """Yield a configured SQLite connection with foreign keys enabled."""
    resolved_path = db_path or get_db_path()
    Path(resolved_path).parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(resolved_path, check_same_thread=False)
    try:
        _configure_connection(conn)
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()
