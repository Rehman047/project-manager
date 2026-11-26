import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


RetroCategory = Literal["went_well", "improve", "action"]


class RetroItemCreate(BaseModel):
    category: RetroCategory
    text: str = Field(min_length=1)


class RetroItemUpdate(BaseModel):
    text: str | None = Field(default=None, min_length=1)
    done: bool | None = None


class RetroItemResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    project_id: uuid.UUID
    sprint_id: uuid.UUID
    author_id: uuid.UUID
    author_name: str
    category: RetroCategory
    text: str
    done: bool
    created_at: datetime
    updated_at: datetime


class SprintFacts(BaseModel):
    name: str
    committed_points: int
    completed_points: int
    velocity: float
    completion_percent: float


class RetroBoardResponse(BaseModel):
    sprint: SprintFacts
    went_well: list[RetroItemResponse]
    improve: list[RetroItemResponse]
    action: list[RetroItemResponse]


class RetroAIDraftResponse(BaseModel):
    went_well: list[str]
    improve: list[str]
    actions: list[str]
    source: Literal["gemini", "groq", "fallback", "cache"]
