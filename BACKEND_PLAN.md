# Backend Detailed Plan (Bun + Elysia)

Date: 2026-01-30

Scope: Orchestration backend only. Security, persistence, and hardening are out of scope for this game jam prototype.

## 1) Service Layout

Create a standalone backend service at `backend/` so the Next.js app remains unchanged.

- `backend/package.json`
- `backend/src/index.ts`
- `backend/src/rooms.ts` (room state and helpers)
- `backend/src/messages.ts` (ws message types)
- `backend/src/scoring.ts` (server-side scoring parity)

## 2) Core Data Model

In-memory only (Map keyed by room code). No database.

- **Room**
  - `code: string`
  - `hostId: string`
  - `state: 'lobby' | 'preview' | 'play' | 'reveal' | 'voting' | 'results'`
  - `players: Map<playerId, Player>`
  - `round: Round | null`
  - `settings: { previewSeconds: number; playSeconds: number; votingEnabled: boolean }`
  - `timers: { phaseEndsAt: number | null }`

- **Player**
  - `id: string`
  - `name: string`
  - `emoji: string`
  - `connected: boolean`
  - `ws?: WebSocket`

- **Round**
  - `id: string`
  - `maskId: string`
  - `startedAt: number`
  - `placements: Map<playerId, PlacementState>`
  - `scores: Map<playerId, number>`
  - `votes: Map<playerId, playerId>` (voter -> target)

- **PlacementState**
  - `placedPieces: Array<{ pieceId: string; x: number; y: number; width: number; height: number }>`
  - `updatedAt: number`

## 3) Room Code + IDs

- Room code: short human-friendly string, 4–6 uppercase chars.
- Player IDs: random UUID or nanoid.
- Round IDs: random UUID.

## 4) REST API

Base path: `/api`

- `POST /api/rooms` → create room
  - Request: `{ hostName, hostEmoji, settings? }`
  - Response: `{ roomCode, playerId, room }`

- `POST /api/rooms/:code/join` → join room
  - Request: `{ name, emoji }`
  - Response: `{ playerId, room }`

- `GET /api/rooms/:code` → fetch room snapshot
  - Response: `{ room }`

- `POST /api/rooms/:code/start` (host only)
  - Request: `{ maskId }`
  - Response: `{ ok: true }`

- `POST /api/rooms/:code/submit` → optional manual submit (still supported)
  - Request: `{ playerId, placedPieces }`
  - Response: `{ ok: true }`

- `POST /api/rooms/:code/vote` → vote creative winner
  - Request: `{ playerId, targetPlayerId }`
  - Response: `{ ok: true }`

## 5) WebSocket Protocol

Path: `/ws?code=ROOM_CODE&playerId=PLAYER_ID`

- **Server → Client events**
  - `room:update` (full room state)
  - `phase:change` (state, phaseEndsAt)
  - `round:results` (scores, winner)
  - `vote:results` (creative winner)

- **Client → Server events**
  - `ping`
  - `player:ready`
  - `placement:update` `{ placedPieces }` (authoritative per-player state)

## 6) Phase Orchestration

- Host triggers `start` → room moves to `preview`.
- `preview` lasts `settings.previewSeconds` → auto transitions to `play`.
- `play` lasts `settings.playSeconds` → auto transitions to `reveal`.
- `reveal` computes scores, announces results.
- Optional `voting` phase if enabled; ends after fixed time or when all votes received.
- `results` state persists until next round.

Timers are stored as `phaseEndsAt` timestamp and scheduled with `setTimeout`. All transitions emit `room:update` and `phase:change` via WebSocket.

## 7) Scoring (Server-Side)

Goal: replicate the client scoring behavior in Node/Bun.

- Use a headless canvas library compatible with Bun to rasterize:
  - Draw target mask holes from the **mask alpha channel** (see Masks section below).
  - Draw placed pieces (or masks) for each player.
  - Compare bitmaps using `pixelmatch`.
- Return a percentage score (0–100).

Note: If server-side rasterization is too heavy, accept client score and only validate roughly.

## 8) Reliability / Edge Cases

- If host disconnects, optionally assign new host (first connected player).
- If a player disconnects, keep them in room but mark `connected=false`.
- If no placements received before play end, score defaults to 0.
- Enforce max players (optional) to keep game jam scope small.

## 9) Dev & Testing

- Add `backend/dev` script: `bun --watch src/index.ts`.
- Manual multi-client test with two browsers.
- Log phase transitions and room snapshots for debugging.

---

## Deliverables Checklist

- [ ] `backend/` scaffold with Bun + Elysia server
- [ ] Room + player in-memory store
- [ ] REST endpoints for create/join/start/submit/vote
- [ ] WebSocket channel for room updates
- [ ] Phase timers and state transitions
- [ ] Server-side scoring parity with client

## 10) Masks + Pieces Content Pipeline (Easy Expansion)

Goal: make adding masks/pieces a data-only change.

- **Masks** live under `public/masks/` (or a shared asset folder):
  - Each mask is an image where **holes are defined by alpha** (transparent = hole).
  - `maskId` maps to a file path and metadata (size, preview image).
- **Pieces** live under `public/pieces/`:
  - Each piece has `pieceId`, image path, default width/height.
- Add a single JSON registry file (e.g. `public/game-assets.json`) that the client loads:
  - `masks: [{ id, src, width, height }]`
  - `pieces: [{ id, src, width, height }]`
- Backend only needs `maskId` + placements. The client sends `pieceId` + position over WS.

## 11) Real-Time Placement Sync (No Hard Submit Needed)

- Client sends `placement:update` on every drop/drag end (or throttled).
- Backend stores `placements[playerId] = { placedPieces, updatedAt }`.
- At play end, backend scores whatever is in `placements` (even if no submit).
- `/submit` remains optional for manual “lock in,” but the WS stream is authoritative.
