from fastapi.testclient import TestClient

import main
from database import engine


def test_lifespan_creates_missing_tables(monkeypatch):
    created_with = []
    monkeypatch.setattr(main.Base.metadata, "create_all", lambda bind: created_with.append(bind))

    with TestClient(main.app):
        pass

    assert created_with == [engine]
