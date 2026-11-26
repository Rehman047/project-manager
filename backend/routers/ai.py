import time
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from ai.gemini_service import GeminiAIService
from ai.schemas import *
from database import get_db
from middleware.dependencies import require_role
from models.project import Project
from models.user import User
from models.work_item import WorkItem
from schemas.ai_event import AIHistoryResponse
from services.ai_event_service import get_ai_history, record_event

router = APIRouter(prefix="/api/projects/{project_id}/ai", tags=["ai"])


def _enabled(project_id, db):
    project = db.get(Project, project_id)
    if project is None:
        raise HTTPException(404, "Project not found")
    if not project.ai_enabled:
        raise HTTPException(403, "AI is disabled for this project")


@router.post("/create-task", response_model=AITaskCreateResponse)
def create_task(
    project_id: uuid.UUID,
    payload: AITaskCreateRequest,
    current_user: User = Depends(require_role("member")),
    db: Session = Depends(get_db),
):
    _enabled(project_id, db)
    service = GeminiAIService(db=db, project_id=project_id)
    start = time.perf_counter()
    result = service.create_task(payload.prompt)
    duration_ms = int((time.perf_counter() - start) * 1000)
    record_event(db, project_id, current_user.id, "create-task", result.source, duration_ms, service.last_error)
    return result


@router.post("/breakdown-epic", response_model=AIBreakdownResponse)
def breakdown_epic(
    project_id: uuid.UUID,
    payload: AIBreakdownRequest,
    current_user: User = Depends(require_role("member")),
    db: Session = Depends(get_db),
):
    _enabled(project_id, db)
    item = db.query(WorkItem).filter(WorkItem.id == payload.work_item_id, WorkItem.project_id == project_id).first()
    if not item:
        raise HTTPException(404, "Work item not found")
    service = GeminiAIService(db=db, project_id=project_id)
    start = time.perf_counter()
    result = service.breakdown_epic(item)
    duration_ms = int((time.perf_counter() - start) * 1000)
    record_event(db, project_id, current_user.id, "breakdown-epic", result.source, duration_ms, service.last_error)
    return result


@router.post("/plan-sprint", response_model=AISprintPlanResponse)
def plan_sprint(
    project_id: uuid.UUID,
    payload: AISprintPlanRequest,
    current_user: User = Depends(require_role("pm")),
    db: Session = Depends(get_db),
):
    _enabled(project_id, db)
    items = (
        db.query(WorkItem)
        .filter(WorkItem.project_id == project_id, WorkItem.sprint_id.is_(None), WorkItem.status != "done")
        .all()
    )
    service = GeminiAIService(db=db, project_id=project_id)
    start = time.perf_counter()
    result = service.plan_sprint(items, payload.capacity_points)
    duration_ms = int((time.perf_counter() - start) * 1000)
    record_event(db, project_id, current_user.id, "plan-sprint", result.source, duration_ms, service.last_error)
    return result


@router.post("/detect-risks", response_model=AIRiskResponse)
def detect_risks(
    project_id: uuid.UUID,
    payload: AIRiskRequest,
    current_user: User = Depends(require_role("viewer")),
    db: Session = Depends(get_db),
):
    _enabled(project_id, db)
    items = db.query(WorkItem).filter(WorkItem.project_id == project_id).all()
    service = GeminiAIService(db=db, project_id=project_id)
    start = time.perf_counter()
    result = service.detect_risks(items)
    duration_ms = int((time.perf_counter() - start) * 1000)
    record_event(db, project_id, current_user.id, "detect-risks", result.source, duration_ms, service.last_error)
    return result


@router.post("/summary", response_model=AISummaryResponse)
def summary(
    project_id: uuid.UUID,
    payload: AISummaryRequest,
    current_user: User = Depends(require_role("viewer")),
    db: Session = Depends(get_db),
):
    _enabled(project_id, db)
    items = db.query(WorkItem).filter(WorkItem.project_id == project_id).all()
    service = GeminiAIService(db=db, project_id=project_id)
    start = time.perf_counter()
    result = service.generate_summary(items)
    duration_ms = int((time.perf_counter() - start) * 1000)
    record_event(db, project_id, current_user.id, "summary", result.source, duration_ms, service.last_error)
    return result


@router.get("/history", response_model=AIHistoryResponse)
def ai_history(
    project_id: uuid.UUID,
    feature: str | None = Query(default=None),
    source: str | None = Query(default=None),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    _: User = Depends(require_role("viewer")),
    db: Session = Depends(get_db),
):
    return get_ai_history(
        db=db,
        project_id=project_id,
        feature=feature or None,
        source=source or None,
        limit=limit,
        offset=offset,
    )
