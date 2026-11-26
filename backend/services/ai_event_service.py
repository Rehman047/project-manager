import logging
import uuid

from sqlalchemy import case, func
from sqlalchemy.orm import Session, joinedload

from models.ai_event import AIEvent
from schemas.ai_event import AIEventItem, AIEventStats, AIHistoryResponse

logger = logging.getLogger(__name__)


def record_event(
    db: Session,
    project_id: uuid.UUID,
    user_id: uuid.UUID | None,
    feature: str,
    source: str,
    duration_ms: int,
    error: str | None = None,
) -> None:
    """Persist an AI call telemetry event without ever failing the caller."""
    try:
        event = AIEvent(
            project_id=project_id,
            user_id=user_id,
            feature=feature,
            source=source,
            duration_ms=max(0, int(duration_ms)),
            error=error,
        )
        db.add(event)
        db.commit()
    except Exception as exc:
        logger.warning("Failed to record AI event for %s: %s", feature, exc)
        try:
            db.rollback()
        except Exception:
            pass


def get_ai_history(
    db: Session,
    project_id: uuid.UUID,
    feature: str | None = None,
    source: str | None = None,
    limit: int = 50,
    offset: int = 0,
) -> AIHistoryResponse:
    base_query = db.query(AIEvent).filter(AIEvent.project_id == project_id)

    stats_row = (
        db.query(
            func.count(AIEvent.id),
            func.coalesce(func.sum(case((AIEvent.source == "gemini", 1), else_=0)), 0),
            func.coalesce(func.sum(case((AIEvent.source == "groq", 1), else_=0)), 0),
            func.coalesce(func.sum(case((AIEvent.source == "cache", 1), else_=0)), 0),
            func.coalesce(func.sum(case((AIEvent.source == "fallback", 1), else_=0)), 0),
            func.coalesce(func.avg(AIEvent.duration_ms), 0.0),
        )
        .filter(AIEvent.project_id == project_id)
        .first()
    )

    filtered_query = base_query
    if feature:
        filtered_query = filtered_query.filter(AIEvent.feature == feature)
    if source:
        filtered_query = filtered_query.filter(AIEvent.source == source)

    total = filtered_query.count()
    events = (
        filtered_query.options(joinedload(AIEvent.user))
        .order_by(AIEvent.created_at.desc())
        .offset(offset)
        .limit(limit)
        .all()
    )

    items = [
        AIEventItem(
            id=event.id,
            created_at=event.created_at,
            feature=event.feature,
            source=event.source,
            duration_ms=event.duration_ms,
            error=event.error,
            user_name=event.user.name if event.user else None,
        )
        for event in events
    ]

    stats = AIEventStats(
        total=int(stats_row[0] or 0),
        gemini=int(stats_row[1] or 0),
        groq=int(stats_row[2] or 0),
        cache=int(stats_row[3] or 0),
        fallback=int(stats_row[4] or 0),
        avg_duration_ms=round(float(stats_row[5] or 0.0), 1),
    )

    return AIHistoryResponse(items=items, total=total, stats=stats)
