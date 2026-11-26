from datetime import date, timedelta
import uuid

from sqlalchemy.orm import Session

from models.ai_event import AIEvent
from models.ai_log import AILog
from models.comment import Comment
from models.notification import Notification
from models.project import Project
from models.project_member import ProjectMember
from models.retro_item import RetroItem
from models.sprint import Sprint
from models.user import User
from models.work_item import WorkItem
from services.auth_service import get_password_hash


DEMO_PROJECT_NAMES = [
    "[Demo] Healthy Team",
    "[Demo] Overloaded Sprint",
    "[Demo] Late and Blocked",
]

DEMO_USERS_SPEC = [
    ("Alice Demo", "demo.alice@example.com", "admin"),
    ("Bob Demo", "demo.bob@example.com", "member"),
    ("Carol Demo", "demo.carol@example.com", "viewer"),
]

DEMO_PASSWORD = "Demo@1234"


def _get_or_create_demo_users(db: Session) -> dict[str, tuple[User, str]]:
    users_by_email: dict[str, tuple[User, str]] = {}
    for name, email, role in DEMO_USERS_SPEC:
        user = db.query(User).filter(User.email == email).first()
        if user is None:
            user = User(
                name=name,
                email=email,
                hashed_password=get_password_hash(DEMO_PASSWORD),
            )
            db.add(user)
            db.flush()
        users_by_email[email] = (user, role)
    return users_by_email


def _add_sprint_items(
    db: Session,
    project_id: uuid.UUID,
    sprint_id: uuid.UUID,
    points_list: list[int],
    assignees: list[uuid.UUID | None],
    prefix: str,
    labels_pool: list[list[str]],
) -> None:
    for idx, pts in enumerate(points_list):
        assignee = assignees[idx % len(assignees)] if assignees else None
        item = WorkItem(
            project_id=project_id,
            sprint_id=sprint_id,
            type="story" if idx % 2 == 0 else "task",
            title=f"{prefix}: deliverable {idx + 1}",
            description=f"Completed item {idx + 1} for {prefix}.",
            status="done",
            priority="medium" if idx % 2 == 0 else "high",
            assignee_id=assignee,
            story_points=pts,
            board_order=idx,
            labels=labels_pool[idx % len(labels_pool)],
        )
        db.add(item)


def _seed_closed_sprints(
    db: Session,
    project_id: uuid.UUID,
    specs: list[tuple[str, int, int, list[int], int]],
    assignees: list[uuid.UUID | None],
    labels_pool: list[list[str]],
) -> list[Sprint]:
    today = date.today()
    sprints: list[Sprint] = []
    for index, (name, committed, completed, item_points, days_ago_end) in enumerate(specs):
        end_d = today - timedelta(days=days_ago_end)
        start_d = end_d - timedelta(days=13)
        sprint = Sprint(
            project_id=project_id,
            name=name,
            goal=f"Deliver {name} milestones",
            start_date=start_d,
            end_date=end_d,
            status="closed",
            committed_points=committed,
            completed_points=completed,
            velocity=float(completed),
        )
        db.add(sprint)
        db.flush()
        _add_sprint_items(db, project_id, sprint.id, item_points, assignees, name, labels_pool)
        sprints.append(sprint)
    return sprints


def _seed_retro_items(
    db: Session,
    project_id: uuid.UUID,
    sprint_id: uuid.UUID,
    authors: list[uuid.UUID],
    content: dict[str, list],
) -> None:
    for idx, text in enumerate(content.get("went_well", [])):
        db.add(
            RetroItem(
                project_id=project_id,
                sprint_id=sprint_id,
                author_id=authors[idx % len(authors)],
                category="went_well",
                text=text,
                done=False,
            )
        )
    for idx, text in enumerate(content.get("improve", [])):
        db.add(
            RetroItem(
                project_id=project_id,
                sprint_id=sprint_id,
                author_id=authors[(idx + 1) % len(authors)],
                category="improve",
                text=text,
                done=False,
            )
        )
    for idx, (text, done) in enumerate(content.get("action", [])):
        db.add(
            RetroItem(
                project_id=project_id,
                sprint_id=sprint_id,
                author_id=authors[(idx + 2) % len(authors)],
                category="action",
                text=text,
                done=done,
            )
        )


