from datetime import date, datetime, time, timedelta, timezone
from types import SimpleNamespace
from unittest.mock import MagicMock
import uuid

from routers.sprints import get_burndown


def test_burndown_reduces_remaining_points_by_completion_date(monkeypatch):
    project_id = uuid.uuid4()
    sprint_id = uuid.uuid4()
    today = date.today()
    sprint = SimpleNamespace(
        id=sprint_id,
        project_id=project_id,
        start_date=today - timedelta(days=2),
        end_date=today,
        committed_points=10,
    )
    done_items = [
        (2, datetime.combine(today - timedelta(days=2), time.min, tzinfo=timezone.utc)),
        (3, datetime.combine(today - timedelta(days=1), time.min, tzinfo=timezone.utc)),
        (1, datetime.combine(today, time.min, tzinfo=timezone.utc)),
    ]
    fake_db = MagicMock()
    fake_db.query.return_value.filter.return_value.all.return_value = done_items
    monkeypatch.setattr("routers.sprints.get_sprint_or_404", lambda *_args: sprint)

    result = get_burndown(project_id, sprint_id, SimpleNamespace(), fake_db)

    assert result == [
        {"date": (today - timedelta(days=2)).isoformat(), "remaining_points": 8},
        {"date": (today - timedelta(days=1)).isoformat(), "remaining_points": 5},
        {"date": today.isoformat(), "remaining_points": 4},
    ]
