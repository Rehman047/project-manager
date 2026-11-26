import uuid
from types import SimpleNamespace
from unittest.mock import MagicMock

import pytest
from fastapi import HTTPException

from models.work_item import WorkItem
from routers import work_items
from schemas.work_item import WorkItemCreate, WorkItemUpdate


def test_work_item_schema_loads():
    from schemas.work_item import WorkItemCreate
    assert WorkItemCreate(type="task", title="Example").title == "Example"


def test_create_item_requires_parent_to_be_an_epic():
    project_id = uuid.uuid4()
    parent_id = uuid.uuid4()
    fake_db = MagicMock()
    fake_db.query.return_value.filter.return_value.first.return_value = SimpleNamespace(
        id=parent_id,
        type="task",
    )

    with pytest.raises(HTTPException) as exc_info:
        work_items.create_item(
            project_id,
            WorkItemCreate(type="story", title="Child story", parent_id=parent_id),
            SimpleNamespace(id=uuid.uuid4()),
            fake_db,
        )

    assert exc_info.value.status_code == 400
    assert exc_info.value.detail == "Parent must be an epic"


def test_parent_from_another_project_is_not_found():
    fake_db = MagicMock()
    fake_db.query.return_value.filter.return_value.first.return_value = None

    with pytest.raises(HTTPException) as exc_info:
        work_items.validate_parent(fake_db, uuid.uuid4(), uuid.uuid4())

    assert exc_info.value.status_code == 404
    assert exc_info.value.detail == "Parent epic not found"


def test_epic_cannot_have_a_parent():
    with pytest.raises(HTTPException) as exc_info:
        work_items.create_item(
            uuid.uuid4(),
            WorkItemCreate(type="epic", title="Nested epic", parent_id=uuid.uuid4()),
            SimpleNamespace(id=uuid.uuid4()),
            MagicMock(),
        )

    assert exc_info.value.status_code == 400
    assert exc_info.value.detail == "Epics cannot have a parent"


def test_update_to_epic_clears_parent_id():
    item = SimpleNamespace(id=uuid.uuid4(), type="story", assignee_id=None, parent_id=uuid.uuid4())
    fake_db = MagicMock()
    fake_db.query.return_value.filter.return_value.first.return_value = item

    updated = work_items.update_item(
        uuid.uuid4(),
        item.id,
        WorkItemUpdate(type="epic"),
        SimpleNamespace(id=uuid.uuid4()),
        fake_db,
    )

    assert updated.parent_id is None
    fake_db.commit.assert_called_once()


def test_validate_parent_rejects_item_as_its_own_parent():
    item_id = uuid.uuid4()
    fake_db = MagicMock()
    fake_db.query.return_value.filter.return_value.first.return_value = SimpleNamespace(
        id=item_id,
        type="story",
    )

    with pytest.raises(HTTPException) as exc_info:
        work_items.validate_parent(fake_db, uuid.uuid4(), item_id, item_id)

    assert exc_info.value.status_code == 400


def test_deleting_epic_unparents_children(monkeypatch):
    project_id = uuid.uuid4()
    epic = SimpleNamespace(id=uuid.uuid4(), type="epic")
    fake_db = MagicMock()
    monkeypatch.setattr("routers.work_items.get_item_or_404", lambda *_args: epic)

    work_items.delete_item(project_id, epic.id, SimpleNamespace(), fake_db)

    fake_db.query.assert_called_once_with(WorkItem)
    fake_db.query.return_value.filter.return_value.update.assert_called_once_with(
        {WorkItem.parent_id: None},
        synchronize_session=False,
    )
    fake_db.delete.assert_called_once_with(epic)
    fake_db.commit.assert_called_once()