def _seed_project_healthy(
    db: Session,
    project: Project,
    owner: User,
    alice: User,
    bob: User,
    carol: User,
) -> None:
    today = date.today()
    labels_pool = [["backend", "api"], ["frontend", "ui"], ["infra"], ["qa", "tests"]]

    closed_sprints = _seed_closed_sprints(
        db,
        project.id,
        [
            ("Sprint 1", 22, 21, [5, 5, 3, 5, 3], 37),
            ("Sprint 2", 24, 23, [8, 5, 5, 3, 2], 23),
            ("Sprint 3", 25, 24, [8, 5, 5, 3, 3], 9),
        ],
        [owner.id, alice.id, bob.id],
        labels_pool,
    )
    _seed_retro_items(
        db,
        project.id,
        closed_sprints[-1].id,
        [owner.id, alice.id, bob.id],
        {
            "went_well": [
                "Delivered 24 of 25 committed story points with zero post-release regressions.",
                "Fast PR review turnaround kept work flowing smoothly across backend and UI.",
                "Early API contract alignment prevented integration surprises.",
            ],
            "improve": [
                "Split 8-point stories earlier during backlog refinement.",
                "Add test fixtures alongside schema changes rather than at sprint end.",
                "Keep acceptance criteria crisp on small polish tasks.",
            ],
            "action": [
                ("Document API rate limits and onboarding checklist", True),
                ("Automate Playwright smoke suite on every pull request", False),
                ("Review backlog story sizes before Sprint 4 kickoff", False),
            ],
        },
    )

    active = Sprint(
        project_id=project.id,
        name="Sprint 4 (Active)",
        goal="Ship customer onboarding and reporting polish",
        start_date=today - timedelta(days=8),
        end_date=today + timedelta(days=6),
        status="active",
        committed_points=23,
        completed_points=6,
        velocity=0.0,
    )
    db.add(active)
    db.flush()

    # 2 epics in backlog
    epic1 = WorkItem(
        project_id=project.id,
        type="epic",
        title="Onboarding Experience Revamp",
        description="Streamline workspace setup for new teams.",
        status="in_progress",
        priority="high",
        assignee_id=alice.id,
        story_points=8,
        due_date=today + timedelta(days=14),
        board_order=0,
        labels=["onboarding", "epic"],
    )
    epic2 = WorkItem(
        project_id=project.id,
        type="epic",
        title="Automated QA Pipeline",
        description="Improve integration coverage and CI checks.",
        status="todo",
        priority="medium",
        assignee_id=bob.id,
        story_points=8,
        due_date=today + timedelta(days=20),
        board_order=1,
        labels=["qa", "epic"],
    )
    db.add_all([epic1, epic2])
    db.flush()

    active_specs = [
        ("story", "Welcome checklist banner", "done", "medium", owner.id, 3, today - timedelta(days=1), epic1.id, ["frontend", "onboarding"]),
        ("task", "Add project templates API", "done", "medium", alice.id, 3, today + timedelta(days=1), epic1.id, ["backend", "api"]),
        ("story", "Interactive role selector", "review", "high", bob.id, 3, today + timedelta(days=2), epic1.id, ["frontend", "ui"]),
        ("task", "Guided empty-state cards", "review", "medium", owner.id, 2, today + timedelta(days=3), epic1.id, ["frontend"]),
        ("task", "Set up Playwright smoke suite", "in_progress", "medium", bob.id, 3, today + timedelta(days=4), epic2.id, ["qa"]),
        ("bug", "Fix invite modal focus trap", "in_progress", "high", alice.id, 2, today + timedelta(days=2), None, ["bugfix", "ui"]),
        ("task", "Document API rate limits", "todo", "low", owner.id, 2, today + timedelta(days=5), None, ["docs"]),
        ("story", "Notification digest preferences", "todo", "medium", alice.id, 5, today + timedelta(days=6), None, ["backend", "notifications"]),
    ]
    active_items: list[WorkItem] = []
    for idx, (kind, title, status, prio, assignee, pts, due, parent, lbls) in enumerate(active_specs):
        item = WorkItem(
            project_id=project.id,
            sprint_id=active.id,
            type=kind,
            title=title,
            description=f"{title} for healthy sprint delivery.",
            status=status,
            priority=prio,
            assignee_id=assignee,
            story_points=pts,
            due_date=due,
            parent_id=parent,
            board_order=idx,
            labels=lbls,
        )
        db.add(item)
        active_items.append(item)

    backlog_specs = [
        ("task", "Add regression fixture for sprint close", "todo", "medium", bob.id, 3, today + timedelta(days=12), epic2.id, ["qa"]),
        ("task", "Parallelize backend test runner", "todo", "low", alice.id, 3, today + timedelta(days=15), epic2.id, ["ci", "qa"]),
        ("bug", "Verify flaky webhook retry test", "todo", "medium", owner.id, 2, today + timedelta(days=10), epic2.id, ["qa", "bugfix"]),
        ("story", "Team keyboard shortcuts cheatsheet", "todo", "low", None, 2, None, None, ["ui"]),
        ("task", "Audit PostgreSQL query indexes", "todo", "medium", alice.id, 5, today + timedelta(days=18), None, ["database"]),
        ("task", "Improve empty chart tooltips", "todo", "low", bob.id, 1, None, None, ["frontend"]),
        ("story", "CSV export formatting presets", "todo", "medium", owner.id, 3, today + timedelta(days=21), None, ["reports"]),
        ("task", "Update dependency security pins", "todo", "medium", None, 2, None, None, ["security"]),
    ]
    backlog_items: list[WorkItem] = []
    for idx, (kind, title, status, prio, assignee, pts, due, parent, lbls) in enumerate(backlog_specs):
        item = WorkItem(
            project_id=project.id,
            type=kind,
            title=title,
            description=f"Planned backlog item: {title}.",
            status=status,
            priority=prio,
            assignee_id=assignee,
            story_points=pts,
            due_date=due,
            parent_id=parent,
            board_order=idx + 2,
            labels=lbls,
        )
        db.add(item)
        backlog_items.append(item)

    db.flush()
    db.add_all([
        Comment(work_item_id=active_items[2].id, author_id=alice.id, body="UI looks clean; ready for final review."),
        Comment(work_item_id=active_items[0].id, author_id=owner.id, body="Verified with new workspace accounts."),
        Comment(work_item_id=active_items[4].id, author_id=bob.id, body="Running headless Chromium checks now."),
    ])
    db.add(
        Notification(
            user_id=owner.id,
            project_id=project.id,
            type="assignment",
            message=f"You have active tasks in {project.name}",
            reference_id=active_items[3].id,
        )
    )


