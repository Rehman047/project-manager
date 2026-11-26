from datetime import datetime, timezone
import uuid
from types import SimpleNamespace
from unittest.mock import MagicMock

from fastapi.testclient import TestClient

from database import get_db
from main import app
from middleware.dependencies import get_current_user
from services.auth_service import get_password_hash


def test_auth_module_loads():
    assert get_password_hash("password")


def test_get_me_returns_current_user():
    fake_user = SimpleNamespace(
        id=uuid.uuid4(),
        name="Test User",
        email="test@example.com",
        created_at=datetime.now(timezone.utc),
    )
    app.dependency_overrides[get_current_user] = lambda: fake_user
    try:
        client = TestClient(app)
        response = client.get("/api/auth/me")
        assert response.status_code == 200
        body = response.json()
        assert body["id"] == str(fake_user.id)
        assert body["name"] == "Test User"
        assert body["email"] == "test@example.com"
    finally:
        app.dependency_overrides.clear()


def test_update_me_updates_name():
    fake_user = SimpleNamespace(
        id=uuid.uuid4(),
        name="Old Name",
        email="test@example.com",
        created_at=datetime.now(timezone.utc),
    )
    fake_db = MagicMock()
    app.dependency_overrides[get_current_user] = lambda: fake_user
    app.dependency_overrides[get_db] = lambda: fake_db
    try:
        client = TestClient(app)
        response = client.put("/api/auth/me", json={"name": "New Name"})
        assert response.status_code == 200
        assert response.json()["name"] == "New Name"
        fake_db.commit.assert_called_once()
    finally:
        app.dependency_overrides.clear()


def test_change_password_rejects_wrong_current_password():
    fake_user = SimpleNamespace(
        id=uuid.uuid4(),
        name="User",
        email="test@example.com",
        hashed_password=get_password_hash("CorrectPass123"),
    )
    fake_db = MagicMock()
    app.dependency_overrides[get_current_user] = lambda: fake_user
    app.dependency_overrides[get_db] = lambda: fake_db
    try:
        client = TestClient(app)
        bad_res = client.post(
            "/api/auth/change-password",
            json={"current_password": "WrongPassword", "new_password": "NewPassword123"},
        )
        assert bad_res.status_code == 401

        ok_res = client.post(
            "/api/auth/change-password",
            json={"current_password": "CorrectPass123", "new_password": "NewPassword123"},
        )
        assert ok_res.status_code == 200
        fake_db.commit.assert_called_once()
    finally:
        app.dependency_overrides.clear()


def test_delete_account_returns_409_when_owning_projects():
    fake_user = SimpleNamespace(
        id=uuid.uuid4(),
        name="User",
        email="test@example.com",
        hashed_password=get_password_hash("CorrectPass123"),
    )
    fake_db = MagicMock()
    fake_db.query.return_value.filter.return_value.count.return_value = 1
    app.dependency_overrides[get_current_user] = lambda: fake_user
    app.dependency_overrides[get_db] = lambda: fake_db
    try:
        client = TestClient(app)
        response = client.request("DELETE", "/api/auth/account", json={"password": "CorrectPass123"})
        assert response.status_code == 409
        assert response.json()["detail"] == "Delete or transfer your projects first"
    finally:
        app.dependency_overrides.clear()
