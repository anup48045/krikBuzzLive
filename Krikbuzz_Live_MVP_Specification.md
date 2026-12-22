# Krikbuzz Live --- MVP Project Specification

> **Project type:** Mobile-first, responsive web application\
> **Product:** Real-time cricket match centre with AI\
> **Demo match:** `demo` (always live, continuously simulated)\
> **Suggested stack:** Next.js + JavaScript + Tailwind CSS, Node.js +
> Express, MongoDB + Mongoose, Socket.IO/WebSocket, Python + FastAPI for
> AI moderation, and an LLM provider for commentary and match Q&A.

------------------------------------------------------------------------

## 1. Product goal

Build a browser-based cricket experience that fans can keep open during
a match. The score and ball feed must update in real time, reconnecting
users must recover every missed delivery, and fans must be able to
predict overs, chat, and ask questions about the match.

This is a **web client**, not a native mobile application. Design mobile
screens first and progressively enhance the layout for tablets and
desktops. The application should work in modern mobile and desktop
browsers.

### MVP success criteria

-   A demo match with ID `demo` is always available.
-   The simulator creates at least one delivery every 3 seconds and
    continues indefinitely.
-   Every delivery is persisted and assigned a strictly increasing
    sequence number.
-   Connected clients receive new ball events within 1 second under the
    expected MVP load.
-   A reconnecting client can request events after its last sequence and
    receive all missing events in order.
-   Scoreboard calculations correctly distinguish legal deliveries from
    wides and no-balls.
-   Auth, role checks, predictions, chat moderation, and the required
    API contract work end to end.
-   AI commentary is asynchronous and never delays score delivery.
-   Ask the Match only answers from persisted match data and refuses
    unsupported questions.

------------------------------------------------------------------------

## 2. Scope and priorities

### P0 --- Mandatory MVP

  -----------------------------------------------------------------------
  Area                                Required capability
  ----------------------------------- -----------------------------------
  Authentication                      Signup, login, bearer tokens,
                                      fan/admin roles

  Match                               Demo match and match listing

  Simulator                           Continuous ball generation, minimum
                                      one delivery every 3 seconds

  Score                               Runs, wickets, overs, legal balls,
                                      run rate

  Persistence                         Users, matches, balls, predictions,
                                      chat

  Realtime                            WebSocket fan-out, sequence-based
                                      replay and reconnect

  Predictions                         One prediction per fan per over,
                                      lock at over start, scoring

  Leaderboard                         Live prediction points and ranking

  Chat                                Realtime match chat, rate limit, AI
                                      moderation, HTTP 422 rejection

  AI commentary                       One line per ball, generated
                                      asynchronously from ball data only

  Ask the Match                       Data-grounded answers; refuse
                                      unsupported questions

  Web UI                              Mobile-first responsive UI,
                                      loading/empty/error states,
                                      accessibility basics
  -----------------------------------------------------------------------

### P1 --- Good to have

-   Redis Pub/Sub for broadcasting events across two or more
    API/WebSocket instances.
-   AI innings summary with exactly three highlights when an innings
    ends.

### P2 --- Bonus

-   Push notifications for wickets.
-   PWA installation and offline scorecard access.
-   Voice input/output for Ask the Match.

Do not let P1/P2 work delay the mandatory MVP.

------------------------------------------------------------------------

## 3. High-level architecture

``` text
                         ┌──────────────────────────────┐
                         │       Mobile / Desktop       │
                         │       Browser Client         │
                         │   Next.js + JavaScript       │
                         │   Tailwind CSS               │
                         └──────────────┬───────────────┘
                                        │ HTTPS / WSS
                     ┌──────────────────┴──────────────────┐
                     │                                     │
              REST API requests                     WebSocket
                     │                                     │
        ┌────────────▼─────────────────────────────────────▼──────┐
        │                  Node.js + Express                      │
        │  Auth │ Matches │ Balls │ Predictions │ Chat │ Ask      │
        │  Admin │ Score service │ Rate limiter │ WS hub           │
        └───────┬───────────────────┬───────────────────┬─────────┘
                │                   │                   │
          ┌─────▼─────┐       ┌─────▼──────┐      ┌─────▼────────┐
          │ MongoDB   │       │ Simulator  │      │ AI services  │
          │ Mongoose  │       │ Worker     │      │              │
          │           │       │            │      │ FastAPI      │
          │ Users     │       │ Generates  │      │ Moderation   │
          │ Matches   │       │ deliveries │      │              │
          │ Balls     │       └────────────┘      │ LLM provider │
          │ Predictions│                           │ Commentary   │
          │ Chat      │                           │ Ask Match    │
          └───────────┘                           └──────────────┘

       Optional scale-out: Redis Pub/Sub between API/WS instances
```

### Responsibilities

**Web client** - Renders match score, innings, overs, ball feed and
commentary. - Opens a WebSocket connection and tracks the latest
received `seq`. - On reconnect, sends the last known sequence in the
WebSocket URL. - Provides prediction, leaderboard, chat and Ask the
Match interfaces. - Handles connection status, loading, empty and error
states.

