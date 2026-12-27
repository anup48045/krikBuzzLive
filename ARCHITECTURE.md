# Krikbuzz Live — System Architecture

## 1. High-Level Overview

```text
┌──────────────────────────────────────────────────────────┐
│            Mobile / Desktop Browser Client               │
│          Next.js 15 + React 19 + Tailwind CSS            │
└───────────────┬──────────────────────────┬───────────────┘
                │ HTTP/REST                │ WebSocket (/ws?matchId=demo&since=N)
                ▼                          ▼
┌──────────────────────────────────────────────────────────┐
│              Node.js + Express + ws Server               │
│  Auth | Matches | Balls | Predictions | Chat | Ask       │
│  Admin | Score Service | Rate Limiter | WS Replay Hub    │
└───────┬───────────────────┬──────────────────┬───────────┘
        │                   │                  │ HTTP
        ▼                   ▼                  ▼
┌───────────────┐   ┌───────────────┐   ┌──────────────────┐
│   MongoDB     │   │ Demo Simulator│   │ Python FastAPI   │
│   Mongoose    │   │               │   │   AI Module      │
│ Users, Match, │   │ Generates     │   │ /moderate        │
│ Ball, Pred,   │   │ deliveries    │   │ /commentary      │
│ ChatMessage   │   │ (configurable)│   │ /ask (LangChain) │
└───────────────┘   └───────────────┘   └──────────────────┘
```

---

## 2. Core Architectural Principles

1. **Backend Owns Truth**: Scores, legal-ball counts, user roles, prediction locks, scoring points, and Ask Match facts are always computed and enforced server-side.
2. **Persist Before Publish**: Every delivery is assigned an atomic sequence number (`Match.findOneAndUpdate(..., { $inc: { nextSeq: 1 } })`) and persisted to MongoDB before being broadcast over WebSockets.
3. **AI Off the Critical Path**: Ball commentary runs asynchronously after the `ball` event is already broadcast. If the AI service is slow or offline, live scores and balls are never delayed.
4. **Sequence-Based Reliability**: Every ball has a strictly increasing per-match integer `seq`. Both REST replay (`GET /api/matches/:id/balls?since=N`) and WebSocket reconnect (`/ws?matchId=demo&since=N`) use `seq` to recover missed deliveries.

---

## 3. Data Model (MongoDB / Mongoose)

- **`User`** (`backend/src/models/User.js`): `name`, `email` (unique, lowercase), `passwordHash` (`select: false`), `role` (`"fan" | "admin"`, public signup always sets `"fan"`).
- **`Match`** (`backend/src/models/Match.js`): `matchKey` (unique, `"demo"`), `title`, `teamA`, `teamB`, `status` (`"live" | "completed" | "upcoming"`), `currentInnings`, `battingTeam`, `bowlingTeam`, `target` (`Number | null`), `currentScore`, `nextSeq` (atomic counter), `activeInningsStartSeq`, `matchCycleStartSeq`.
- **`Ball`** (`backend/src/models/Ball.js`): `matchId`, `seq`, `innings`, `over` (0-based), `ballInOver`, `batterName`, `bowlerName`, `runs { batter, extras, total }`, `extras { type, runs }`, `isWicket`, `wicketType`, `isLegalDelivery`, `commentary`.
  - Indexes: `{ matchId: 1, seq: 1 }` (unique), `{ matchId: 1, innings: 1, seq: 1 }`, `{ matchId: 1, innings: 1, over: 1 }`.
- **`Prediction`** (`backend/src/models/Prediction.js`): `matchId`, `userId`, `innings`, `over`, `bucket` (`"0-5" | "6-10" | "11+"`), `status` (`"pending" | "scored"`), `actualRuns`, `points` (`10 | 3 | 0`).
  - Indexes: `{ matchId: 1, userId: 1, innings: 1, over: 1 }` (unique), `{ matchId: 1, points: -1 }`.
- **`ChatMessage`** (`backend/src/models/ChatMessage.js`): `matchId`, `userId`, `userName`, `text`, `moderation { status, model, labels, scores }`, `createdAt`, `editedAt`.
  - Index: `{ matchId: 1, createdAt: -1 }`.

