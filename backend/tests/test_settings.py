import uuid
from datetime import datetime, timezone
from types import SimpleNamespace
from unittest.mock import MagicMock

from fastapi.testclient import TestClient

from database import get_db
from main import app
from middleware.dependencies import get_current_user
from models.project import Project
from models.project_member import ProjectMember


def _make_db_with_membership(project_obj, actor_membership, target_membership=None):
    fake_db = MagicMock()
    fake_db.get.return_value = project_obj

    query_mock = MagicMock()
    # First .filter().first() is require_role, second is actor_membership, third is target_membership
    side_effects = [actor_membership, actor_membership]
    if target_membership is not None:
        side_effects.append(target_membership)
    query_mock.filter.return_value.first.side_effect = side_effects
    fake_db.query.return_value = query_mock
    return fake_db


def test_pm_non_owner_cannot_change_ai_enabled():
    project_id = uuid.uuid4()
    owner_id = uuid.uuid4()
    pm_id = uuid.uuid4()
    project = SimpleNamespace(
        id=project_id,
        name="Alpha",
        description="Desc",
        ai_enabled=True,
        owner_id=owner_id,
        created_at=datetime.now(timezone.utc),
    )
    pm_user = SimpleNamespace(id=pm_id, name="PM", email="pm@example.com")
    pm_membership = SimpleNamespace(project_id=project_id, user_id=pm_id, role="pm")
    fake_db = _make_db_with_membership(project, pm_membership)

    app.dependency_overrides[get_current_user] = lambda: pm_user
    app.dependency_overrides[get_db] = lambda: fake_db
    try:
        client = TestClient(app)
        response = client.put(f"/api/projects/{project_id}", json={"ai_enabled": False})
        assert response.status_code == 403
    finally:
        app.dependency_overrides.clear()


def test_owner_can_change_ai_enabled():
    project_id = uuid.uuid4()
    owner_id = uuid.uuid4()
    project = SimpleNamespace(
        id=project_id,
        name="Alpha",
        description="Desc",
        ai_enabled=True,
        owner_id=owner_id,
        created_at=datetime.now(timezone.utc),
    )
    owner_user = SimpleNamespace(id=owner_id, name="Owner", email="owner@example.com")
    owner_membership = SimpleNamespace(project_id=project_id, user_id=owner_id, role="pm")
    fake_db = _make_db_with_membership(project, owner_membership)

    app.dependency_overrides[get_current_user] = lambda: owner_user
    app.dependency_overrides[get_db] = lambda: fake_db
    try:
        client = TestClient(app)
        response = client.put(f"/api/projects/{project_id}", json={"ai_enabled": False})
        assert response.status_code == 200
        assert response.json()["ai_enabled"] is False
    finally:
        app.dependency_overrides.clear()


def test_update_member_role_blocks_owner_change_and_allows_admin():
    project_id = uuid.uuid4()
    owner_id = uuid.uuid4()
    admin_id = uuid.uuid4()
    target_id = uuid.uuid4()

    project = SimpleNamespace(id=project_id, owner_id=owner_id)
    admin_user = SimpleNamespace(id=admin_id, name="Admin", email="admin@example.com")
    admin_membership = SimpleNamespace(project_id=project_id, user_id=admin_id, role="admin")
    target_membership = SimpleNamespace(
        project_id=project_id,
        user_id=target_id,
        role="member",
        user=SimpleNamespace(name="Target"),
    )

    fake_db = _make_db_with_membership(project, admin_membership, target_membership)
    app.dependency_overrides[get_current_user] = lambda: admin_user
    app.dependency_overrides[get_db] = lambda: fake_db
    try:
        client = TestClient(app)
        # Trying to change owner's role returns 400
        res_owner = client.put(f"/api/projects/{project_id}/members/{owner_id}", json={"role": "viewer"})
        assert res_owner.status_code == 400

        # Reset side effects for valid role change
        fake_db.query.return_value.filter.return_value.first.side_effect = [
            admin_membership,
            admin_membership,
            target_membership,
        ]
        res_ok = client.put(f"/api/projects/{project_id}/members/{target_id}", json={"role": "viewer"})
        assert res_ok.status_code == 200
        assert res_ok.json()["role"] == "viewer"
        assert res_ok.json()["user_name"] == "Target"
    finally:
        app.dependency_overrides.clear()
