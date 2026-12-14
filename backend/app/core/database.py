from sqlalchemy import create_engine, text
from sqlalchemy.orm import declarative_base, sessionmaker
from app.core.config import get_settings

settings = get_settings()
db_url = settings.effective_database_url

connect_args = {"check_same_thread": False} if db_url.startswith("sqlite") else {}

engine = create_engine(db_url, connect_args=connect_args, future=True)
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
