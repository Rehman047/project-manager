# Additional Features Documentation

This document describes the additional features added to the AI-Powered Project Management System, including shared groundwork, API contracts, database schema additions, role enforcement, and end-to-end flows.

## Database Table Creation Note

On application startup, the FastAPI lifespan handler runs `Base.metadata.create_all(bind=engine)` after importing all models. SQLAlchemy creates missing tables only; it does not drop or alter existing tables. If the database cannot be reached, startup logs a clear database-initialization error and fails. `backend/scripts/create_tables.py` remains available for explicitly creating missing tables (`python -m scripts.create_tables` from `backend/`).

---

## Shared Groundwork: Current User & Project Role Resolution

### Purpose
Provide a canonical endpoint to fetch the currently authenticated user and a reusable frontend hook to resolve the user's project role and ownership for role-gated UI controls.

### Roles Allowed
Any authenticated user (`get_current_user`).

### UI Route
Used across project-scoped routes via `frontend/src/hooks/useProjectRole.js`.

### API Endpoints
- **`GET /api/auth/me`**
  - **Required role:** Authenticated user (`get_current_user`)
  - **Request:** None (Bearer JWT token in `Authorization` header)
  - **Response (`200 OK`, `UserResponse`):** `{ "id": "uuid", "name": "string", "email": "string", "created_at": "datetime" }`

### Tables and Columns Added
None. (`ProjectResponse` already includes `owner_id`).

### Main Flow
1. Frontend `useProjectRole()` reads `activeProject` from `useProjectStore` and `user` from `useAuthStore`.
2. When `activeProject.id` or `user.id` changes, the hook calls `GET /api/projects/{id}/members` and `GET /api/projects/{id}` in parallel.
3. The hook locates the current user's membership record to resolve `role` (`viewer`, `member`, `pm`, `admin`) and compares `project.owner_id` with `user.id` to set `isOwner`.
4. It exposes `{ role, isOwner, can(minRole), loading }`, where `can(minRole)` enforces `viewer < member < pm < admin`.

---

## Feature 1: Demo Data

### Purpose
Enable instant creation and cleanup of realistic multi-project sample datasets (healthy, overloaded, and late/blocked teams) for live demonstrations and testing.

### Roles Allowed
Any authenticated user (demo projects are created with the current user as owner and `pm`).

### UI Route
- `/` (`DashboardPage.jsx`)

### API Endpoints
- **`POST /api/demo/seed`**
  - **Required role:** Authenticated user (`get_current_user`)
  - **Request:** None
  - **Response (`200 OK`, `DemoSeedResponse`):** `{ "created": [{ "id": "uuid", "name": "string" }], "skipped": ["string"] }`
- **`DELETE /api/demo`**
  - **Required role:** Authenticated user (`get_current_user`)
  - **Request:** None
  - **Response (`200 OK`, `DemoRemoveResponse`):** `{ "removed_count": int, "removed_projects": ["string"] }`

### Tables and Columns Added
None. Populates existing `users`, `projects`, `project_members`, `sprints`, `work_items`, `comments`, `notifications`, and `retro_items`.

### Main Flow
1. User clicks **Load demo data** on `/` (or runs `python -m scripts.seed_demo <user@email.com>` from `backend/`).
2. `seed_demo_projects` ensures synthetic teammates (`demo.alice@example.com` as `admin`, `demo.bob@example.com` as `member`, `demo.carol@example.com` as `viewer`, password `Demo@1234`) exist.
3. For each of `[Demo] Healthy Team`, `[Demo] Overloaded Sprint`, and `[Demo] Late and Blocked` not already owned by the user, it creates the project, adds the owner (`pm`) and teammates, creates 3 closed sprints with historical velocities, 1 active sprint (started 8 days ago, ending in 6 days), ~8 active items, ~8-10 backlog items, 2 epics with child items via `parent_id`, labels, comments, notifications, and 3 retrospective items per category on the latest closed sprint.
4. Clicking **Remove demo data** asks for confirmation, calls `DELETE /api/demo`, deletes child records in foreign-key order (`comments`, `notifications`, `retro_items`, `ai_events`, `ai_logs`, child `work_items` before parents, `sprints`, `project_members`, `projects`), clears `activeProject` if a removed demo project was active, and removes demo users only if they belong to no remaining projects.

