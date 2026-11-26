from datetime import datetime, timezone
import uuid
from types import SimpleNamespace
from unittest.mock import MagicMock

import requests
from fastapi.testclient import TestClient

from ai.gemini_service import GeminiAIService
from config import settings
from database import get_db
from main import app
from middleware.dependencies import get_current_user
from schemas.ai_event import AIEventItem, AIEventStats, AIHistoryResponse
from services.ai_event_service import record_event


def test_gemini_service_sets_last_error_when_key_missing(monkeypatch):
    monkeypatch.setattr(settings, "GEMINI_API_KEY", "")
    monkeypatch.setattr(settings, "GROQ_API_KEY", "")
    service = GeminiAIService()
    result = service.create_task("Fix login bug")
    assert result.source == "fallback"
    assert service.last_error == "gemini not configured; groq not configured"


def test_gemini_service_records_short_provider_error(monkeypatch):
    monkeypatch.setattr(settings, "GEMINI_API_KEY", "fake-key")
    monkeypatch.setattr(settings, "GROQ_API_KEY", "")
    monkeypatch.setattr("ai.llm_providers.time.sleep", lambda _: None)

    def timeout(*args, **kwargs):
        raise requests.Timeout("request timed out")

    monkeypatch.setattr("ai.llm_providers.requests.post", timeout)
    service = GeminiAIService()
    result = service.create_task("Fix login bug")
    assert result.source == "fallback"
    assert service.last_error == "gemini timeout; groq not configured"


def test_record_event_swallows_db_errors():
    broken_db = MagicMock()
    broken_db.commit.side_effect = RuntimeError("db down")
    record_event(broken_db, uuid.uuid4(), uuid.uuid4(), "create-task", "fallback", 12, "err")
    broken_db.rollback.assert_called_once()


def test_ai_history_endpoint_requires_membership_and_returns_data(monkeypatch):
    project_id = uuid.uuid4()
    fake_user = SimpleNamespace(id=uuid.uuid4(), name="Viewer", email="v@example.com")
    fake_db = MagicMock()
    fake_db.query.return_value.filter.return_value.first.return_value = SimpleNamespace(role="viewer")

    expected = AIHistoryResponse(
        items=[
            AIEventItem(
                id=uuid.uuid4(),
                created_at=datetime.now(timezone.utc),
                feature="create-task",
                source="fallback",
                duration_ms=15,
                error="gemini not configured; groq not configured",
                user_name="Viewer",
            )
        ],
        total=1,
        stats=AIEventStats(total=1, gemini=0, groq=0, cache=0, fallback=1, avg_duration_ms=15.0),
    )
    monkeypatch.setattr("routers.ai.get_ai_history", lambda **kwargs: expected)
    app.dependency_overrides[get_current_user] = lambda: fake_user
    app.dependency_overrides[get_db] = lambda: fake_db
    try:
        client = TestClient(app)
        response = client.get(f"/api/projects/{project_id}/ai/history?feature=&source=&limit=50&offset=0")
        assert response.status_code == 200
        body = response.json()
        assert body["total"] == 1
        assert body["stats"]["fallback"] == 1
        assert body["items"][0]["error"] == "gemini not configured; groq not configured"
    finally:
        app.dependency_overrides.clear()
