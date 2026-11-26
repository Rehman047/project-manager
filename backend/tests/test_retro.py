from datetime import datetime, timezone
import uuid
from types import SimpleNamespace
from unittest.mock import MagicMock

from fastapi.testclient import TestClient

from ai.retro_service import build_fallback_retro_draft, compute_completion_percent
from database import get_db
from main import app
from middleware.dependencies import get_current_user


def test_retro_fallback_below_80_percent_suggests_velocity_alignment():
    sprint = SimpleNamespace(name="Sprint 3", committed_points=20, completed_points=10, velocity=10.0)
    assert compute_completion_percent(20, 10) == 50.0
    draft = build_fallback_retro_draft(sprint, [18.0, 15.0, 12.0])
    assert draft.source == "fallback"
    assert any("velocity" in text.lower() for text in draft.improve)
    assert len(draft.actions) >= 1


def test_retro_fallback_at_or_above_100_percent_celebrates_delivery():
    sprint = SimpleNamespace(name="Sprint 4", committed_points=20, completed_points=22, velocity=22.0)
    assert compute_completion_percent(20, 22) == 110.0
    draft = build_fallback_retro_draft(sprint, [18.0, 20.0])
    assert draft.source == "fallback"
    assert any("110.0%" in text or "delivered" in text.lower() for text in draft.went_well)


def test_retro_rejects_writes_on_planned_sprint():
    project_id = uuid.uuid4()
    sprint_id = uuid.uuid4()
    member = SimpleNamespace(id=uuid.uuid4(), name="Bob", email="bob@example.com")
    planned_sprint = SimpleNamespace(
        id=sprint_id,
        project_id=project_id,
        name="Sprint 5",
        status="planned",
        committed_points=0,
        completed_points=0,
        velocity=0.0,
    )

    fake_db = MagicMock()
    fake_db.query.return_value.filter.return_value.first.side_effect = [
        SimpleNamespace(role="member"),
        planned_sprint,
    ]

    app.dependency_overrides[get_current_user] = lambda: member
    app.dependency_overrides[get_db] = lambda: fake_db
    try:
        client = TestClient(app)
        res = client.post(
            f"/api/projects/{project_id}/sprints/{sprint_id}/retro",
            json={"category": "went_well", "text": "Great teamwork"},
        )
        assert res.status_code == 400
    finally:
        app.dependency_overrides.clear()


def test_retro_update_forbidden_for_non_author_member():
    project_id = uuid.uuid4()
    sprint_id = uuid.uuid4()
    item_id = uuid.uuid4()
    other_user = SimpleNamespace(id=uuid.uuid4(), name="Other", email="other@example.com")
    author_id = uuid.uuid4()

    active_sprint = SimpleNamespace(id=sprint_id, project_id=project_id, status="closed")
    retro_item = SimpleNamespace(
        id=item_id,
        project_id=project_id,
        sprint_id=sprint_id,
        author_id=author_id,
        category="action",
        text="Old text",
        done=False,
        created_at=datetime.now(timezone.utc),
        updated_at=datetime.now(timezone.utc),
    )

    fake_db = MagicMock()
    fake_db.query.return_value.filter.return_value.first.side_effect = [
        SimpleNamespace(role="member"),
        active_sprint,
        retro_item,
        SimpleNamespace(role="member"),
    ]

    app.dependency_overrides[get_current_user] = lambda: other_user
    app.dependency_overrides[get_db] = lambda: fake_db
    try:
        client = TestClient(app)
        res = client.put(
            f"/api/projects/{project_id}/sprints/{sprint_id}/retro/{item_id}",
            json={"done": True},
        )
        assert res.status_code == 403
    finally:
        app.dependency_overrides.clear()
