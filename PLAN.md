# Luchadore Multiplayer Prototype Plan

Date: 2026-01-30

This plan aligns with the current Next.js codebase and the existing single-player prototype in `src/components/face-puzzle.tsx`. The goal is to evolve it into a multiplayer online web game with room codes, emoji+name identity, timed rounds, scoring, and optional voting. Security is not a concern for this game jam prototype.

## Current Codebase Snapshot (to anchor work)

- **Frontend framework:** Next.js App Router (`src/app/page.tsx` renders `FacePuzzle`).
- **Core gameplay prototype:** `src/components/face-puzzle.tsx` implements:
  - Phases: `select` → `preview` → `play` → `result`.
  - Timers and configurable durations (preview/build).
  - Drag-and-drop pieces with `@dnd-kit` + `react-konva`.
  - Scoring using `pixelmatch` against target mask holes.
- **Assets:** mask pieces and posters under `public/pieces` + `public/posters`.
- **No backend yet.**

## Target Architecture

- **Frontend (existing Next.js app):** UI, canvas rendering, drag/drop, client-side scoring preview.
- **Backend (new Bun + Elysia app):** room orchestration, timers, state sync, final scoring authority, and optional voting.
- **Realtime transport:** WebSocket (Elysia ws) for room state, timers, and results.

## Plan

### 1) Baseline Alignment + Refactor for Multiplayer
**Goal:** Restructure the current single-player component so it can be driven by multiplayer state without changing the core gameplay feel.

- Extract the current `FacePuzzle` phases into a **game state machine** that can be driven by server events:
  - Lobby → Preview → Play → Reveal/Score → (Voting) → Results.
- Split UI into screens/components:
  - `LobbyScreen` (create/join, emoji+name pick, room code display).
  - `PreviewScreen` (mask holes / poster view, countdown).
  - `PlayScreen` (drag/drop, local preview score, build timer).
  - `ResultsScreen` (final score(s), winner, replay/next round).
- Keep scoring logic in the client, but prepare for **server as source of truth** by:
  - exporting a reusable “score mask” function (from current `pixelmatch` logic).
  - ensuring round data can be re-scored on the server.

### 2) Backend Orchestration Service (Bun + Elysia)
**Goal:** Provide rooms, round timers, and authoritative results.

- Create a **separate service folder**, e.g. `backend/`:
  - `backend/package.json`, `backend/src/index.ts`.
- Core responsibilities:
  - Generate room code (short, human-friendly).
  - Track players (id, name, emoji).
  - Manage round state, timers, and transitions.
  - Accept and store player submissions (placed pieces, timestamps).
  - Compute final scores (or validate client scores).
  - Optional voting flow.
- Transport:
  - REST endpoints for create/join/lobby state.
  - WebSocket for real-time state changes + countdown sync.

### 3) Multiplayer Flow on Frontend
**Goal:** Connect the Next.js UI to the backend and render synced state.

- Add a small client networking layer:
  - REST calls for create/join.
  - WebSocket subscription for room state.
- Lobby flow:
  - Create room (host) → receive code → display/share.
  - Join room by code → enter emoji + name.
  - Show player list and host controls (start round).
- During rounds:
  - Countdown based on server timestamps.
  - Play phase accepts drag/drop; lock input when time expires.
  - Submit placements at end of play.

### 4) Scoring + Results
**Goal:** Keep the current visual scoring feel and make results authoritative.

- Server computes score using the same mask geometry as the client.
- Results screen shows:
  - Player scores sorted.
  - Winner highlight.
  - Replay/next round options (host only).

### 5) Optional Voting (Creative Winner)
**Goal:** Allow a secondary win condition without removing score-based ranking.

- After scores, optionally show a “vote for most creative” phase.
- Each player gets 1 vote; server aggregates and announces a “creative winner.”
- Make this optional per room settings.

### 6) QA + Playtest Loop
**Goal:** Validate multi-client flow quickly.

- Test with multiple browser windows.
- Ensure timers stay in sync.
- Check scoring parity between client/server.
- Validate lobby/room teardown when players leave.

## Milestone Checklist

- [ ] State machine refactor of `FacePuzzle` into modular screens.
- [ ] Backend scaffold with room creation + join.
- [ ] WebSocket room state sync.
- [ ] Multiplayer lobby working (emoji+name, room code).
- [ ] Timed preview/play rounds synced across clients.
- [ ] Server-side scoring (match current client scoring).
- [ ] Results screen with winner highlight.
- [ ] Optional voting phase.

## Notes / Constraints

- **Prototype only:** no security, anti-cheat, or persistence required.
- **Reuse existing assets:** `public/pieces/*` and `public/posters/*`.
- **Frontend packages already installed:** `@dnd-kit`, `react-konva`, `pixelmatch`.
- **Backend uses Bun + Elysia** (new folder/service).
