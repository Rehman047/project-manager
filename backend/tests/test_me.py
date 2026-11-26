from datetime import date, timedelta
import uuid
from types import SimpleNamespace
from unittest.mock import MagicMock

from fastapi.testclient import TestClient

from database import get_db
from main import app
from middleware.dependencies import get_current_user


def test_my_tasks_endpoint_returns_assigned_tasks():
    fake_user = SimpleNamespace(id=uuid.uuid4(), name="Owner", email="owner@example.com")
    project_id = uuid.uuid4()
    sprint_id = uuid.uuid4()
    item = SimpleNamespace(
        id=uuid.uuid4(),
        title="Build My Tasks page",
        type="story",
        status="in_progress",
        priority="high",
        story_points=5,
        due_date=date.today() + timedelta(days=2),
        project_id=project_id,
        sprint_id=sprint_id,
    )

    fake_db = MagicMock()
    (
        fake_db.query.return_value
        .join.return_value
        .join.return_value
        .outerjoin.return_value
        .filter.return_value
        .filter.return_value
        .order_by.return_value
        .all.return_value
    ) = [(item, "Demo Project", "Sprint 4")]

    app.dependency_overrides[get_current_user] = lambda: fake_user
    app.dependency_overrides[get_db] = lambda: fake_db
    try:
        client = TestClient(app)
        response = client.get("/api/me/tasks")
        assert response.status_code == 200
        body = response.json()
        assert len(body) == 1
        assert body[0]["title"] == "Build My Tasks page"
        assert body[0]["project_name"] == "Demo Project"
        assert body[0]["sprint_name"] == "Sprint 4"
    finally:
        app.dependency_overrides.clear()
