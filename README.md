# Customer Complaint Management

A simple full-stack Customer Complaint Management system with a JavaScript (React + Vite) frontend and a Python backend (ASGI app). It supports submitting and managing complaints and includes an AI-assisted agent component.

## Features
- Submit and list customer complaints
- AI-assisted complaint analysis / handling
- Separation between frontend (React + Vite) and backend (Python)
- Example deployment config for Railway

## Tech stack
- Frontend: React + Vite (JavaScript/JSX)
- Backend: Python ASGI application (FastAPI-style structure)
- Styling: CSS
- See `backend/requirements.txt` and `frontend/package.json` for exact dependencies.

## Repo layout
- backend/ — Python backend (app/main.py, routers, models, agent, utils)
- frontend/ — React frontend (Vite, src/, public/)
- railway.toml — deployment configuration
- .gitignore

## Prerequisites
- Node 16+ and npm (for frontend)
- Python 3.9+ and pip (for backend)
- Recommended: virtual environment for Python

## Setup & run

### Backend
1. Create and activate a virtual environment:
   ```bash
   cd backend
   python -m venv .venv
   source .venv/bin/activate    # macOS / Linux
   .venv\Scripts\activate       # Windows
   pip install -r requirements.txt
   ```
2. Configure environment variables (examples):
   - DATABASE_URL (e.g. sqlite:///./test.db or a Postgres URL)
   - OPENAI_API_KEY (if agent integrations require it)
3. Run the backend (example using uvicorn):
   ```bash
   uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
   ```
4. If your backend uses FastAPI, API docs may be available at `http://localhost:8000/docs`.

### Frontend
1. Install dependencies and run:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
2. Visit the Vite dev server (e.g. `http://localhost:5173`) and interact with the UI.

## Environment variables
Add the variables the backend expects (check `backend/app/config.py`), e.g.:
- DATABASE_URL
- SECRET_KEY (if used)
- OPENAI_API_KEY (for AI agent)

## Development notes
- Backend app modules are under `backend/app/`:
  - `routers/` exposes API routes (ai_agent, complaints)
  - `models/` contains data models and schemas
  - `agent/` contains AI/agent code (prompts, nodes, state, graph)
- Frontend sources are in `frontend/src/` with typical React app structure.

## Contributing
- Create a branch `feature/your-feature`
- Run backend and frontend locally and add unit/integration tests as needed
- Open a pull request describing your changes

## License
Specify a license (e.g. MIT) — add `LICENSE` file if desired.
