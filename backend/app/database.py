"""SQLAlchemy engine/session. SQLite runs in WAL mode: fast reads while a write is in progress."""
from collections.abc import Iterator
from datetime import datetime, timezone

from sqlalchemy import DateTime, create_engine, event
from sqlalchemy.engine import Engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker
from sqlalchemy.types import TypeDecorator

from .config import get_settings


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class UTCDateTime(TypeDecorator):
    """Always timezone-aware UTC in Python; naive UTC in the database."""

    impl = DateTime
    cache_ok = True

    def process_bind_param(self, value, dialect):
        if value is None:
            return None
        if value.tzinfo is None:
            return value
        return value.astimezone(timezone.utc).replace(tzinfo=None)

    def process_result_value(self, value, dialect):
        return None if value is None else value.replace(tzinfo=timezone.utc)


class Base(DeclarativeBase):
    pass


def _make_engine() -> Engine:
    s = get_settings()
    if s.is_sqlite:
        s.data_dir.mkdir(parents=True, exist_ok=True)
        eng = create_engine(s.db_url, connect_args={"check_same_thread": False, "timeout": 15}, pool_pre_ping=True)

        @event.listens_for(eng, "connect")
        def _pragmas(dbapi_conn, _):
            cur = dbapi_conn.cursor()
            cur.execute("PRAGMA journal_mode=WAL")
            cur.execute("PRAGMA synchronous=NORMAL")
            cur.execute("PRAGMA foreign_keys=ON")
            cur.execute("PRAGMA busy_timeout=10000")
            cur.execute("PRAGMA cache_size=-65536")  # 64 MB page cache
            cur.execute("PRAGMA temp_store=MEMORY")
            cur.close()

        return eng
    return create_engine(s.db_url, pool_pre_ping=True, pool_size=10, max_overflow=10)


engine = _make_engine()
SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


def ensure_columns(eng: Engine) -> None:
    """Lightweight forward migration: add columns that exist in the models but not yet in the database.

    ``create_all`` creates missing tables but never alters existing ones; new columns are always nullable
    (or have a server-side default), so adding them in place is safe on SQLite and PostgreSQL alike.
    """
    from sqlalchemy import inspect, text

    insp = inspect(eng)
    existing_tables = set(insp.get_table_names())
    with eng.begin() as conn:
        for table in Base.metadata.sorted_tables:
            if table.name not in existing_tables:
                continue
            have = {c["name"] for c in insp.get_columns(table.name)}
            for col in table.columns:
                if col.name in have:
                    continue
                ddl_type = col.type.compile(dialect=eng.dialect)
                conn.execute(text(f'ALTER TABLE "{table.name}" ADD COLUMN "{col.name}" {ddl_type}'))


def get_db() -> Iterator[Session]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

@event.listens_for(Session, "do_orm_execute")
def restrict_exam_bank(context):
    """Keep reserved questions out of student queries, including direct ORM lookups."""
    if context.is_select and not context.execution_options.get("exam_pool") and context.session.info.get("practice_only"):
        from sqlalchemy.orm import with_loader_criteria
        from .models import Question
        context.statement = context.statement.options(
            with_loader_criteria(Question, Question.exam_only.is_not(True), include_aliases=True))