def _seed_project_overloaded(
    db: Session,
    project: Project,
    owner: User,
    alice: User,
    bob: User,
    carol: User,
) -> None:
    today = date.today()
    labels_pool = [["core", "backend"], ["frontend"], ["migrations"], ["performance"]]

    closed_sprints = _seed_closed_sprints(
        db,
        project.id,
        [
            ("Sprint 1", 16, 14, [5, 3, 3, 3], 37),
            ("Sprint 2", 15, 12, [5, 3, 2, 2], 23),
            ("Sprint 3", 16, 13, [5, 5, 3], 9),
        ],
        [bob.id, alice.id, owner.id],
        labels_pool,
    )
    _seed_retro_items(
        db,
        project.id,
        closed_sprints[-1].id,
        [bob.id, alice.id, owner.id],
        {
            "went_well": [
                "Core payment webhook retries stabilized in staging.",
                "Pair debugging cleared the tax rounding bug quickly.",
                "Daily async stand-up notes kept stakeholders informed.",
            ],
            "improve": [
                "Overcommitted compared to our 13-point trailing velocity.",
                "Too many parallel billing tasks assigned to a single engineer.",
                "Several stories lacked clear breakdown before starting.",
            ],
            "action": [
                ("Cap sprint commitments to 14 story points until team capacity grows", False),
                ("Rebalance invoice PDF and metering tasks across team members", False),
                ("Break down 8-point billing stories into smaller deliverables", True),
            ],
        },
    )

    active = Sprint(
        project_id=project.id,
        name="Sprint 4 (Overcommitted)",
        goal="Deliver full billing & analytics rewrite in one sprint",
        start_date=today - timedelta(days=8),
        end_date=today + timedelta(days=6),
        status="active",
        committed_points=42,
        completed_points=3,
        velocity=0.0,
    )
    db.add(active)
    db.flush()

    epic1 = WorkItem(
        project_id=project.id,
        type="epic",
        title="Billing Engine v2",
        description="Multi-currency invoicing and tax rules.",
        status="in_progress",
        priority="urgent",
        assignee_id=bob.id,
        story_points=8,
        due_date=today + timedelta(days=6),
        board_order=0,
        labels=["billing", "epic"],
    )
    epic2 = WorkItem(
        project_id=project.id,
        type="epic",
        title="Enterprise SSO Integration",
        description="SAML 2.0 and SCIM provisioning.",
        status="todo",
        priority="high",
        assignee_id=alice.id,
        story_points=8,
        due_date=today + timedelta(days=14),
        board_order=1,
        labels=["auth", "epic"],
    )
    db.add_all([epic1, epic2])
    db.flush()

    # Most items piled onto Bob (6 of 8 active items, huge story points)
    active_specs = [
        ("story", "Stripe webhook idempotency layer", "done", "high", bob.id, 3, today - timedelta(days=2), epic1.id, ["billing", "backend"]),
        ("story", "Invoice PDF rendering service", "in_progress", "urgent", bob.id, 8, today + timedelta(days=2), epic1.id, ["billing"]),
        ("task", "Proration calculation engine", "in_progress", "high", bob.id, 8, today + timedelta(days=3), epic1.id, ["billing", "math"]),
        ("bug", "Fix rounding drift on EUR taxes", "review", "urgent", bob.id, 5, today + timedelta(days=1), epic1.id, ["bugfix", "billing"]),
        ("task", "Ledger reconciliation batch job", "todo", "high", bob.id, 5, today + timedelta(days=4), None, ["backend"]),
        ("story", "Usage-based metering collector", "todo", "high", bob.id, 5, today + timedelta(days=5), None, ["telemetry"]),
        ("task", "Customer billing portal table", "review", "medium", owner.id, 5, today + timedelta(days=3), None, ["frontend"]),
        ("task", "Verify webhook signature rotation", "todo", "medium", alice.id, 3, today + timedelta(days=5), None, ["security"]),
    ]
    active_items: list[WorkItem] = []
    for idx, (kind, title, status, prio, assignee, pts, due, parent, lbls) in enumerate(active_specs):
        item = WorkItem(
            project_id=project.id,
            sprint_id=active.id,
            type=kind,
            title=title,
            description=f"High-scope commitment: {title}.",
            status=status,
            priority=prio,
            assignee_id=assignee,
            story_points=pts,
            due_date=due,
            parent_id=parent,
            board_order=idx,
            labels=lbls,
        )
        db.add(item)
        active_items.append(item)

    backlog_specs = [
        ("story", "SAML metadata XML parser", "todo", "high", alice.id, 5, today + timedelta(days=9), epic2.id, ["auth"]),
        ("task", "SCIM user sync endpoint", "todo", "high", owner.id, 5, today + timedelta(days=11), epic2.id, ["auth", "api"]),
        ("task", "IdP certificate rotation alert", "todo", "medium", bob.id, 3, today + timedelta(days=16), epic2.id, ["auth"]),
        ("task", "SSO login audit log view", "todo", "medium", owner.id, 3, None, epic2.id, ["auth", "ui"]),
        ("bug", "Memory spike in CSV export worker", "todo", "high", owner.id, 5, today + timedelta(days=4), None, ["performance"]),
        ("task", "Database connection pool tuning", "todo", "medium", None, 3, None, None, ["infra"]),
        ("story", "Tenant quota warning banner", "todo", "low", alice.id, 2, None, None, ["frontend"]),
        ("task", "Archive stale sandbox tenants", "todo", "low", None, 2, None, None, ["ops"]),
    ]
    for idx, (kind, title, status, prio, assignee, pts, due, parent, lbls) in enumerate(backlog_specs):
        db.add(
            WorkItem(
                project_id=project.id,
                type=kind,
                title=title,
                description=f"Backlog scope: {title}.",
                status=status,
                priority=prio,
                assignee_id=assignee,
                story_points=pts,
                due_date=due,
                parent_id=parent,
                board_order=idx + 2,
                labels=lbls,
            )
        )

    db.flush()
    db.add_all([
        Comment(work_item_id=active_items[1].id, author_id=bob.id, body="Blocked waiting on template fonts; too many parallel tasks."),
        Comment(work_item_id=active_items[6].id, author_id=owner.id, body="Ready for QA once backend tax rounding lands."),
    ])
    db.add(
        Notification(
            user_id=owner.id,
            project_id=project.id,
            type="assignment",
            message=f"Sprint overload alert: check assignments in {project.name}",
            reference_id=active_items[6].id,
        )
    )


