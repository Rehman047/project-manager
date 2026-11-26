from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from database import get_db
from middleware.dependencies import get_current_user
from models.project import Project
from models.project_member import ProjectMember
from models.sprint import Sprint
from models.user import User
from models.work_item import WorkItem
from schemas.me import MyTaskResponse

router = APIRouter(prefix="/api/me", tags=["me"])


@router.get("/tasks", response_model=list[MyTaskResponse])
def list_my_tasks(
    include_done: bool = Query(default=False),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = (
        db.query(WorkItem, Project.name, Sprint.name)
        .join(Project, Project.id == WorkItem.project_id)
        .join(
            ProjectMember,
            (ProjectMember.project_id == Project.id) & (ProjectMember.user_id == current_user.id),
        )
        .outerjoin(Sprint, Sprint.id == WorkItem.sprint_id)
        .filter(WorkItem.assignee_id == current_user.id)
    )
    if not include_done:
        query = query.filter(WorkItem.status != "done")

    rows = query.order_by(WorkItem.due_date.asc().nulls_last(), WorkItem.created_at.desc()).all()
    return [
        MyTaskResponse(
            id=item.id,
            title=item.title,
            type=item.type,
            status=item.status,
            priority=item.priority,
            story_points=item.story_points,
            due_date=item.due_date,
            project_id=item.project_id,
            project_name=project_name,
            sprint_id=item.sprint_id,
            sprint_name=sprint_name,
        )
        for item, project_name, sprint_name in rows
    ]