**Backend API** - Owns authentication, authorization, validation and
persistence. - Calculates authoritative score and prediction points. -
Exposes the required REST routes. - Publishes ball and chat events to
connected clients. - Enforces server-side role checks and chat rate
limits.

**Simulator** - Generates demo deliveries continuously. - Persists each
delivery before publishing it. - Uses the same ball-processing service
as any future real match ingestion source.

**AI module** - Moderates chat before it is saved or broadcast. -
Generates commentary asynchronously after a ball is stored. - Answers
match questions using database-derived facts only. - Never becomes a
dependency for delivering the live score.

------------------------------------------------------------------------

## 4. Suggested repository structure

Use a monorepo so the web client, API and AI service can be developed
and run together.

``` text
krikbuzz-live/
├── README.md
├── .gitignore
├── .env.example
├── docker-compose.yml
├── docs/
│   ├── MVP.md
│   ├── API.md
│   ├── websocket-events.md
│   └── data-model.md
│
├── frontend/
│   ├── package.json
│   ├── next.config.js
│   ├── public/
│   │   ├── icons/
│   │   └── manifest.json
│   └── src/
│       ├── app/
│       │   ├── layout.js
│       │   ├── page.js
│       │   ├── login/page.js
│       │   ├── signup/page.js
│       │   ├── match/[id]/page.js
│       │   ├── leaderboard/[id]/page.js
│       │   └── admin/page.js
│       ├── components/
│       │   ├── layout/
│       │   │   ├── Header.js
│       │   │   ├── BottomNav.js
│       │   │   └── ConnectionStatus.js
│       │   ├── match/
│       │   │   ├── Scoreboard.js
│       │   │   ├── InningsTabs.js
│       │   │   ├── OverSummary.js
│       │   │   ├── BallFeed.js
│       │   │   └── CommentaryItem.js
│       │   ├── predictions/
│       │   │   ├── PredictionPanel.js
│       │   │   └── LeaderboardTable.js
│       │   ├── chat/
│       │   │   ├── ChatPanel.js
│       │   │   └── ChatMessage.js
│       │   └── ask/
│       │       └── AskMatchPanel.js
│       ├── hooks/
│       │   ├── useMatchSocket.js
│       │   └── useAuth.js
│       ├── services/
│       │   ├── api.js
│       │   ├── auth.service.js
│       │   ├── match.service.js
│       │   ├── prediction.service.js
│       │   └── chat.service.js
│       ├── store/
│       │   ├── authStore.js
│       │   └── matchStore.js
│       └── utils/
│           ├── formatOvers.js
│           └── formatScore.js
│
├── backend/
│   ├── package.json
│   └── src/
│       ├── server.js
│       ├── app.js
│       ├── config/
│       │   ├── db.js
│       │   └── env.js
│       ├── models/
│       │   ├── User.js
│       │   ├── Match.js
│       │   ├── Ball.js
│       │   ├── Prediction.js
│       │   └── ChatMessage.js
│       ├── routes/
│       │   ├── health.routes.js
│       │   ├── auth.routes.js
│       │   ├── match.routes.js
│       │   ├── prediction.routes.js
│       │   ├── leaderboard.routes.js
│       │   ├── chat.routes.js
│       │   ├── ask.routes.js
│       │   └── admin.routes.js
│       ├── controllers/
│       │   ├── auth.controller.js
│       │   ├── match.controller.js
│       │   ├── prediction.controller.js
│       │   ├── chat.controller.js
│       │   └── ask.controller.js
│       ├── services/
│       │   ├── auth.service.js
│       │   ├── score.service.js
│       │   ├── ball.service.js
│       │   ├── prediction.service.js
│       │   ├── leaderboard.service.js
│       │   ├── chat.service.js
│       │   ├── moderation.client.js
│       │   ├── commentary.service.js
│       │   └── ask-match.service.js
│       ├── middleware/
│       │   ├── authenticate.js
│       │   ├── authorize.js
│       │   ├── validate.js
│       │   ├── rateLimit.js
│       │   └── errorHandler.js
│       ├── websocket/
│       │   ├── wsServer.js
│       │   ├── connectionHandler.js
│       │   ├── eventPublisher.js
│       │   └── replay.js
│       ├── simulator/
│       │   ├── demoSimulator.js
│       │   ├── deliveryGenerator.js
│       │   └── simulatorWorker.js
│       ├── jobs/
│       │   ├── commentaryQueue.js
│       │   └── inningsSummaryJob.js
│       └── utils/
│           ├── overs.js
│           └── apiResponse.js
│
├── ai-module/
│   ├── requirements.txt
│   ├── .env.example
│   └── app/
│       ├── main.py
│       ├── api/
│       │   ├── moderation.py
│       │   └── health.py
│       ├── schemas/
│       │   ├── moderation.py
│       │   └── commentary.py
│       ├── services/
│       │   ├── hinglish_moderator.py
│       │   ├── llm_client.py
│       │   ├── commentary_generator.py
│       │   └── prompt_builder.py
│       ├── models/
│       │   └── model_loader.py
│       └── utils/
│           └── text_normalizer.py
│
└── scripts/
    ├── seedAdmin.js
    └── seedDemoMatch.js
```

