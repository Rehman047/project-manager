import uuid
from pydantic import BaseModel


class DemoProjectSummary(BaseModel):
    id: uuid.UUID
    name: str


class DemoSeedResponse(BaseModel):
    created: list[DemoProjectSummary]
    skipped: list[str]


class DemoRemoveResponse(BaseModel):
    removed_count: int
    removed_projects: list[str]
