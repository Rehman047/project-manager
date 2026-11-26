import uuid
from datetime import date

from pydantic import BaseModel


class MyTaskResponse(BaseModel):
    id: uuid.UUID
    title: str
    type: str
    status: str
    priority: str
    story_points: int | None = None
    due_date: date | None = None
    project_id: uuid.UUID
    project_name: str
    sprint_id: uuid.UUID | None = None
    sprint_name: str | None = None