The structure is a recommended starting point, not a requirement to
create every file on day one. Keep business logic in services and HTTP
handling in controllers.

------------------------------------------------------------------------

## 5. MongoDB data model

Use Mongoose. Store timestamps and create indexes for fields used in
lookups and uniqueness constraints.

### 5.1 User

``` js
{
  _id: ObjectId,
  name: String,                 // required
  email: String,                // required, unique, lowercase
  passwordHash: String,         // required; never store plain password
  role: "fan" | "admin",        // default: "fan"
  createdAt: Date,
  updatedAt: Date
}
```

Indexes: - Unique index on `email`.

Security: - Hash passwords with bcrypt or Argon2. - Never return
`passwordHash` in API responses. - Public signup must always create a
`fan`; never accept `role: "admin"` from the request body. - Create the
initial admin using a trusted seed script or protected administrative
process.

### 5.2 Match

``` js
{
  _id: ObjectId,
  matchKey: String,             // unique; demo match uses "demo"
  title: String,
  teamA: {
    name: String,
    shortName: String
  },
  teamB: {
    name: String,
    shortName: String
  },
  status: "live" | "completed" | "upcoming",
  currentInnings: Number,
  battingTeam: String,
  bowlingTeam: String,
  currentScore: {
    runs: Number,
    wickets: Number,
    legalBalls: Number,
    overs: String,              // derived/display value, e.g. "12.3"
    runRate: Number
  },
  createdAt: Date,
  updatedAt: Date
}
```

Indexes: - Unique index on `matchKey`. - Index on `status`.

Keep `currentScore` as a convenient cached snapshot, but treat persisted
Ball records as the event history. Update the ball and match snapshot
consistently.

### 5.3 Ball

``` js
{
  _id: ObjectId,
  matchId: ObjectId,            // ref Match
  seq: Number,                  // strictly increasing per match
  innings: Number,
  over: Number,                 // zero-based or one-based; choose one convention
  ballInOver: Number,
  batterId: ObjectId,           // optional player reference
  batterName: String,
  bowlerName: String,
  runs: {
    batter: Number,
    extras: Number,
    total: Number
  },
  extras: {
    type: "none" | "wide" | "no_ball" | "bye" | "leg_bye" | "penalty",
    runs: Number
  },
  isWicket: Boolean,
  wicketType: String,
  isLegalDelivery: Boolean,
  commentary: String,           // populated asynchronously; may initially be null
  createdAt: Date
}
```

Indexes: - Unique compound index `{ matchId: 1, seq: 1 }`. - Query index
`{ matchId: 1, innings: 1, seq: 1 }`. - Optional index
`{ matchId: 1, innings: 1, over: 1 }`.

**Sequence rule:** allocate `seq` atomically per match. Do not calculate
it with an unsafe `findOne()` followed by `+1` when multiple
simulator/API instances may write concurrently. For the MVP, use an
atomic counter on the Match document or a dedicated counter document
updated with `findOneAndUpdate`.

**Over convention:** choose one convention across the API. Prefer
storing `over` as a zero-based over index and presenting it as
`over + 1` in the UI. `ballInOver` should represent the legal-ball
position only if that convention is clearly documented.

### 5.4 Prediction

``` js
{
  _id: ObjectId,
  matchId: ObjectId,
  userId: ObjectId,
  innings: Number,
  over: Number,                 // same convention as Ball.over
  bucket: "0-5" | "6-10" | "11+",
  status: "pending" | "scored",
  actualRuns: Number,           // set after the over closes
  points: Number,               // 10, 3, or 0
  createdAt: Date,
  scoredAt: Date
}
```

Indexes: - Unique compound index
`{ matchId: 1, userId: 1, innings: 1, over: 1 }`. - Leaderboard index
`{ matchId: 1, points: -1 }`.

### 5.5 ChatMessage

``` js
{
  _id: ObjectId,
  matchId: ObjectId,
  userId: ObjectId,
  userName: String,             // display snapshot
  text: String,
  moderation: {
    status: "approved",
    model: String,
    labels: [String],
    scores: Object
  },
  createdAt: Date
}
```

Indexes: - `{ matchId: 1, createdAt: -1 }`. - Optional TTL is not
recommended for the MVP unless chat retention is explicitly limited.

Only approved messages are stored and broadcast. Rejected messages
should not be persisted as normal chat messages.

### 5.6 Optional future collections

-   `Player`: normalized player profile and team association.
-   `InningsSummary`: generated summary and three highlights.
-   `NotificationSubscription`: PWA push subscription.
-   `AuditLog`: admin actions and moderation/security events.

------------------------------------------------------------------------

## 6. Score calculation rules

The backend is the source of truth. Never trust score values sent by the
frontend.

For every delivery: 1. Validate and normalize the delivery. 2. Determine
whether it is legal. 3. Calculate batter runs, extras and total runs. 4.
Persist the Ball with the next sequence number. 5. Update the match
score snapshot. 6. Publish the ball event. 7. Enqueue AI commentary
without waiting for it.

