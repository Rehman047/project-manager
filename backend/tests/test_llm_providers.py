import json

from ai.gemini_service import GeminiAIService
from config import settings


class FakeResponse:
    def __init__(self, status_code, body):
        self.status_code = status_code
        self.ok = status_code < 400
        self.body = body

    def json(self):
        return self.body


def _gemini_response(content, status_code=200):
    return FakeResponse(
        status_code,
        {"candidates": [{"content": {"parts": [{"text": content}]}}]},
    )


def _groq_response(content, status_code=200):
    return FakeResponse(
        status_code,
        {"choices": [{"message": {"content": content}}]},
    )


def _task_json(source="gemini"):
    return json.dumps({
        "title": "Add task",
        "description": "A task",
        "type": "task",
        "priority": "medium",
        "story_points": 2,
        "labels": [],
        "source": source,
    })


def test_gemini_retries_503_twice_then_groq_succeeds(monkeypatch):
    monkeypatch.setattr(settings, "GEMINI_API_KEY", "gemini-test-key")
    monkeypatch.setattr(settings, "GROQ_API_KEY", "groq-test-key")
    monkeypatch.setattr(settings, "GROQ_MODEL", "openai/gpt-oss-120b")
    sleeps = []
    monkeypatch.setattr("ai.llm_providers.time.sleep", sleeps.append)
    calls = []

    def post(url, **kwargs):
        calls.append((url, kwargs))
        if "generativelanguage.googleapis.com" in url:
            return _gemini_response("", status_code=503)
        return _groq_response(_task_json("gemini"))

    monkeypatch.setattr("ai.llm_providers.requests.post", post)

    result = GeminiAIService().create_task("Add task")

    assert result.source == "groq"
    assert len([call for call in calls if "generativelanguage.googleapis.com" in call[0]]) == 3
    assert sleeps == [1, 2]
    groq_call = next(kwargs for url, kwargs in calls if "api.groq.com" in url)
    assert groq_call["headers"] == {"Authorization": "Bearer groq-test-key"}
    assert groq_call["json"] == {
        "model": "openai/gpt-oss-120b",
        "messages": [{"role": "user", "content": groq_call["json"]["messages"][0]["content"]}],
        "temperature": 0.2,
        "response_format": {"type": "json_object"},
    }


def test_gemini_success_does_not_call_groq(monkeypatch):
    monkeypatch.setattr(settings, "GEMINI_API_KEY", "gemini-test-key")
    monkeypatch.setattr(settings, "GROQ_API_KEY", "groq-test-key")
    calls = []
    monkeypatch.setattr(
        "ai.llm_providers.requests.post",
        lambda url, **kwargs: calls.append(url) or _gemini_response(_task_json()),
    )

    result = GeminiAIService().create_task("Add task")

    assert result.source == "gemini"
    assert len(calls) == 1
    assert "generativelanguage.googleapis.com" in calls[0]


def test_both_providers_failing_returns_fallback_and_records_statuses(monkeypatch):
    monkeypatch.setattr(settings, "GEMINI_API_KEY", "gemini-test-key")
    monkeypatch.setattr(settings, "GROQ_API_KEY", "groq-test-key")
    monkeypatch.setattr("ai.llm_providers.time.sleep", lambda _: None)
    monkeypatch.setattr(
        "ai.llm_providers.requests.post",
        lambda url, **kwargs: _gemini_response("", 503)
        if "generativelanguage.googleapis.com" in url
        else _groq_response("", 401),
    )
    service = GeminiAIService()

    result = service.create_task("Add task")

    assert result.source == "fallback"
    assert "gemini status 503" in service.last_error
    assert "groq status 401" in service.last_error


def test_no_provider_keys_uses_fallback_without_http_calls(monkeypatch):
    monkeypatch.setattr(settings, "GEMINI_API_KEY", "")
    monkeypatch.setattr(settings, "GROQ_API_KEY", "")
    monkeypatch.setattr(
        "ai.llm_providers.requests.post",
        lambda *_args, **_kwargs: (_ for _ in ()).throw(AssertionError("unexpected HTTP call")),
    )

    result = GeminiAIService().create_task("Add task")

    assert result.source == "fallback"


def test_gemini_400_is_not_retried(monkeypatch):
    monkeypatch.setattr(settings, "GEMINI_API_KEY", "gemini-test-key")
    monkeypatch.setattr(settings, "GROQ_API_KEY", "")
    calls = []
    monkeypatch.setattr(
        "ai.llm_providers.requests.post",
        lambda *_args, **_kwargs: calls.append(True) or _gemini_response("", 400),
    )

    result = GeminiAIService().create_task("Add task")

    assert result.source == "fallback"
    assert len(calls) == 1
