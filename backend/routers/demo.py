from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from database import get_db
from middleware.dependencies import get_current_user
from models.user import User
from schemas.demo import DemoProjectSummary, DemoRemoveResponse, DemoSeedResponse
from services.demo_service import remove_demo_projects, seed_demo_projects


router = APIRouter(prefix="/api/demo", tags=["demo"])


@router.post("/seed", response_model=DemoSeedResponse)
def seed_demo(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    created, skipped = seed_demo_projects(db, current_user)
    return DemoSeedResponse(
        created=[DemoProjectSummary(id=p.id, name=p.name) for p in created],
        skipped=skipped,
    )


@router.delete("", response_model=DemoRemoveResponse)
def remove_demo(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    removed = remove_demo_projects(db, current_user)
    return DemoRemoveResponse(removed_count=len(removed), removed_projects=removed)