### Legal-ball rules

-   Normal delivery: legal; increments legal-ball count.
-   Wide: illegal; does not increment legal-ball count.
-   No-ball: illegal; does not increment legal-ball count.
-   Bye and leg-bye: normally legal; increment legal-ball count.
-   Wicket: increment wickets only when the wicket type counts as a
    dismissal. Run-outs, for example, can occur on a delivery that is
    otherwise legal; encode wicket validity explicitly if needed.

Overs display: -
`overs = floor(legalBalls / 6) + "." + (legalBalls % 6)`. - Example: 14
legal balls is `2.2` overs. - Run rate = `totalRuns / (legalBalls / 6)`
when legalBalls \> 0; otherwise 0.

Do not use `over * 6 + ballInOver` as the authoritative count when
illegal deliveries are possible.

### Simulator behaviour

-   Ensure only one active simulator loop for the `demo` match in a
    single-instance MVP.
-   Generate at least one delivery every 3 seconds. A delivery may
    represent a wide/no-ball, but the simulator must not get stuck
    producing only illegal deliveries.
-   Include realistic variety: dot balls, runs, boundaries, extras and
    wickets.
-   Advance innings/over state correctly.
-   Close an over after six legal deliveries, not six attempted
    deliveries.
-   Keep the demo match running forever by transitioning innings and
    resetting match state according to a documented loop policy.
-   Persist each delivery before broadcasting it.
-   On restart, recover the latest sequence and score from MongoDB
    rather than restarting sequence numbering.

For multi-instance deployment, add a distributed lock or move the
simulator into a single worker process so two instances do not generate
duplicate deliveries.

------------------------------------------------------------------------

## 7. REST API contract

All protected routes use:

``` http
Authorization: Bearer <token>
Content-Type: application/json
```

Use consistent JSON errors, for example:

``` json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "A readable explanation"
  }
}
```

### 7.1 Health

`GET /api/health`

Response:

``` json
{ "status": "ok" }
```

### 7.2 Authentication

`POST /api/auth/signup`

Request:

``` json
{
  "email": "fan@example.com",
  "password": "secure-password",
  "name": "A Fan"
}
```

Response:

``` json
{
  "token": "<jwt>",
  "user": {
    "id": "<user-id>",
    "name": "A Fan",
    "email": "fan@example.com",
    "role": "fan"
  }
}
```

`POST /api/auth/login`

Request:

``` json
{
  "email": "fan@example.com",
  "password": "secure-password"
}
```

Response has the same `{ token, user }` shape.

Requirements: - Validate email and password. - Return appropriate `400`,
`401` or `409` errors. - Sign JWT with an expiry and a server-side
secret. - Do not expose password hashes. - Enforce roles in middleware,
not by hiding frontend controls.

### 7.3 Matches

`GET /api/matches`

Returns an array of match summaries, including the `demo` match.

Example:

``` json
{
  "matches": [
    {
      "id": "demo",
      "title": "Demo Match",
      "status": "live",
      "score": {
        "runs": 124,
        "wickets": 3,
        "overs": "14.2",
        "runRate": 8.65
      }
    }
  ]
}
```

`GET /api/matches/:id/balls?since=<seq>`

Returns every persisted ball whose sequence is greater than `since`,
sorted ascending:

``` json
{
  "balls": [
    {
      "type": "ball",
      "seq": 101,
      "innings": 1,
      "over": 14,
      "runs": { "batter": 4, "extras": 0, "total": 4 },
      "isWicket": false,
      "isLegalDelivery": true,
      "commentary": null
    }
  ]
}
```

Default `since` to `0`; validate it as a non-negative integer. Use
pagination or a bounded replay strategy for very large histories while
preserving the contract's ordering and completeness.

### 7.4 Predictions

`POST /api/matches/:id/predictions` --- authenticated fan.

Request:

``` json
{
  "innings": 1,
  "over": 14,
  "bucket": "6-10"
}
```

Response:

``` json
{
  "prediction": {
    "id": "<prediction-id>",
    "innings": 1,
    "over": 14,
    "bucket": "6-10",
    "status": "pending"
  }
}
```

Rules: - Accept only `0-5`, `6-10`, or `11+`. - One prediction per user,
match, innings and over. - Reject if the over has already started. -
Determine lock state on the server using match state and persisted
balls. - Enforce uniqueness in MongoDB as well as application
validation. - Return `409` for duplicate or locked predictions.

### 7.5 Leaderboard

`GET /api/matches/:id/leaderboard`

Example:

``` json
{
  "leaderboard": [
    {
      "userId": "<user-id>",
      "name": "A Fan",
      "points": 20,
      "correctPredictions": 2,
      "rank": 1
    }
  ]
}
```

Sort by total points descending. Define a deterministic tie-breaker,
such as correct predictions and then earliest achievement of the score.

### 7.6 Chat

`POST /api/matches/:id/chat` --- authenticated fan.

Request:

