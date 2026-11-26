"""Create all database tables using SQLAlchemy metadata."""

from database import engine
import models  # noqa: F401
from models.base import Base


def main() -> None:
    Base.metadata.create_all(bind=engine)
    print("Database tables ensured.")


if __name__ == "__main__":
    main()