def _seed_project_late_and_blocked(
    db: Session,
    project: Project,
    owner: User,
    alice: User,
    bob: User,
    carol: User,
) -> None:
    today = date.today()
    labels_pool = [["blocker", "backend"], ["security", "urgent"], ["ui"], ["ops"]]

    closed_sprints = _seed_closed_sprints(
        db,
        project.id,
        [
            ("Sprint 1", 20, 18, [5, 5, 5, 3], 37),
            ("Sprint 2", 20, 15, [5, 5, 3, 2], 23),
            ("Sprint 3", 18, 10, [5, 3, 2], 9),
        ],
        [owner.id, alice.id, bob.id],
        labels_pool,
    )
    _seed_retro_items(
        db,
        project.id,
        closed_sprints[-1].id,
        [owner.id, alice.id, bob.id],
        {
            "went_well": [
                "Incident escalation matrix documentation was completed on time.",
                "Team flagged security risks early during code review.",
                "Hotfix rollback tests prevented a bad production deploy.",
            ],
            "improve": [
                "Velocity dropped from 18 to 10 points due to unowned blockers.",
                "High-priority items sat in review without assigned owners.",
                "Due dates slipped without early escalation.",
            ],
            "action": [
                ("Assign explicit owners to every urgent and high-priority ticket", False),
                ("Triage items sitting in Review longer than 24 hours at stand-up", False),
                ("Publish rollback runbook before merging auth token changes", True),
            ],
        },
    )

    active = Sprint(
        project_id=project.id,
        name="Sprint 4 (At Risk)",
        goal="Resolve production blockers and ship release candidate",
        start_date=today - timedelta(days=8),
        end_date=today + timedelta(days=6),
        status="active",
        committed_points=34,
        completed_points=2,
        velocity=0.0,
    )
    db.add(active)
    db.flush()

    epic1 = WorkItem(
        project_id=project.id,
        type="epic",
        title="Zero-Downtime Auth Migration",
        description="Rotate legacy session tokens safely.",
        status="in_progress",
        priority="urgent",
        assignee_id=None,
        story_points=8,
        due_date=today - timedelta(days=1),
        board_order=0,
        labels=["security", "epic"],
    )
    epic2 = WorkItem(
        project_id=project.id,
        type="epic",
        title="Mobile Offline Sync",
        description="Conflict resolution for offline task edits.",
        status="todo",
        priority="high",
        assignee_id=owner.id,
        story_points=8,
        due_date=today + timedelta(days=10),
        board_order=1,
        labels=["mobile", "epic"],
    )
    db.add_all([epic1, epic2])
    db.flush()

    active_specs = [
        ("bug", "Production token refresh race condition", "review", "urgent", None, 8, today - timedelta(days=3), epic1.id, ["security", "blocker"]),
        ("story", "Dual-write session store adapter", "review", "urgent", owner.id, 5, today - timedelta(days=2), epic1.id, ["auth", "backend"]),
        ("task", "Backfill legacy user salt hashes", "in_progress", "high", None, 8, today - timedelta(days=1), epic1.id, ["migration"]),
        ("bug", "Stale cache served after role downgrade", "review", "high", alice.id, 3, today + timedelta(days=1), epic1.id, ["security", "bugfix"]),
        ("task", "Deploy rollback runbook & alerts", "todo", "urgent", None, 3, today + timedelta(days=1), None, ["ops", "blocker"]),
        ("task", "Fix mobile sync queue retry backoff", "in_progress", "high", owner.id, 3, today + timedelta(days=2), epic2.id, ["mobile"]),
        ("task", "Document incident escalation matrix", "done", "low", bob.id, 2, today - timedelta(days=4), None, ["docs"]),
        ("bug", "Kanban card drag flicker on Safari", "todo", "medium", bob.id, 2, today + timedelta(days=5), None, ["frontend"]),
    ]
    active_items: list[WorkItem] = []
    for idx, (kind, title, status, prio, assignee, pts, due, parent, lbls) in enumerate(active_specs):
        item = WorkItem(
            project_id=project.id,
            sprint_id=active.id,
            type=kind,
            title=title,
            description=f"Risk item: {title}.",
            status=status,
            priority=prio,
            assignee_id=assignee,
            story_points=pts,
            due_date=due,
            parent_id=parent,
            board_order=idx,
            labels=lbls,
        )
        db.add(item)
        active_items.append(item)

    backlog_specs = [
        ("story", "Conflict merge UI modal", "todo", "high", owner.id, 5, today + timedelta(days=8), epic2.id, ["mobile", "ui"]),
        ("task", "IndexedDB queue compaction", "todo", "medium", bob.id, 3, today + timedelta(days=12), epic2.id, ["mobile"]),
        ("task", "Offline delta compression benchmark", "todo", "low", None, 3, None, epic2.id, ["performance"]),
        ("bug", "Hotfix missing CORS header on 502", "todo", "urgent", None, 5, today - timedelta(days=1), None, ["ops", "blocker"]),
        ("task", "Audit third-party OAuth scopes", "todo", "high", None, 5, today + timedelta(days=2), None, ["security"]),
        ("story", "Read-only maintenance mode banner", "todo", "medium", owner.id, 2, today + timedelta(days=15), None, ["frontend"]),
        ("task", "Add DB deadlock retry helper", "todo", "high", alice.id, 3, today + timedelta(days=6), None, ["database"]),
        ("task", "Clean up deprecated v1 endpoints", "todo", "low", None, 2, None, None, ["tech-debt"]),
    ]
    for idx, (kind, title, status, prio, assignee, pts, due, parent, lbls) in enumerate(backlog_specs):
        db.add(
            WorkItem(
                project_id=project.id,
                type=kind,
                title=title,
                description=f"Backlog risk item: {title}.",
                status=status,
                priority=prio,
                assignee_id=assignee,
                story_points=pts,
                due_date=due,
                parent_id=parent,
                board_order=idx + 2,
                labels=lbls,
            )
        )

    db.flush()
    db.add_all([
        Comment(work_item_id=active_items[0].id, author_id=alice.id, body="Needs an assigned owner immediately — sitting in review for 3 days."),
        Comment(work_item_id=active_items[1].id, author_id=owner.id, body="Waiting on security sign-off before merge."),
        Comment(work_item_id=active_items[4].id, author_id=bob.id, body="Cannot deploy release candidate without rollback checklist."),
    ])
    db.add(
        Notification(
            user_id=owner.id,
            project_id=project.id,
            type="risk_alert",
            message=f"Overdue items need attention in {project.name}",
            reference_id=active_items[1].id,
        )
    )


