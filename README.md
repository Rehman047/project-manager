# AI Project Management System

A project-management app for teams to organize backlogs, plan sprints, review delivery, and use AI-assisted workflows.

## Prerequisites

- Python 3.11 or newer
- Node.js 18 or newer and npm
- PostgreSQL 14 or newer

## Database and environment

Create a PostgreSQL database:

```sql
CREATE DATABASE project_manager;
```

Copy `.env.example` to `.env` in the repository root and set the values:

```dotenv
DATABASE_URL=postgresql+psycopg2://postgres:YOUR_PASSWORD@localhost:5432/project_manager
JWT_SECRET=replace-with-a-long-random-secret
GEMINI_API_KEY=
GROQ_API_KEY=
GROQ_MODEL=openai/gpt-oss-120b
```

`GEMINI_API_KEY` and `GROQ_API_KEY` are optional; AI requests use the configured providers and then the deterministic local fallback. The Groq model defaults to the production model `openai/gpt-oss-120b` and can be changed with `GROQ_MODEL`.

The backend creates missing database tables automatically at startup. It does not alter or drop existing tables.

## Install dependencies

From the repository root:

```bash
python -m venv venv
source venv/bin/activate
pip install -r backend/requirements.txt
cd frontend
npm install
cd ..
```

## Run the application

Start the backend in one terminal:

```bash
source venv/bin/activate
cd backend
uvicorn main:app --reload
```

Start the frontend in another terminal:

```bash
cd frontend
npm run dev
```

Open the frontend at <http://localhost:5173>. The backend API documentation is at <http://localhost:8000/docs>.

## Demo data and accounts

Register a user from the login page, sign in, and click **Load demo data** on the dashboard. This creates three sample projects with example sprints, work items, and retrospective content.

Loading demo data also creates these teammate accounts (password for each: `Demo@1234`):

| Account | Email | Role |
| --- | --- | --- |
| Alice Demo | `demo.alice@example.com` | Admin |
| Bob Demo | `demo.bob@example.com` | Member |
| Carol Demo | `demo.carol@example.com` | Viewer |

## Main pages

- Dashboard
- My Tasks
- Backlog
- Board
- Sprints & Analytics
- Reports
- Calendar
- Sprint Retrospective
- AI Assistant
- AI Call History
- Notifications
- Profile
- Team Members
- Settings