---

## 4. WebSocket Replay-Before-Live Protocol

To prevent losing events between querying MongoDB for missed balls and subscribing to live broadcasts (`backend/src/websocket/replay.js` & `eventPublisher.js`):

1. Client connects to `/ws?matchId=<id>&since=<lastSeq>`.
2. Server registers the socket session with `buffering = true` and a per-session `buffer = []`.
3. Server queries persisted `Ball` documents with `seq > effectiveSince` sorted ascending and sends them, along with recent persisted `ChatMessage` history.
4. Server drains `session.buffer` in ascending `seq` order, skipping duplicates (`seq <= highestSentSeq`).
5. Server sets `session.buffering = false` for normal live delivery.
6. On the client (`frontend/src/hooks/useMatchSocket.js`), duplicate `seq <= lastSeq` events are ignored, gaps (`seq > lastSeq + 1`) trigger a REST reconciliation fetch (`GET /api/matches/:id/balls?since=<lastSeq>`), and disconnects reconnect using exponential backoff with jitter.

---

## 5. Score Calculation & Prediction Rules

- **Legal deliveries** (`backend/src/utils/overs.js`): Normal deliveries, byes, and leg-byes increment `legalBalls`. Wides and no-balls set `isLegalDelivery = false` and do **not** increment `legalBalls`.
- **Overs display**: `Math.floor(legalBalls / 6) + "." + (legalBalls % 6)`.
- **Prediction locking** (`backend/src/services/prediction.service.js`): One prediction per user/match/innings/over; rejected with HTTP `409` if duplicate or if the first delivery of that over has already started.
- **Over scoring**: When the 6th legal delivery of an over is recorded, `scoreCompletedOver` sums all runs in that over (including extras) and atomically scores `pending` predictions (`10` pts exact, `3` pts adjacent, `0` pts non-adjacent), then emits `prediction_scored`.

---

## 6. AI Module Pipeline (`ai-module/`)

- **Chat Moderation (`POST /moderate`)**: Synchronous gate before saving/broadcasting chat. Normalizes Romanized Hinglish & leetspeak (`text_normalizer.py`) and combines the HuggingFace Inference API (`darelphilip/hinglish-toxicity-roberta`, 0 MB local RAM) with calibrated rules (`hinglish_moderator.py`). Rejected messages return HTTP `422` (`MESSAGE_REJECTED`) from Express without persistence.
- **Ball Commentary (`POST /commentary`)**: Triggered asynchronously by `commentaryQueue.js` after `ball` persistence and broadcast; uses deterministic fact-grounded commentary (`commentary_generator.py`), updates `Ball.commentary`, and emits `{ type: "commentary", seq, commentary }`.
- **Ask the Match (`POST /ask`)**: Express (`ask-match.service.js`) queries MongoDB to build a `facts` payload. `ask_generator.py` answers common FAQs via deterministic templates (0 LLM tokens) and uses LangChain LCEL (`ChatPromptTemplate | ChatModel | StrOutputParser`) as a fallback for broader match questions with `validate_numeric_claims()` guardrails. Unsupported questions return a clear refusal.

---

## 7. Client Resilience, PWA & Bonus Features

- **Offline PWA Scorecard**: `frontend/public/sw.js` caches static assets and `/api/matches*` responses (network-first with cache fallback), while `useMatchSocket.js` persists the latest match scorecard and ball feed in `localStorage`.
- **Wicket Push Notifications**: Opt-in **Wicket Alerts** toggle in `Scoreboard.js` dispatches notifications via the Service Worker on live `isWicket` events.
- **Voice "Ask the Match" & Voice Chat**: Browser Web Speech API (`SpeechRecognition` + `speechSynthesis`) in `AskMatchPanel.js` and `ChatPanel.js` (spoken chat still passes through server-side moderation and rate limiting).
- **HTTPS WebSocket Upgrade**: `frontend/src/services/api.js` automatically upgrades `ws://` to `wss://` on HTTPS deployments (e.g. Vercel -> Render) to prevent Mixed Content blocks.
