import os
from collections.abc import Generator
from dotenv import load_dotenv
from sqlmodel import Session, SQLModel, create_engine

load_dotenv()

DATABASE_URL = os.getenv(
    "DATABASE_URL",
    "sqlite:///./sipustaka_dev.db",
)

is_sqlite = DATABASE_URL.startswith("sqlite")

engine_kwargs: dict = {
    "echo": os.getenv("SQL_ECHO", "false").lower() == "true",
}

if is_sqlite:
    engine_kwargs["connect_args"] = {"check_same_thread": False}
else:
    # NeonDB Serverless PostgreSQL connection pooling settings:
    # pool_pre_ping verifies idle connections before reuse;
    # pool_recycle=300 recycles connections before Neon's 5-min idle timeout.
    engine_kwargs["pool_pre_ping"] = True
    engine_kwargs["pool_recycle"] = 300

engine = create_engine(DATABASE_URL, **engine_kwargs)


def create_db_and_tables() -> None:
    """Create all SQLModel database tables if they do not exist."""
    SQLModel.metadata.create_all(engine)


def get_session() -> Generator[Session, None, None]:
    """Yield a SQLModel database session per request."""
    with Session(engine) as session:
        yield session