def seed_demo_projects(db: Session, owner: User) -> tuple[list[Project], list[str]]:
    users_by_email = _get_or_create_demo_users(db)
    alice = users_by_email["demo.alice@example.com"][0]
    bob = users_by_email["demo.bob@example.com"][0]
    carol = users_by_email["demo.carol@example.com"][0]

    existing = {
        p.name
        for p in db.query(Project)
        .filter(Project.owner_id == owner.id, Project.name.in_(DEMO_PROJECT_NAMES))
        .all()
    }

    seeders = [
        ("[Demo] Healthy Team", "Balanced velocity and steady sprint execution.", _seed_project_healthy),
        ("[Demo] Overloaded Sprint", "Overcommitted sprint with uneven team workload.", _seed_project_overloaded),
        ("[Demo] Late and Blocked", "Declining velocity with overdue and unassigned blockers.", _seed_project_late_and_blocked),
    ]

    created: list[Project] = []
    skipped: list[str] = []

    for name, description, seeder in seeders:
        if name in existing:
            skipped.append(name)
            continue

        project = Project(name=name, description=description, owner_id=owner.id, ai_enabled=True)
        db.add(project)
        db.flush()

        db.add(ProjectMember(project_id=project.id, user_id=owner.id, role="pm"))
        for demo_user, role in users_by_email.values():
            if demo_user.id != owner.id:
                db.add(ProjectMember(project_id=project.id, user_id=demo_user.id, role=role))
        db.flush()

        seeder(db, project, owner, alice, bob, carol)
        created.append(project)

    db.commit()
    for project in created:
        db.refresh(project)
    return created, skipped


