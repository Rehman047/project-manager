import time
import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session, joinedload

from ai.retro_service import compute_completion_percent, generate_retro_draft
from database import get_db
from middleware.dependencies import require_role
from models.project import Project
from models.project_member import ProjectMember
from models.retro_item import RetroItem
from models.sprint import Sprint
from models.user import User
from schemas.retro import (
    RetroAIDraftResponse,
    RetroBoardResponse,
    RetroItemCreate,
    RetroItemResponse,
    RetroItemUpdate,
    SprintFacts,
)
from services.ai_event_service import record_event

router = APIRouter(
    prefix="/api/projects/{project_id}/sprints/{sprint_id}/retro",
    tags=["retro"],
)


def _get_sprint_or_404(project_id: uuid.UUID, sprint_id: uuid.UUID, db: Session) -> Sprint:
    sprint = db.query(Sprint).filter(Sprint.id == sprint_id, Sprint.project_id == project_id).first()
    if sprint is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Sprint not found")
    return sprint


def _ensure_writable_sprint(sprint: Sprint) -> None:
    if sprint.status == "planned":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Retrospective changes are not allowed for planned sprints",
        )


def _serialize_item(item: RetroItem, author_name: str | None = None) -> RetroItemResponse:
    return RetroItemResponse(
        id=item.id,
        project_id=item.project_id,
        sprint_id=item.sprint_id,
        author_id=item.author_id,
        author_name=author_name if author_name is not None else (item.author.name if item.author else "Unknown"),
        category=item.category,
        text=item.text,
        done=item.done,
        created_at=item.created_at,
        updated_at=item.updated_at,
    )


@router.get("", response_model=RetroBoardResponse)
def get_retro(
    project_id: uuid.UUID,
    sprint_id: uuid.UUID,
    _: User = Depends(require_role("viewer")),
    db: Session = Depends(get_db),
):
    sprint = _get_sprint_or_404(project_id, sprint_id, db)
    items = (
        db.query(RetroItem)
        .options(joinedload(RetroItem.author))
        .filter(RetroItem.project_id == project_id, RetroItem.sprint_id == sprint_id)
        .order_by(RetroItem.created_at.asc())
        .all()
    )
    grouped: dict[str, list[RetroItemResponse]] = {"went_well": [], "improve": [], "action": []}
    for item in items:
        if item.category in grouped:
            grouped[item.category].append(_serialize_item(item))

    committed = sprint.committed_points or 0
    completed = sprint.completed_points or 0
    facts = SprintFacts(
        name=sprint.name,
        committed_points=committed,
        completed_points=completed,
        velocity=float(sprint.velocity or 0),
        completion_percent=compute_completion_percent(committed, completed),
    )
    return RetroBoardResponse(sprint=facts, **grouped)


@router.post("", response_model=RetroItemResponse, status_code=status.HTTP_201_CREATED)
def create_retro_item(
    project_id: uuid.UUID,
    sprint_id: uuid.UUID,
    payload: RetroItemCreate,
    current_user: User = Depends(require_role("member")),
    db: Session = Depends(get_db),
):
    sprint = _get_sprint_or_404(project_id, sprint_id, db)
    _ensure_writable_sprint(sprint)

    item = RetroItem(
        project_id=project_id,
        sprint_id=sprint_id,
        author_id=current_user.id,
        category=payload.category,
        text=payload.text.strip(),
        done=False,
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return _serialize_item(item, author_name=current_user.name)


@router.put("/{item_id}", response_model=RetroItemResponse)
def update_retro_item(
    project_id: uuid.UUID,
    sprint_id: uuid.UUID,
    item_id: uuid.UUID,
    payload: RetroItemUpdate,
    current_user: User = Depends(require_role("member")),
    db: Session = Depends(get_db),
):
    sprint = _get_sprint_or_404(project_id, sprint_id, db)
    _ensure_writable_sprint(sprint)

    item = (
        db.query(RetroItem)
        .filter(
            RetroItem.id == item_id,
            RetroItem.project_id == project_id,
            RetroItem.sprint_id == sprint_id,
        )
        .first()
    )
    if item is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Retro item not found")

    membership = (
        db.query(ProjectMember)
        .filter(ProjectMember.project_id == project_id, ProjectMember.user_id == current_user.id)
        .first()
    )
    if item.author_id != current_user.id and (membership is None or membership.role not in ("pm", "admin")):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the author or project manager can update this retro item",
        )

    updates = payload.model_dump(exclude_unset=True)
    if "text" in updates and updates["text"] is not None:
        item.text = updates["text"].strip()
    if "done" in updates and updates["done"] is not None:
        item.done = updates["done"]
    db.commit()
    db.refresh(item)
    return _serialize_item(item)


@router.delete("/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_retro_item(
    project_id: uuid.UUID,
    sprint_id: uuid.UUID,
    item_id: uuid.UUID,
    current_user: User = Depends(require_role("member")),
    db: Session = Depends(get_db),
):
    sprint = _get_sprint_or_404(project_id, sprint_id, db)
    _ensure_writable_sprint(sprint)

    item = (
        db.query(RetroItem)
        .filter(
            RetroItem.id == item_id,
            RetroItem.project_id == project_id,
            RetroItem.sprint_id == sprint_id,
        )
        .first()
    )
    if item is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Retro item not found")

    membership = (
        db.query(ProjectMember)
        .filter(ProjectMember.project_id == project_id, ProjectMember.user_id == current_user.id)
        .first()
    )
    if item.author_id != current_user.id and (membership is None or membership.role not in ("pm", "admin")):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the author or project manager can delete this retro item",
        )

    db.delete(item)
    db.commit()


@router.post("/ai-draft", response_model=RetroAIDraftResponse)
def draft_retro(
    project_id: uuid.UUID,
    sprint_id: uuid.UUID,
    current_user: User = Depends(require_role("member")),
    db: Session = Depends(get_db),
):
    project = db.get(Project, project_id)
    if project is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")
    if not project.ai_enabled:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="AI is disabled for this project")

    sprint = _get_sprint_or_404(project_id, sprint_id, db)
    _ensure_writable_sprint(sprint)

    prev_sprints = (
        db.query(Sprint)
        .filter(
            Sprint.project_id == project_id,
            Sprint.status == "closed",
            Sprint.id != sprint_id,
        )
        .order_by(Sprint.end_date.desc())
        .limit(3)
        .all()
    )
    previous_velocities = [float(s.velocity or 0) for s in prev_sprints][::-1]

    start = time.perf_counter()
    result, last_error = generate_retro_draft(db, project_id, sprint, previous_velocities)
    duration_ms = int((time.perf_counter() - start) * 1000)
    record_event(db, project_id, current_user.id, "retro-draft", result.source, duration_ms, last_error)
    return result
