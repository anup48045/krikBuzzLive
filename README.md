# Krikbuzz Live

Real-time, mobile-first cricket match centre featuring live ball-by-ball updates, sequence-based WebSocket reconnect/replay, over predictions, a live leaderboard, AI-moderated Hinglish fan chat, and data-grounded match Q&A.

---

## Repository Structure

```text
krikBuzzLive/
├── frontend/          # Next.js 15 + React 19 + Tailwind CSS v4 web client (port 3000)
├── backend/           # Node.js + Express + Mongoose + ws API & simulator (port 5000)
├── ai-module/         # Python + FastAPI Hinglish moderation, commentary & Q&A (port 8000)
├── .gitignore
├── README.md
└── ARCHITECTURE.md
```

---

## Prerequisites

- **Node.js** v20+ (verified on v24.11.0) and **npm**
- **Python** 3.10+ and **pip**
- **MongoDB** (local `mongod` instance or MongoDB Atlas connection string)

---

## Environment Configuration (`.env.example`)

Copy each `.env.example` to `.env` (or `.env.local`) in its respective service directory before running.

### 1. Backend (`backend/.env.example`)

```env
NODE_ENV=development
PORT=5000
MONGODB_URI=your_mongodb_uri
JWT_SECRET=replace-with-a-long-random-secret-at-least-32-chars
JWT_EXPIRES_IN=7d
FRONTEND_URL=http://localhost:3000
AI_SERVICE_URL=http://localhost:8000
REDIS_URL=redis://localhost:6379 # Optional
SIMULATOR_INTERVAL_MS=10000
SIMULATOR_OVER_PAUSE_MS=30000
ADMIN_EMAIL=admin@krikbuzz.local
ADMIN_PASSWORD=AdminPassword123!
ADMIN_NAME=Match Admin
```

### 2. AI Module (`ai-module/.env.example`)

```env
AI_PORT=8000
LLM_PROVIDER=deterministic
LLM_API_KEY=replace-me
LLM_MODEL=model_name
# Optional for OpenAI-compatible providers such as BazaarLink:
# LLM_PROVIDER=bazaarlink
# LLM_MODEL=qwen3.7-flash
# LLM_BASE_URL=https://api.bazaarlink.ai/v1
MODERATION_MODEL=darelphilip/hinglish-toxicity-roberta
MODERATION_THRESHOLD=0.70
ENABLE_HF_MODEL=true
USE_HF_API=true
HF_TOKEN=replace-with-your-huggingface-token
```

### 3. Frontend (`frontend/.env.example`)

```env
NEXT_PUBLIC_API_URL=http://localhost:5000
NEXT_PUBLIC_WS_URL=ws://localhost:5000
```

---

## Local Setup & Running

### 1. Start the AI Module (`port 8000`)

```powershell
cd ai-module
python -m venv .venv
.\.venv\Scripts\pip install -r requirements.txt
copy .env.example .env
.\.venv\Scripts\python app/main.py
```

Verify health: `GET http://localhost:8000/health` -> `{"status":"ok"}`.

### 2. Start the Backend (`port 5000`)

```powershell
cd backend
npm install
copy .env.example .env
# Seed the admin & fan users and demo match
npm run seed:user
npm run seed:demo
# Start API + WebSocket server + Demo simulator
npm run dev
```

Verify health: `GET http://localhost:5000/api/health` -> `{"status":"ok"}`.

### 3. Start the Frontend (`port 3000`)