``` json
{ "text": "What a brilliant cover drive!" }
```

Success response:

``` json
{
  "message": {
    "id": "<message-id>",
    "userId": "<user-id>",
    "userName": "A Fan",
    "text": "What a brilliant cover drive!",
    "createdAt": "2026-12-21T12:00:00.000Z"
  }
}
```

Rejected moderation response:

``` json
{
  "error": {
    "code": "MESSAGE_REJECTED",
    "message": "This message violates chat guidelines."
  }
}
```

Use HTTP `422` for moderation rejection. Enforce a maximum of 5 chat
submissions per user in any rolling 10-second window. Apply rate
limiting on the server, not only in the UI. Validate message length and
trim whitespace.

### 7.7 Ask the Match

`POST /api/matches/:id/ask` --- authenticated fan.

Request:

``` json
{ "question": "Who is the top scorer?" }
```

Response:

``` json
{ "answer": "..." }
```

The answer must be calculated from stored match/player/ball data. If the
database does not contain enough information, respond clearly that the
match data cannot answer the question. Never ask the LLM to invent
missing statistics.

### 7.8 Admin simulation

`POST /api/matches/:id/simulate` --- admin only.

The exact request body can be defined for the implementation, but it
must be validated. This endpoint may start, pause, resume or trigger a
simulator action. All operations must be protected by server-side admin
authorization.

------------------------------------------------------------------------

## 8. WebSocket protocol and reconnect design

Endpoint:

``` text
/ws?matchId=demo&since=100
```

Each new ball is sent as a JSON message:

``` json
{
  "type": "ball",
  "seq": 101,
  "matchId": "demo",
  "innings": 1,
  "over": 14,
  "runs": {
    "batter": 4,
    "extras": 0,
    "total": 4
  },
  "isWicket": false,
  "isLegalDelivery": true,
  "commentary": null
}
```

Other event types can be added without changing the required ball event
contract:

``` json
{
  "type": "chat",
  "message": {
    "id": "<message-id>",
    "userName": "A Fan",
    "text": "Great shot!"
  }
}
```

``` json
{
  "type": "commentary",
  "seq": 101,
  "commentary": "Driven through the covers for four."
}
```

### Correct replay-before-live algorithm

A naive approach can lose an event between replay and live subscription.
Avoid that race.

Recommended approach: 1. Accept the socket and validate `matchId` and
`since`. 2. Register the connection in a per-match event
buffer/subscription and temporarily buffer new events for that
connection. 3. Read persisted balls with `seq > since`, sorted
ascending. 4. Send the replayed balls in ascending order. 5. Drain
buffered live events in ascending order, skipping duplicates already
sent. 6. Switch the connection to normal live delivery. 7. The client
also checks sequence continuity and can request replay if it detects a
gap.

The persisted database is the source of truth; WebSocket delivery is a
notification/transport mechanism. If an event is missed, the client
recovers it through the balls API or reconnect replay.

### Client behaviour

-   On initial load, fetch match details and current balls/score.
-   Connect using the last known `seq`.
-   Update `lastSeq` only after processing a ball.
-   Ignore duplicate events with `seq <= lastSeq`.
-   If the next event is not `lastSeq + 1`, request missing balls and
    reconcile.
-   Reconnect with exponential backoff and jitter.
-   Show a visible connection state: Live, Reconnecting or Offline.
-   Do not assume WebSocket delivery is exactly-once; make processing
    idempotent.

------------------------------------------------------------------------

## 9. Predictions and scoring

Prediction is for the number of runs scored in the next over.

### Locking

-   A fan can submit one prediction for a given match, innings and over.
-   The prediction closes when the first delivery of that over begins.
-   The server determines the current over and lock state.
-   A unique database index prevents duplicate predictions even under
    concurrent requests.

### Scoring

After the over is complete, calculate total runs from all deliveries in
that over, including extras.

  Prediction result       Points
  --------------------- --------
  Exact bucket                10
  Adjacent bucket              3
  Non-adjacent bucket          0

Bucket order: 1. `0-5` 2. `6-10` 3. `11+`

For adjacent scoring, `0-5` and `6-10` are adjacent, and `6-10` and
`11+` are adjacent. `0-5` and `11+` are not adjacent.

Score predictions exactly once when an over closes. Make the scoring
operation idempotent so retries cannot award points twice.

------------------------------------------------------------------------

## 10. AI module

The AI module is a separate Python FastAPI service. Node/Express calls
it over an internal service URL. Keep AI calls out of the critical
live-score path.

### 10.1 AI service responsibilities

  -------------------------------------------------------------------------
  Feature           Input              Output            Timing
  ----------------- ------------------ ----------------- ------------------
  Chat moderation   User text          Safe/rejected +   Before chat
                                       labels/scores     persistence

  Ball commentary   Structured ball    One concise line  Asynchronous after
                    data                                 ball persistence

  Ask the Match     Question + trusted Grounded answer   Request/response
                    database facts     or refusal        

  Innings summary   Innings            Summary + 3       At innings end
  (P1)              facts/highlights   highlights        
  -------------------------------------------------------------------------

