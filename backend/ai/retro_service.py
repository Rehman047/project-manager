import json
import uuid

from sqlalchemy.orm import Session

from ai.gemini_service import GeminiAIService
from models.sprint import Sprint
from schemas.retro import RetroAIDraftResponse


def compute_completion_percent(committed_points: int, completed_points: int) -> float:
    if committed_points > 0:
        return round((completed_points / committed_points) * 100.0, 1)
    if completed_points > 0:
        return 100.0
    return 0.0


def build_fallback_retro_draft(sprint: Sprint, previous_velocities: list[float]) -> RetroAIDraftResponse:
    committed = sprint.committed_points or 0
    completed = sprint.completed_points or 0
    completion_percent = compute_completion_percent(committed, completed)
    avg_prev = round(sum(previous_velocities) / len(previous_velocities), 1) if previous_velocities else None

    went_well: list[str] = []
    improve: list[str] = []
    actions: list[str] = []

    if completion_percent >= 100.0:
        went_well.append(
            f"Delivered {completed}/{committed} story points ({completion_percent}% of commitment) in {sprint.name}."
        )
        went_well.append("Team maintained steady execution and closed planned sprint scope.")
        improve.append("Watch for hidden spillover scope or late-sprint review bottlenecks.")
        actions.append("Keep sizing stories consistently and reserve buffer for unplanned bugs.")
    elif completion_percent < 80.0:
        went_well.append(f"Completed {completed} story points of core work during {sprint.name}.")
        if avg_prev is not None:
            improve.append(
                f"Completion was {completion_percent}% ({completed}/{committed} pts); align sprint planning closer to recent velocity (~{avg_prev} pts)."
            )
        else:
            improve.append(
                f"Completion was {completion_percent}% ({completed}/{committed} pts); improve sprint planning to match actual team velocity."
            )
        improve.append("Reduce mid-sprint blockers and review queues before adding new commitments.")
        actions.append("Cap next sprint commitment near trailing velocity and break down 8-point stories.")
        actions.append("Assign owners to all high-priority items at sprint kickoff.")
    else:
        went_well.append(
            f"Solid sprint delivery at {completion_percent}% completion ({completed}/{committed} points)."
        )
        improve.append("Close the remaining carryover items earlier before sprint end.")
        actions.append("Review carryover work during planning and tighten review turnaround.")

    return RetroAIDraftResponse(
        went_well=went_well,
        improve=improve,
        actions=actions,
        source="fallback",
    )


def generate_retro_draft(
    db: Session,
    project_id: uuid.UUID,
    sprint: Sprint,
    previous_velocities: list[float],
) -> tuple[RetroAIDraftResponse, str | None]:
    committed = sprint.committed_points or 0
    completed = sprint.completed_points or 0
    completion_percent = compute_completion_percent(committed, completed)

    facts = {
        "name": sprint.name,
        "committed_points": committed,
        "completed_points": completed,
        "velocity": float(sprint.velocity or 0),
        "completion_percent": completion_percent,
    }
    payload = {
        "sprint_id": str(sprint.id),
        "facts": facts,
        "previous_velocities": previous_velocities,
    }
    prompt = (
        "Generate a concise Agile sprint retrospective draft from these sprint facts and previous 3 sprint velocities. "
        "Return strict JSON with keys went_well (list of 2-3 strings), improve (list of 2-3 strings), "
        "actions (list of 2-3 concrete action item strings), and source ('gemini'). "
        f"Sprint facts: {json.dumps(facts)}. Previous 3 velocities: {json.dumps(previous_velocities)}."
    )

    fallback = build_fallback_retro_draft(sprint, previous_velocities)
    service = GeminiAIService(db=db, project_id=project_id)
    result = service._call("retro-draft", payload, RetroAIDraftResponse, prompt, fallback)
    return result, service.last_error