---

## Feature 2: AI Call History

### Purpose
Track telemetry for every AI call (live Gemini, live Groq, response cache, or offline rule-based fallback) including latency and error diagnostics without polluting the `ai_logs` response cache.

### Roles Allowed
`viewer` or higher (`require_role("viewer")`) to view history.

### UI Route
- `/ai/history` (`AIHistoryPage.jsx`), linked from the Sidebar (`AI History`) and from `/ai` (`View history`).

### API Endpoints
- **`GET /api/projects/{project_id}/ai/history`**
  - **Required role:** `viewer`
  - **Query parameters:** `feature` (optional string), `source` (optional string), `limit` (default `50`, 1-200), `offset` (default `0`)
  - **Response (`200 OK`, `AIHistoryResponse`):**
    ```json
    {
      "items": [
        {
          "id": "uuid",
          "created_at": "datetime",
          "feature": "string",
          "source": "gemini | groq | cache | fallback",
          "duration_ms": 12,
          "error": "string | null",
          "user_name": "string | null"
        }
      ],
      "total": 1,
      "stats": {
        "total": 1,
        "gemini": 0,
        "groq": 0,
        "cache": 0,
        "fallback": 1,
        "avg_duration_ms": 12.0
      }
    }
    ```

### Tables and Columns Added
- **Table `ai_events`** (`AIEvent`, inheriting `id`, `created_at`, `updated_at` from `TimestampedUUIDBase`):
  - `project_id` (`UUID`, FK `projects.id` `ON DELETE CASCADE`, not null, indexed)
  - `user_id` (`UUID`, FK `users.id` `ON DELETE SET NULL`, nullable)
  - `feature` (`String`, not null, indexed)
  - `source` (`String`, not null)
  - `duration_ms` (`Integer`, not null)
  - `error` (`Text`, nullable)

### Main Flow
1. Any AI endpoint (`create-task`, `breakdown-epic`, `plan-sprint`, `detect-risks`, `summary`, or `retro-draft`) wraps the `GeminiAIService` call with `time.perf_counter()`.
2. `GeminiAIService._call` checks the response cache first, then tries Gemini, Groq, and finally the deterministic rule-based fallback. Providers without keys are skipped. Retryable HTTP statuses and timeouts are retried up to two times (three total attempts), waiting one then two seconds; other HTTP errors are not retried. Invalid JSON or schema responses advance to the next provider.
3. On success, the source is set to `gemini` or `groq`, and the parsed response is cached. When all providers fail, `last_error` includes each provider and its status (or why it was skipped), and a warning is logged without exposing API keys.
4. After the call finishes, `record_event` persists a row to `ai_events` inside a `try/except` block with rollback so telemetry never fails the user request.
5. On `/ai/history`, the UI displays five summary stat cards (Total calls with avg ms, % Gemini, % Groq, % Cache, % Offline rules), feature/source filters, a paginated table with full error tooltips, and an empty state. Groq calls use a purple badge in the history, AI workspace, and retrospective draft views.

### Provider configuration