### 10.2 Suggested AI module endpoints

`GET /health`

``` json
{ "status": "ok" }
```

`POST /moderate`

Request:

``` json
{
  "text": "Bhai kya shot maara!",
  "languageHint": "hinglish"
}
```

Response:

``` json
{
  "approved": true,
  "labels": [],
  "scores": {},
  "model": "configured-model-name"
}
```

For rejected content, return `approved: false` with labels and scores.
The Node API maps this to HTTP 422 and does not save or broadcast the
message.

`POST /commentary`

Request:

``` json
{
  "matchId": "demo",
  "seq": 101,
  "innings": 1,
  "over": 14,
  "batterName": "Example Batter",
  "bowlerName": "Example Bowler",
  "runs": {
    "batter": 4,
    "extras": 0,
    "total": 4
  },
  "isWicket": false,
  "isLegalDelivery": true,
  "extras": {
    "type": "none",
    "runs": 0
  }
}
```

Response:

``` json
{
  "commentary": "Driven through the covers for four."
}
```

`POST /ask`

Request:

``` json
{
  "question": "Who is the top scorer?",
  "facts": {
    "topScorer": {
      "name": "Example Batter",
      "runs": 52
    }
  }
}
```

Response:

``` json
{
  "answer": "Example Batter is the top scorer with 52 runs."
}
```

The facts must be produced by the backend from MongoDB. Do not accept
arbitrary client-supplied facts.

### 10.3 Hinglish moderation

Use a dedicated toxicity/abuse classifier that supports Romanized
Hinglish and code-switching. A sentiment model alone is not suitable:
negative cricket opinions are not necessarily abuse.

Candidate models to evaluate: -
`darelphilip/hinglish-toxicity-classifier` -
`darelphilip/hinglisToxicity_darel_mmberta` -
`Keshav0av/HinTox-hinglish-hate-speech-abuse-detection`

Treat model cards and reported metrics as starting points, not proof of
production quality. Evaluate on a manually reviewed sample of cricket
chat containing Hindi, English, Romanized Hindi, slang, emojis, spelling
variations and code-switching.

Moderation policy: - Allow normal criticism of a team, player
performance or match. - Reject targeted harassment, threats, slurs and
hateful/discriminatory attacks. - Review ambiguous banter carefully; do
not block solely because a message is negative. - Calibrate thresholds
using validation data and monitor false positives/false negatives. -
Keep a model name, labels and scores for approved messages if useful for
debugging. - Never log or expose more user content than needed.

### 10.4 Commentary must not block the feed

Required event order: 1. Simulator creates delivery. 2. Backend persists
delivery and updates score. 3. Backend publishes ball event immediately.
4. Backend queues commentary generation. 5. AI service returns
commentary. 6. Backend updates the Ball commentary field and publishes a
commentary event.

If the AI service is unavailable or slow, the ball event still reaches
users. Retry commentary generation with bounded retries; do not hold up
the next delivery. Commentary must be based only on supplied ball facts.
Do not invent player emotions, match context or statistics.

### 10.5 Ask the Match grounding

Implement a data-query layer before calling the LLM: 1. Classify the
question into supported query types (top scorer, team total, wickets,
current over, run rate, recent balls, etc.). 2. Query MongoDB and
calculate the answer facts in backend code. 3. Pass only those facts and
the question to the LLM for wording. 4. Require the model to say it
cannot answer when the facts are insufficient. 5. Validate numerical
claims in the response against supplied facts where practical.

For common questions, deterministic templates are safer and cheaper than
an LLM. Use the LLM for natural-language phrasing, not for calculating
statistics.

------------------------------------------------------------------------

## 11. Frontend requirements

### 11.1 Main screens

**Match home** - Match title, team names and live status. - Current
innings, runs/wickets, overs and run rate. - Batting/bowling information
when available. - Navigation to ball feed, predictions, leaderboard,
chat and Ask the Match.

**Ball-by-ball feed** - Newest delivery visible without losing the
user's scroll position unexpectedly. - Over separators and clear display
of runs, extras and wickets. - Commentary appears when the asynchronous
commentary event arrives. - Loading and empty states.

**Predictions** - Current/next over information. - Three selectable
buckets: `0-5`, `6-10`, `11+`. - Clear open/locked/submitted/scored
states. - Prevent confusing double submissions in the UI, while relying
on backend enforcement.

**Leaderboard** - Rank, fan display name and points. - Loading, empty
and error states. - Refresh/update after scoring events.

**Fan chat** - Message list, input, send state and validation. - Display
moderation rejection in a user-friendly way. - Show rate-limit
feedback. - Do not optimistically display a message as accepted before
the server approves it.

**Ask the Match** - Question input and answer area. - Loading state and
clear unsupported-question response. - Show that answers are based on
available match data.

**Authentication** - Signup and login forms. - Display validation and
authentication errors. - Protect authenticated pages and handle expired
tokens.

**Admin** - Admin-only controls for simulator actions. - Hide controls
for fans for usability, but enforce authorization on the backend.

