from pathlib import Path
import sqlite3
import warnings

from sqlalchemy import create_engine, event, text
from sqlalchemy.orm import declarative_base, sessionmaker
from app.core.config import get_settings

settings = get_settings()


def _demo_database_url(url: str) -> str:
    # Pre-v1 demo databases have different tables and foreign keys. Never run
    # incremental migrations on those files or silently discard their records.
    legacy = Path("civicai_demo.db")
    if not settings.DEMO_MODE or url != "sqlite:///./civicai_demo.db" or not legacy.is_file():
        return url
    conn = sqlite3.connect(legacy.resolve().as_uri() + "?mode=ro", uri=True)
    try:
        columns = {row[1] for row in conn.execute("PRAGMA table_info(complaints)")}
    finally:
        conn.close()
    if columns and "complaint_number" not in columns:
        warnings.warn(
            "Legacy civicai_demo.db left unchanged. Using a separate civicai_demo_v1.db "
            "for demo mode. Legacy records have not been migrated.",
            RuntimeWarning,
        )
        return "sqlite:///./civicai_demo_v1.db"
    return url


db_url = _demo_database_url(settings.effective_database_url)

connect_args = {"check_same_thread": False} if db_url.startswith("sqlite") else {}

engine = create_engine(db_url, connect_args=connect_args, future=True)
if engine.dialect.name == "sqlite":
    @event.listens_for(engine, "connect")
    def enforce_foreign_keys(connection, _):
        connection.execute("PRAGMA foreign_keys=ON")


SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine, future=True)

Base = declarative_base()


def ensure_sqlite_schema(target_engine) -> None:
    """Safely add new columns to existing local SQLite demo DBs without losing data."""
    if not str(target_engine.url).startswith("sqlite"):
        return
    migrations = {
        "profiles": [("department_id", "VARCHAR(36)")],
        "complaints": [
            ("internal_notes", "TEXT"),
            ("rejection_reason", "TEXT"),
            ("reopen_reason", "TEXT"),
            ("resolution_verification_status", "VARCHAR(32) NOT NULL DEFAULT 'unverified'"),
            ("sla_due_at", "DATETIME"),
            ("resolved_at", "DATETIME"),
        ],
        "resolution_evidence": [
            ("verification_state", "VARCHAR(32) NOT NULL DEFAULT 'officer_submitted'"),
        ],
    }
    with target_engine.begin() as conn:
        for table, cols in migrations.items():
            existing = {
                row[1]
                for row in conn.execute(text(f"PRAGMA table_info({table})")).fetchall()
            }
            if not existing:
                continue
            for col_name, col_def in cols:
                if col_name not in existing:
                    conn.execute(text(f"ALTER TABLE {table} ADD COLUMN {col_name} {col_def}"))


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
