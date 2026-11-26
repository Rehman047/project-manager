import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict


class AIEventItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    created_at: datetime
    feature: str
    source: str
    duration_ms: int
    error: str | None = None
    user_name: str | None = None


class AIEventStats(BaseModel):
    total: int
    gemini: int
    groq: int
    cache: int
    fallback: int
    avg_duration_ms: float


class AIHistoryResponse(BaseModel):
    items: list[AIEventItem]
    total: int
    stats: AIEventStats
