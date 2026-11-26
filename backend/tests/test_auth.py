from datetime import datetime, timezone
import uuid
from types import SimpleNamespace

from fastapi.testclient import TestClient

from main import app
from middleware.dependencies import get_current_user


def test_auth_module_loads():
    from services.auth_service import get_password_hash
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