### 11.2 Mobile-first layout

-   Start with a narrow viewport layout and scale up.
-   Keep the current score prominent near the top.
-   Use compact navigation suitable for touch.
-   Ensure touch targets are comfortably sized.
-   Avoid horizontal scrolling at common phone widths.
-   Use readable typography and sufficient contrast.
-   Desktop can use wider columns or side panels for chat and match
    information.

### 11.3 Accessibility and product quality

-   Semantic headings, buttons, labels and form controls.
-   Keyboard-operable navigation and forms.
-   Visible focus indicators.
-   Accessible names for icon-only buttons.
-   Announce important score and connection changes without excessively
    reading every UI update.
-   Do not communicate wicket/success/error by colour alone.
-   Provide loading, empty, offline, reconnecting and error states.
-   Handle slow API responses and AI timeouts gracefully.

------------------------------------------------------------------------

## 12. Security and reliability

-   Hash passwords; use JWT expiry and a strong secret stored in
    environment variables.
-   Enforce fan/admin roles in backend middleware.
-   Validate and sanitize all request bodies and route parameters.
-   Use CORS with an explicit allowed frontend origin.
-   Apply rate limits to authentication and chat endpoints.
-   Enforce chat limit: 5 messages per 10 seconds per user.
-   Set message length limits.
-   Protect admin simulation endpoint.
-   Do not expose internal AI service endpoints publicly unless
    protected.
-   Use timeouts for AI service calls.
-   Never let AI commentary delay score publication.
-   Use database indexes for sequence replay and unique prediction
    constraints.
-   Make simulator and prediction scoring operations safe against
    retries.
-   Do not trust client-provided score, role, prediction lock state or
    Ask Match facts.
-   Avoid logging passwords, bearer tokens or unnecessary personal data.

------------------------------------------------------------------------

## 13. Environment configuration

Example root `.env.example`:

``` env
NODE_ENV=development
PORT=5000
MONGODB_URI=mongodb://localhost:27017/krikbuzz_live
JWT_SECRET=replace-with-a-long-random-secret
JWT_EXPIRES_IN=7d
FRONTEND_URL=http://localhost:3000
AI_SERVICE_URL=http://localhost:8000
REDIS_URL=redis://localhost:6379
SIMULATOR_INTERVAL_MS=2500
```

Example `ai-module/.env.example`:

``` env
AI_PORT=8000
LLM_PROVIDER=your-provider
LLM_API_KEY=replace-me
LLM_MODEL=your-model-name
MODERATION_MODEL=darelphilip/hinglish-toxicity-classifier
MODERATION_THRESHOLD=configure-after-validation
```

Do not commit real secrets. `REDIS_URL` is optional until G1 is
implemented. `SIMULATOR_INTERVAL_MS` should be configured so the
simulator reliably produces at least one delivery every 3 seconds.

------------------------------------------------------------------------

## 14. Local development and deployment

### Local services

Recommended local setup: - MongoDB - Node/Express API - Next.js
frontend - Python FastAPI AI module - Optional Redis

A `docker-compose.yml` can run MongoDB and Redis. The frontend, backend
and AI service can initially run with their native development commands.

Suggested local ports: - Frontend: `3000` - Backend: `5000` - AI module:
`8000` - MongoDB: `27017` - Redis: `6379`

### Deployment shape

-   Deploy frontend as a web application.
-   Deploy backend as a long-running Node service that supports
    WebSocket upgrades.
-   Deploy AI module as a Python service reachable by the backend.
-   Use a managed MongoDB deployment for persistent data.
-   Configure HTTPS/WSS, CORS, secrets and production connection
    strings.
-   For multiple backend instances, use Redis Pub/Sub for cross-instance
    events and a single simulator worker/distributed lock.

Serverless-only deployments may not be suitable for a continuously
running simulator and persistent WebSocket connections unless the
selected platform explicitly supports those workloads.

------------------------------------------------------------------------

## 15. Testing and acceptance checklist

### Auth and roles

-   [ ] Health endpoint returns exactly `{ "status": "ok" }`.
-   [ ] Signup returns token and user.
-   [ ] Duplicate email is rejected.
-   [ ] Login succeeds with correct credentials and fails with incorrect
    credentials.
-   [ ] Public signup cannot create an admin.
-   [ ] Fan cannot call admin simulation endpoint.
-   [ ] Missing/invalid bearer token is rejected on protected routes.

### Simulator and score

-   [ ] `demo` match exists after seed/startup.
-   [ ] Simulator continues running and produces a delivery at least
    every 3 seconds.
-   [ ] Each ball is stored with a unique increasing sequence number.
-   [ ] Wides/no-balls do not increment legal balls.
-   [ ] Six legal balls complete an over.
-   [ ] Runs, wickets, overs and run rate match the stored delivery
    history.
-   [ ] Restart does not reset sequence numbering or corrupt the score.

### WebSocket

-   [ ] New ball events reach connected clients within 1 second under
    MVP test load.
-   [ ] Ball event includes `type: "ball"` and integer `seq`.
-   [ ] Reconnect with `since=N` returns all events after N in ascending
    order.