- `GEMINI_API_KEY` enables the primary Gemini provider.
- `GROQ_API_KEY` enables Groq fallback.
- `GROQ_MODEL` selects the Groq model and defaults to `openai/gpt-oss-120b` (listed as a production model in [Groq's model catalog](https://console.groq.com/docs/models)); it can be overridden without code changes.
- `requests` is required for provider HTTP calls.

---

## Feature 3: My Tasks

### Purpose
Give each user a cross-project personal queue of work items assigned to them, grouped by urgency and due date.

### Roles Allowed
Any authenticated user (`get_current_user`); results are scoped to projects where the user is a `ProjectMember`.

### UI Route
- `/my-tasks` (`MyTasksPage.jsx`), accessible without selecting an active project.

### API Endpoints
- **`GET /api/me/tasks`**
  - **Required role:** Authenticated user (`get_current_user`)
  - **Query parameters:** `include_done` (`bool`, default `false`)
  - **Response (`200 OK`, `list[MyTaskResponse]`):**
    ```json
    [
      {
        "id": "uuid",
        "title": "string",
        "type": "string",
        "status": "string",
        "priority": "string",
        "story_points": 3,
        "due_date": "date | null",
        "project_id": "uuid",
        "project_name": "string",
        "sprint_id": "uuid | null",
        "sprint_name": "string | null"
      }
    ]
    ```

### Tables and Columns Added
None.

### Main Flow
1. Navigating to `/my-tasks` calls `GET /api/me/tasks?include_done=false` (or `true` when **Show completed** is checked).
2. The backend joins `work_items`, `projects`, `project_members`, and outer-joins `sprints`, filtering `assignee_id == current_user.id` and sorting by `due_date ASC NULLS LAST`.
3. The frontend groups items into **Overdue** (red, excluding `done`), **Due in the next 7 days**, **Later**, and **No due date**, and renders a summary strip (`Overdue`, `Due within 7 days`, `Total tasks`).
4. Clicking a task fetches `GET /api/projects/{project_id}`, updates `useProjectStore.activeProject`, and navigates to `/board`.

---

## Feature 4: Search and Filters

### Purpose
Allow users to filter backlog items and Kanban board cards by text, assignee, priority, type, label, and overdue status without mutating underlying board state or breaking drag-and-drop.

### Roles Allowed
Any project role that can access `/backlog` or `/board` (`viewer` and above).

### UI Routes
- `/backlog` (`BacklogPage.jsx`)
- `/board` (`BoardPage.jsx`)

### API Endpoints
Frontend-only feature; uses existing `GET /api/projects/{project_id}/members` for the assignee dropdown alongside existing item/board endpoints.

### Tables and Columns Added
None.

### Main Flow
1. `useItemFilters` manages filter state (`query`, `assigneeId`, `priority`, `type`, `label`, `overdueOnly`), extracts unique sorted labels, and provides `filterItems` and `clearFilters`.
2. `FilterBar.jsx` renders the search box, dropdowns (including `Unassigned`), `Overdue only` checkbox, `Clear` button, and visible vs. total count.
3. `BacklogPage` and `BoardPage` filter rendered items at render time only; `BoardPage`'s `board` state and `handleDragEnd` remain untouched so dragging visible cards across columns continues to work with filters active.

---

## Feature 5: Project Settings

### Purpose
Provide centralized management for project metadata, AI feature toggling, member role updates, invitations, member removal, and owner-only project deletion.

### Roles Allowed
- View settings: `viewer`+
- Edit project name & description, invite/remove members: `pm`+
- Toggle `ai_enabled`, change member roles: `admin` or project `owner` (note: project creators are added with role `pm` by default, so the project owner is treated as admin-equivalent specifically for toggling `ai_enabled` and updating member roles)
- Delete project: project `owner` only

### UI Route
- `/settings` (`SettingsPage.jsx`)

### API Endpoints
- **`PUT /api/projects/{project_id}`** (updated existing endpoint)
  - **Required role:** `pm`+ for `name`/`description`; `admin` or `owner_id == current_user.id` when changing `ai_enabled` (403 otherwise)
  - **Request (`ProjectUpdate`):** `{ "name"?: "string", "description"?: "string", "ai_enabled"?: bool }`
  - **Response (`200 OK`, `ProjectResponse`):** Project object including `id`, `name`, `description`, `ai_enabled`, `owner_id`, `created_at`
- **`PUT /api/projects/{project_id}/members/{user_id}`** (new)
  - **Required role:** `admin` or project `owner` (403 otherwise); changing the owner's role returns `400`
  - **Request (`MemberRoleUpdate`):** `{ "role": "viewer" | "member" | "pm" | "admin" }`
  - **Response (`200 OK`, `ProjectMemberResponse`):** `{ "user_id": "uuid", "project_id": "uuid", "role": "string", "user_name": "string" }`

### Tables and Columns Added
None.

### Main Flow
1. `SettingsPage.jsx` loads project details, members, and `useProjectRole()`.
2. Controls are enabled or read-only/hidden based on `can('pm')`, `can('admin') || isOwner`, and `isOwner`.
3. Saving General settings or toggling AI updates `useProjectStore.activeProject`. When `ai_enabled` is `false`, all project AI endpoints return `403`.
4. Changing a member's role sends `PUT /api/projects/{project_id}/members/{user_id}` and updates the members table; removing a member calls `DELETE /api/projects/{project_id}/members/{user_id}`.
5. In the Danger zone, the project owner types the exact project name to unlock `DELETE /api/projects/{id}`, clears `activeProject`, and returns to `/`.

---

## Feature 6: Profile and Account

### Purpose
Allow users to update their display name, change their password, and delete their account safely.

### Roles Allowed
Any authenticated user (`get_current_user`).

### UI Route
- `/profile` (`ProfilePage.jsx`), linked from the user chip in `Topbar.jsx`.

### API Endpoints
- **`PUT /api/auth/me`**
  - **Required role:** Authenticated user (`get_current_user`)
  - **Request (`ProfileUpdate`):** `{ "name": "string" }`
  - **Response (`200 OK`, `UserResponse`):** `{ "id": "uuid", "name": "string", "email": "string", "created_at": "datetime" }`
- **`POST /api/auth/change-password`**
  - **Required role:** Authenticated user (`get_current_user`)
  - **Request (`ChangePasswordRequest`):** `{ "current_password": "string", "new_password": "string (min 8)" }`
  - **Response (`200 OK`):** `{ "message": "Password updated" }` (`401` if `current_password` is wrong)
- **`DELETE /api/auth/account`**
  - **Required role:** Authenticated user (`get_current_user`)
  - **Request (`DeleteAccountRequest`):** `{ "password": "string" }`
  - **Response (`200 OK`):** `{ "message": "Account deleted" }` (`401` if password is wrong; `409` `"Delete or transfer your projects first"` if the user owns any project)

### Tables and Columns Added
None.

### Main Flow
1. On `/profile`, the user edits their name (`PUT /api/auth/me`) and `useAuthStore.setUser` updates the stored user without changing the JWT token.
2. Submitting the password form sends `POST /api/auth/change-password` with `skipAuthLogout: true` so a `401` from an incorrect current password displays an error toast instead of logging the user out.
3. Submitting the Danger zone form sends `DELETE /api/auth/account`. If the user owns any projects, the server returns `409`; otherwise it sets `work_items.assignee_id` and `ai_events.user_id` to `NULL`, deletes the user's memberships, notifications, comments, and retro items, deletes the user, and the frontend logs out and navigates to `/login`.

---

## Feature 7: Sprint Retrospective

### Purpose
Provide a structured retrospective board per sprint (What went well, What to improve, Action items) with sprint delivery facts, task creation from action items, and optional AI draft suggestions.

### Roles Allowed
- View retrospective: `viewer`+
- Add retro items, generate AI draft, create backlog task from action item: `member`+
- Edit/delete retro items or toggle action item `done`: item author or `pm`+
- All writes (including AI draft) are rejected (`400`) when sprint status is `planned`.

### UI Route
- `/retro` (`RetroPage.jsx`)

### API Endpoints
- **`GET /api/projects/{project_id}/sprints/{sprint_id}/retro`** (`viewer`)
  - **Response (`200 OK`, `RetroBoardResponse`):**
    ```json
    {
      "sprint": {
        "name": "string",
        "committed_points": 25,
        "completed_points": 24,
        "velocity": 24.0,
        "completion_percent": 96.0
      },
      "went_well": ["RetroItemResponse"],
      "improve": ["RetroItemResponse"],
      "action": ["RetroItemResponse"]
    }
    ```
- **`POST /api/projects/{project_id}/sprints/{sprint_id}/retro`** (`member`, non-planned sprint)
  - **Request (`RetroItemCreate`):** `{ "category": "went_well" | "improve" | "action", "text": "string" }`
  - **Response (`201 Created`, `RetroItemResponse`)**
- **`PUT /api/projects/{project_id}/sprints/{sprint_id}/retro/{item_id}`** (`member`, author or `pm`+, non-planned sprint)
  - **Request (`RetroItemUpdate`):** `{ "text"?: "string", "done"?: bool }`
  - **Response (`200 OK`, `RetroItemResponse`)**
- **`DELETE /api/projects/{project_id}/sprints/{sprint_id}/retro/{item_id}`** (`member`, author or `pm`+, non-planned sprint)
  - **Response (`204 No Content`)**
- **`POST /api/projects/{project_id}/sprints/{sprint_id}/retro/ai-draft`** (`member`, respects `project.ai_enabled`, non-planned sprint)
  - **Response (`200 OK`, `RetroAIDraftResponse`):** `{ "went_well": ["string"], "improve": ["string"], "actions": ["string"], "source": "gemini | groq | cache | fallback" }`

### Tables and Columns Added
- **Table `retro_items`** (`RetroItem`, inheriting `id`, `created_at`, `updated_at` from `TimestampedUUIDBase`):
  - `project_id` (`UUID`, FK `projects.id` `ON DELETE CASCADE`, not null, indexed)
  - `sprint_id` (`UUID`, FK `sprints.id` `ON DELETE CASCADE`, not null, indexed)
  - `author_id` (`UUID`, FK `users.id` `ON DELETE CASCADE`, not null)
  - `category` (`String`, not null)
  - `text` (`Text`, not null)
  - `done` (`Boolean`, not null, default `false`)

### Main Flow
1. `/retro` fetches sprints, ordering closed sprints first (latest selected by default), followed by active and planned sprints.
2. Selecting a sprint loads `GET .../retro`, showing 4 sprint fact cards and the 3 category columns.
3. Members add items per column (hidden for viewers and disabled for `planned` sprints). Action items support a `done` checkbox (author or `pm`+) and a **Create task** button that calls `POST /api/projects/{project_id}/items` (`type: "task"`, `priority: "medium"`, `story_points: 1`).
4. Clicking **AI draft** calls `POST .../retro/ai-draft` (`ai/retro_service.py`), which uses `GeminiAIService._call` (cache + Gemini + Groq + rule-based fallback using completion percent and previous 3 velocities), logs an `ai_events` row with feature `"retro-draft"`, and displays suggestions with per-item **Add** buttons without auto-saving.

---

## Work Item Comments

The work item detail drawer displays comments with the author's name, creation time, and body. Project members and higher can add comments; viewers can read but not write. The author or a project manager/admin can delete a comment.

The UI uses the existing comment endpoints and response shape:

- `GET /api/projects/{project_id}/items/{item_id}/comments` (`viewer`+)
- `POST /api/projects/{project_id}/items/{item_id}/comments` (`member`+), request `{ "body": "string" }`
- `DELETE /api/projects/{project_id}/items/{item_id}/comments/{comment_id}` (comment author or `pm`/`admin`)

No schema or endpoint response changes are introduced.

## Notifications UI

The top bar fetches `GET /api/notifications/unread-count` at load and every 30 seconds. On the Notifications page, individual and bulk mark-as-read actions use `PATCH /api/notifications/{notification_id}/read` and `PATCH /api/notifications/read-all`, update the list immediately, and synchronize the shared unread count shown by the bell. Notifications with a project the user can access link to that project's backlog.

## Burndown Completion Dates

`GET /api/projects/{project_id}/sprints/{sprint_id}/burndown` keeps the existing `[{ "date": "YYYY-MM-DD", "remaining_points": int }]` response. For each date from sprint start through the earlier of today and sprint end, it subtracts story points from sprint items marked `done` whose `updated_at` date is on or before that date. Because there is no dedicated completion timestamp, `updated_at` is an approximation of the completion date.

## Epic Progress

Backlog epic rows and the work item detail drawer show a progress bar based on child work items (`parent_id` equals the epic ID). Progress is completed child story points divided by all child story points, with the text `X of Y points done (N items)`. An epic with no children displays `No child items`.

## Reports Page

`/reports` is linked from the Sidebar and is available to viewers. It uses existing project item, sprint, and member endpoints to render:

- grouped committed-points and velocity bars per sprint;
- an item-status donut chart;
- item counts by priority and type;
- open story points per member, sorted alphabetically without ranking or scoring members.

**Export CSV** downloads every project work item with title, type, status, priority, assignee, points, due date, and sprint. CSV generation is client-side.

## Calendar Page

`/calendar` is linked from the Sidebar and is available to viewers. The month grid is implemented without a calendar library and includes previous/next month navigation, a highlighted current date, due-date work item chips colored by priority, `+N more` overflow, and sprint start/end markers. Clicking a due-date chip opens the existing work item detail drawer. The shared `FilterBar` filters calendar work items.
