from datetime import date, timedelta
from types import SimpleNamespace
from unittest.mock import MagicMock
import uuid

import pytest
from fastapi import HTTPException

from routers import sprints
from schemas.sprint import SprintCreate, SprintUpdate


def test_create_sprint_rejects_end_before_start():
    start_date = date.today()
    fake_db = MagicMock()

    with pytest.raises(HTTPException) as exc_info:
        sprints.create_sprint(
            uuid.uuid4(),
            SprintCreate(name="Sprint", start_date=start_date, end_date=start_date - timedelta(days=1)),
            SimpleNamespace(id=uuid.uuid4()),
            fake_db,
        )

    assert exc_info.value.status_code == 400
    assert exc_info.value.detail == "End date must be on or after start date"
    fake_db.add.assert_not_called()


def test_create_sprint_defaults_end_date_to_two_weeks_after_start():
    start_date = date.today()
    fake_db = MagicMock()

    sprints.create_sprint(
        uuid.uuid4(),
        SprintCreate(name="Sprint", start_date=start_date),
        SimpleNamespace(id=uuid.uuid4()),
        fake_db,
    )

    created_sprint = fake_db.add.call_args.args[0]
    assert created_sprint.end_date == start_date + timedelta(days=14)


def test_update_sprint_rejects_end_before_start(monkeypatch):
    sprint = SimpleNamespace(
        id=uuid.uuid4(),
        name="Sprint",
        start_date=date.today(),
        end_date=date.today() + timedelta(days=14),
    )
    fake_db = MagicMock()
    monkeypatch.setattr("routers.sprints.get_sprint_or_404", lambda *_args: sprint)

    with pytest.raises(HTTPException) as exc_info:
        sprints.update_sprint(
            uuid.uuid4(),
            sprint.id,
            SprintUpdate(name=sprint.name, end_date=sprint.start_date - timedelta(days=1)),
            SimpleNamespace(id=uuid.uuid4()),
            fake_db,
        )

    assert exc_info.value.status_code == 400
    assert exc_info.value.detail == "End date must be on or after start date"
    fake_db.commit.assert_not_called()


def test_start_sprint_preserves_existing_start_date(monkeypatch):
    original_start_date = date.today() - timedelta(days=7)
    sprint = SimpleNamespace(
        id=uuid.uuid4(),
        status="planned",
        start_date=original_start_date,
        end_date=date.today() + timedelta(days=7),
        committed_points=0,
    )
    fake_db = MagicMock()
    fake_db.query.return_value.filter.return_value.scalar.return_value = 0
    monkeypatch.setattr("routers.sprints.get_sprint_or_404", lambda *_args: sprint)

    sprints.start_sprint(
        uuid.uuid4(),
        sprint.id,
        SimpleNamespace(id=uuid.uuid4()),
        fake_db,
    )

    assert sprint.start_date == original_start_date
    assert sprint.status == "active"
    fake_db.commit.assert_called_once()
