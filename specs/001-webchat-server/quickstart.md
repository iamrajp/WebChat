# Quickstart: WebChat Server

**Branch**: `001-webchat-server` | **Date**: 2026-04-07

---

## Prerequisites

- Python 3.11+
- Node.js 20+
- PostgreSQL 15+
- Git

---

## Project Structure

```
WebChat/
├── backend/       # Python FastAPI server
├── frontend/      # React TypeScript application
└── specs/         # Feature specifications (this directory)
```

---

## Backend Setup

### 1. Create virtual environment

```bash
cd backend
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
```

### 2. Configure environment

Copy the example env file and fill in your values:

```bash
cp .env.example .env
```

Required variables:

```env
DATABASE_URL=postgresql+asyncpg://user:password@localhost:5432/webchat
SECRET_KEY=your-secret-key-min-32-chars
ACCESS_TOKEN_EXPIRE_MINUTES=15
REFRESH_TOKEN_EXPIRE_DAYS=30
CORS_ORIGINS=http://localhost:5173
```

### 3. Create database and run migrations

```bash
createdb webchat
alembic upgrade head
```

### 4. Start the backend server

```bash
uvicorn src.main:app --reload --port 8000
```

API is available at `http://localhost:8000`  
Interactive docs at `http://localhost:8000/docs`

---

## Frontend Setup

### 1. Install dependencies

```bash
cd frontend
npm install
```

### 2. Configure environment

```bash
cp .env.example .env
```

Required variables:

```env
VITE_API_BASE_URL=http://localhost:8000/api/v1
VITE_WS_URL=http://localhost:8000
```

### 3. Start the development server

```bash
npm run dev
```

App is available at `http://localhost:5173`

---

## Running Tests

### Backend

```bash
cd backend
pytest                            # all tests
pytest tests/unit/                # unit tests only
pytest tests/integration/         # integration tests (requires running DB)
```

### Frontend

```bash
cd frontend
npm test                          # unit tests
npm run test:e2e                  # end-to-end tests (requires running backend)
```

---

## STUN/TURN Configuration (WebRTC)

For development, public STUN servers are used automatically. No configuration needed.

For production, set TURN server credentials in the backend environment:

```env
TURN_URLS=turn:your-turn-server.com:3478
TURN_USERNAME=username
TURN_CREDENTIAL=credential
```

---

## Key Ports

| Service | Default Port |
|---------|-------------|
| Backend API + WebSocket | 8000 |
| Frontend dev server | 5173 |
| PostgreSQL | 5432 |

---

## First Steps After Setup

1. Open `http://localhost:5173` and register an account
2. Open a second browser window (or incognito) and register another account
3. Search for the first user by username and start a chat session
4. Send text messages, then try initiating an audio or video call
