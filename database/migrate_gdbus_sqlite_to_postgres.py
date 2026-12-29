#!/usr/bin/env python3
"""One-time import of legacy gdbus.db tables into PostgreSQL gdserver.

SQLite is used only as a read-only migration source. The application runtime
does not read or write this file. The source database is never modified.
"""
from __future__ import annotations

import argparse
import sqlite3
from pathlib import Path

import psycopg
from psycopg import sql

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_SOURCE = ROOT / "gdbus.db"
TABLES = ("routes", "cartarj", "tarj", "pavement", "_users", "_log")


def load_env() -> None:
    env_file = ROOT / ".env.postgres"
    try:
        for line in env_file.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                key, value = line.split("=", 1)
                import os

                os.environ.setdefault(key.strip(), value.strip())
    except OSError:
        pass


def pg_connect():
    import os

    load_env()
    if os.getenv("DATABASE_URL"):
        return psycopg.connect(os.environ["DATABASE_URL"])
    return psycopg.connect(
        host=os.getenv("PGHOST", "127.0.0.1"),
        port=int(os.getenv("PGPORT", "5432")),
        dbname=os.getenv("PGDATABASE", "gdserver"),
        user=os.getenv("PGUSER", "gdbus_app"),
        password=os.getenv("PGPASSWORD"),
        sslmode=os.getenv("PGSSLMODE") or None,
        application_name="gdbus-legacy-migration",
    )


def pg_type(sqlite_type: str) -> str:
    kind = sqlite_type.upper()
    if "INT" in kind:
        return "BIGINT"
    if any(word in kind for word in ("REAL", "FLOA", "DOUB")):
        return "DOUBLE PRECISION"
    if "BLOB" in kind:
        return "BYTEA"
    return "TEXT"


def migrate(source: Path) -> None:
    source = source.expanduser().resolve()
    if not source.is_file():
        raise FileNotFoundError(f"SQLite migration source not found: {source}")

    with sqlite3.connect(f"file:{source}?mode=ro", uri=True) as src, pg_connect() as dst:
        available = {row[0] for row in src.execute("SELECT name FROM sqlite_master WHERE type='table'")}
        dst.execute("""
            CREATE TABLE IF NOT EXISTS legacy_gdbus_migration (
                source_table TEXT PRIMARY KEY,
                row_count BIGINT NOT NULL,
                migrated_at TIMESTAMPTZ NOT NULL DEFAULT now()
            )
        """)
        for source_table in TABLES:
            if source_table not in available:
                print(f"{source_table}: source table missing, skipped")
                continue
            target = f"legacy_gdbus_{source_table.lstrip('_')}"
            if dst.execute("SELECT 1 FROM legacy_gdbus_migration WHERE source_table=%s", (source_table,)).fetchone():
                count = dst.execute(sql.SQL("SELECT count(*) FROM {}").format(sql.Identifier(target))).fetchone()[0]
                print(f"{source_table}: already migrated ({count} rows), skipped")
                continue

            columns = src.execute(f'PRAGMA table_info("{source_table}")').fetchall()
            names = [column[1] for column in columns]
            definitions = [sql.SQL("migration_row_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY")]
            definitions.extend(
                sql.SQL("{} {}").format(sql.Identifier(name), sql.SQL(pg_type(col[2])))
                for col, name in zip(columns, names)
            )
            dst.execute(
                sql.SQL("CREATE TABLE IF NOT EXISTS {} ({})").format(
                    sql.Identifier(target), sql.SQL(", ").join(definitions)
                )
            )
            rows = src.execute(f'SELECT * FROM "{source_table}"').fetchall()
            if rows:
                insert = sql.SQL("INSERT INTO {} ({}) VALUES ({})").format(
                    sql.Identifier(target),
                    sql.SQL(", ").join(map(sql.Identifier, names)),
                    sql.SQL(", ").join(sql.Placeholder() for _ in names),
                )
                with dst.cursor() as cur:
                    cur.executemany(insert, rows)
            dst.execute(
                "INSERT INTO legacy_gdbus_migration(source_table,row_count) VALUES (%s,%s)",
                (source_table, len(rows)),
            )
            print(f"{source_table} -> {target}: {len(rows)} rows")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", type=Path, default=DEFAULT_SOURCE)
    migrate(parser.parse_args().source)