def remove_demo_projects(db: Session, owner: User) -> list[str]:
    demo_projects = (
        db.query(Project)
        .filter(Project.owner_id == owner.id, Project.name.in_(DEMO_PROJECT_NAMES))
        .all()
    )
    removed_names = [p.name for p in demo_projects]
    project_ids = [p.id for p in demo_projects]

    if project_ids:
        item_ids = [
            row[0]
            for row in db.query(WorkItem.id).filter(WorkItem.project_id.in_(project_ids)).all()
        ]
        if item_ids:
            db.query(Comment).filter(Comment.work_item_id.in_(item_ids)).delete(synchronize_session=False)

        db.query(Notification).filter(Notification.project_id.in_(project_ids)).delete(synchronize_session=False)
        db.query(RetroItem).filter(RetroItem.project_id.in_(project_ids)).delete(synchronize_session=False)
        db.query(AIEvent).filter(AIEvent.project_id.in_(project_ids)).delete(synchronize_session=False)
        db.query(AILog).filter(AILog.project_id.in_(project_ids)).delete(synchronize_session=False)

        # Delete child items before parent items to respect self-referential FK
        db.query(WorkItem).filter(
            WorkItem.project_id.in_(project_ids), WorkItem.parent_id.isnot(None)
        ).delete(synchronize_session=False)
        db.query(WorkItem).filter(WorkItem.project_id.in_(project_ids)).delete(synchronize_session=False)

        db.query(Sprint).filter(Sprint.project_id.in_(project_ids)).delete(synchronize_session=False)
        db.query(ProjectMember).filter(ProjectMember.project_id.in_(project_ids)).delete(synchronize_session=False)
        db.query(Project).filter(Project.id.in_(project_ids)).delete(synchronize_session=False)

    demo_emails = [email for _, email, _ in DEMO_USERS_SPEC]
    demo_users = db.query(User).filter(User.email.in_(demo_emails)).all()
    for demo_user in demo_users:
        other_memberships = (
            db.query(ProjectMember).filter(ProjectMember.user_id == demo_user.id).count()
        )
        owned_projects = (
            db.query(Project).filter(Project.owner_id == demo_user.id).count()
        )
        if other_memberships == 0 and owned_projects == 0:
            db.query(WorkItem).filter(WorkItem.assignee_id == demo_user.id).update(
                {WorkItem.assignee_id: None}, synchronize_session=False
            )
            db.query(Comment).filter(Comment.author_id == demo_user.id).delete(synchronize_session=False)
            db.query(RetroItem).filter(RetroItem.author_id == demo_user.id).delete(synchronize_session=False)
            db.query(Notification).filter(Notification.user_id == demo_user.id).delete(synchronize_session=False)
            db.delete(demo_user)

    db.commit()
    return removed_names