-   [ ] Replay/live transition does not lose events.
-   [ ] Client ignores duplicates and recovers sequence gaps.
-   [ ] Client reconnects after network interruption.

### Predictions

-   [ ] Fan can submit one valid prediction per over.
-   [ ] Invalid bucket is rejected.
-   [ ] Duplicate prediction is rejected.
-   [ ] Prediction is locked when the over starts.
-   [ ] Exact bucket awards 10 points.
-   [ ] Adjacent bucket awards 3 points.
-   [ ] Non-adjacent bucket awards 0 points.
-   [ ] An over is scored only once.
-   [ ] Leaderboard reflects updated scores.

### Chat and moderation

-   [ ] Approved message is persisted and broadcast.
-   [ ] Rejected abusive message returns HTTP 422 and is neither saved
    nor broadcast.
-   [ ] More than 5 messages within 10 seconds is rate-limited.
-   [ ] Normal negative cricket criticism is not automatically treated
    as abuse.
-   [ ] Hinglish, Romanized Hindi and code-switching test cases are
    evaluated.

### AI

-   [ ] Commentary is generated for each ball eventually.
-   [ ] Delayed/unavailable AI does not delay score or ball broadcast.
-   [ ] Commentary uses only the delivery facts.
-   [ ] Ask Match answers supported questions from stored data.
-   [ ] Ask Match refuses questions not supported by stored data.
-   [ ] Numeric answers agree with backend-derived facts.

### Web client

-   [ ] Core screens work on mobile and desktop browsers.
-   [ ] Loading, empty, error, offline and reconnecting states exist.
-   [ ] Keyboard navigation and screen-reader basics work.
-   [ ] Score updates do not cause disruptive layout jumps.
-   [ ] Chat and prediction controls are usable on touch screens.

------------------------------------------------------------------------

## 16. Recommended implementation phases

### Phase 1 --- Foundation

-   Create monorepo and environment configuration.
-   Connect MongoDB.
-   Implement Mongoose models and indexes.
-   Implement signup/login, JWT middleware and role authorization.
-   Seed demo match and initial admin safely.

### Phase 2 --- Match engine

-   Implement delivery generator and simulator worker.
-   Implement atomic per-match sequence allocation.
-   Implement score calculation and legal-ball rules.
-   Persist balls and update match snapshot.
-   Implement match listing and balls replay API.

### Phase 3 --- Realtime

-   Add WebSocket endpoint.
-   Implement replay-before-live buffering.
-   Implement client sequence tracking, reconnect and gap recovery.
-   Verify delivery latency and ordering.

### Phase 4 --- Predictions

-   Implement prediction validation and locking.
-   Add unique compound index.
-   Score completed overs idempotently.
-   Implement leaderboard endpoint and UI.

### Phase 5 --- Chat and AI

-   Build FastAPI moderation endpoint and evaluate a Hinglish toxicity
    model.
-   Connect moderation from Express.
-   Add rate limiting and HTTP 422 behaviour.
-   Add asynchronous commentary queue and commentary events.
-   Implement database-grounded Ask the Match.

### Phase 6 --- Frontend and quality

-   Build mobile-first match page and all required panels.
-   Add authentication and admin UI.
-   Add loading, empty, error and connection states.
-   Perform accessibility and responsive checks.
-   Run the full acceptance checklist.

### Phase 7 --- Optional enhancements

-   Redis Pub/Sub and multi-instance testing.
-   Three-highlight innings summary.
-   PWA/offline scorecard.
-   Wicket push notifications.
-   Voice Ask the Match.

------------------------------------------------------------------------

## 17. Key implementation decisions

1.  **Backend owns truth.** Score, role, prediction locks, scoring and
    Ask Match facts are calculated server-side.
2.  **Persist before publish.** A ball is saved before it is sent to
    WebSocket clients.
3.  **Sequence numbers are fundamental.** Every ball has a per-match
    increasing integer `seq`; replay is based on it.
4.  **Replay must be race-safe.** Buffer live events while replaying
    persisted events.
5.  **Legal balls drive overs.** Wides and no-balls do not increment the
    legal-ball count.
6.  **AI is not on the score critical path.** Commentary is
    asynchronous; moderation is synchronous before chat persistence; Ask
    Match is request/response.
7.  **Moderation is not sentiment analysis.** Use toxicity/abuse
    detection and validate it on cricket-specific Hinglish examples.
8.  **Mobile-first means browser-first.** Build a responsive web app,
    not a native mobile app.
9.  **Keep MVP small.** Finish mandatory requirements before Redis, PWA,
    push notifications or voice features.

## 18. Definition of done

The MVP is complete when a fan can open the web app on a phone, sign up,
watch the `demo` match update live, disconnect and reconnect without
missing balls, submit and score over predictions, view the leaderboard,
send approved chat messages, see abusive messages rejected with HTTP
422, and ask questions that are answered only from the stored match
data. An admin can access the protected simulator endpoint. All required
REST and WebSocket contracts pass automated tests.
