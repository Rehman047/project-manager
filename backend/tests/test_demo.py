import uuid
from types import SimpleNamespace
from unittest.mock import MagicMock

from fastapi.testclient import TestClient

from database import get_db
from main import app
from middleware.dependencies import get_current_user
from services import demo_service


def test_demo_seed_endpoint_returns_created_projects(monkeypatch):
    fake_user = SimpleNamespace(id=uuid.uuid4(), name="Owner", email="owner@example.com")
    fake_projects = [
        SimpleNamespace(id=uuid.uuid4(), name="[Demo] Healthy Team"),
        SimpleNamespace(id=uuid.uuid4(), name="[Demo] Overloaded Sprint"),
    ]
    monkeypatch.setattr(
        "routers.demo.seed_demo_projects",
        lambda db, owner: (fake_projects, ["[Demo] Late and Blocked"]),
    )
    app.dependency_overrides[get_current_user] = lambda: fake_user
    app.dependency_overrides[get_db] = lambda: MagicMock()
    try:
        client = TestClient(app)
        response = client.post("/api/demo/seed")
        assert response.status_code == 200
        data = response.json()
        assert len(data["created"]) == 2
        assert data["created"][0]["name"] == "[Demo] Healthy Team"
        assert data["skipped"] == ["[Demo] Late and Blocked"]
    finally:
        app.dependency_overrides.clear()


def test_demo_remove_endpoint_returns_removed_projects(monkeypatch):
    fake_user = SimpleNamespace(id=uuid.uuid4(), name="Owner", email="owner@example.com")
    monkeypatch.setattr(
        "routers.demo.remove_demo_projects",
        lambda db, owner: list(demo_service.DEMO_PROJECT_NAMES),
    )
    app.dependency_overrides[get_current_user] = lambda: fake_user
    app.dependency_overrides[get_db] = lambda: MagicMock()
    try:
        client = TestClient(app)
        response = client.delete("/api/demo")
        assert response.status_code == 200
        data = response.json()
        assert data["removed_count"] == 3
        assert len(data["removed_projects"]) == 3
    finally:
        app.dependency_overrides.clear()