```powershell
cd frontend
npm install
copy .env.example .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) (or jump directly to [http://localhost:3000/match/demo](http://localhost:3000/match/demo)).

---

## Test Logins

| Role | Email | Password | Notes |
| --- | --- | --- | --- |
| **Admin** | `admin@krikbuzz.local` | `AdminPassword123!` | Seeded via `npm run seed:user` (from `backend/.env`); unlocks `/admin` simulator controls |
| **Fan** | `fan@krikbuzz.local` | `FanPassword123!` | Seeded as `Aditya` via `npm run seed:user` (or sign up via `/signup` for new `fan` accounts) |

---

## Feature Status

### P0 — Mandatory MVP

| Area | Status | Notes |
| --- | --- | --- |
| Authentication & Roles | Done | Signup/login, JWT bearer auth, `fan`/`admin` middleware |
| Match Listing & `demo` Match | Done | Always-live `demo` match seeded on startup |
| Continuous Simulator | Done | Generates deliveries continuously (`SIMULATOR_INTERVAL_MS`), handles legal/illegal balls, 2nd-innings target & innings loops |
| Score Calculation | Done | Runs, wickets, overs (`legalBalls`), run rate; wides/no-balls do not increment legal balls |
| MongoDB Persistence | Done | `User`, `Match`, `Ball`, `Prediction`, `ChatMessage` with required indexes |
| Realtime WebSocket + Replay | Done | `/ws?matchId=demo&since=N` race-safe replay-before-live + client gap recovery |
| Over Predictions | Done | `0-5`, `6-10`, `11+`, server-side lock at over start, idempotent `10 / 3 / 0` scoring |
| Live Leaderboard | Done | Ranked by points desc, exact predictions desc, earliest score achievement |
| Fan Chat & Moderation | Done | Rate limit (5 msgs / 10s), Hinglish moderation, HTTP `422` rejection, persisted history, owner edit/delete & admin clear |
| Async AI Commentary | Done | Queued after ball persistence; never blocks score delivery |
| Ask the Match | Done | Data-grounded answers from MongoDB; refuses unsupported questions |
| Mobile-First Web UI | Done | Responsive layout, Live/Reconnecting/Offline states, accessible labels & focus |

### P1 / P2 — Implemented Bonus & Planned Scale-out

| Area | Status | Notes |
| --- | --- | --- |
| Voice "Ask the Match" & Voice Chat | **Done** | Web Speech API mic input (`AskMatchPanel.js`, `ChatPanel.js`) + spoken answers (`speechSynthesis`) |
| Wicket Push Notifications | **Done** | Opt-in **Wicket Alerts** toggle in `Scoreboard.js` using Notification API + Service Worker |
| Offline PWA Scorecard | **Done** | `public/sw.js` network-first cache + `localStorage` scorecard/ball feed fallback |
| Redis Pub/Sub multi-instance fan-out | Planned | Optional G1 scale-out beyond single-instance MVP |
| AI Innings Summary (3 highlights) | Planned | Optional G2 enhancement |

---

## Running Automated Tests & Build Checks

- **Backend acceptance suite** (uses `mongodb-memory-server`):
  ```powershell
  cd backend
  npm test
  ```
- **AI module pytest suite**:
  ```powershell
  cd ai-module
  .\.venv\Scripts\python -m pytest -v
  ```
- **Frontend production build**:
  ```powershell
  cd frontend
  npm run build
  ```

---

## AI Usage Log

| Component | Purpose | Implementation & Guardrails |
| --- | --- | --- |
| **Development Assistant** | Architecture, scaffolding, UI, backend API, tests & debugging | Generated code across `frontend/`, `backend/`, and `ai-module/` with automated test and build verification |
| **Chat Moderation (`POST /moderate`)** | Filter toxic/abusive Hinglish & English chat before persistence | Normalizes leetspeak/obfuscation (`text_normalizer.py`), allows normal cricket criticism, rejects slurs/threats (`HTTP 422`), combines HuggingFace Inference API (`darelphilip/hinglish-toxicity-roberta`, 0 MB local RAM) with calibrated rules |
| **Ball Commentary (`POST /commentary`)** | Generate concise 1-line delivery commentary asynchronously | Queued via `setImmediate` (`commentaryQueue.js`) after ball persistence and WS broadcast; deterministic fact-grounded commentary in `commentary_generator.py` (0 LLM tokens, non-blocking) |
| **Ask the Match (`POST /ask`)** | Answer fan questions from persisted match data | Backend queries MongoDB (`ask-match.service.js`) for exact facts first; `ask_generator.py` uses deterministic FAQ templates first (0 LLM tokens) and LangChain LCEL LLM fallback (`bazaarlink`/`openai`/`gemini`/`groq`) with `validate_numeric_claims()` guardrails |
