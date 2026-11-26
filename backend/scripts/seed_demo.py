import sys

from database import SessionLocal
from models.user import User
from services.demo_service import DEMO_PASSWORD, DEMO_USERS_SPEC, seed_demo_projects


def main() -> int:
    if len(sys.argv) < 2:
        print("Usage: python -m scripts.seed_demo <user@email.com>")
        return 1

    email = sys.argv[1].strip()
    db = SessionLocal()
    try:
        user = db.query(User).filter(User.email == email).first()
        if user is None:
            print(f"User not found: {email}")
            return 1

        created, skipped = seed_demo_projects(db, user)
        print(f"Seeded {len(created)} demo project(s) for {user.email}:")
        for project in created:
            print(f"  - {project.name} ({project.id})")
        if skipped:
            print(f"Skipped existing: {', '.join(skipped)}")
        print("\nDemo teammate credentials:")
        for name, demo_email, role in DEMO_USERS_SPEC:
            print(f"  - {name} ({role}): {demo_email} / {DEMO_PASSWORD}")
        return 0
    finally:
        db.close()


if __name__ == "__main__":
    raise SystemExit(main())
