# Backend Task List (Granular)

Date: 2026-01-30

## Scaffold

- [x] Create `backend/` folder
- [x] Add `backend/package.json` with Bun + Elysia deps
- [x] Add `backend/tsconfig.json` (if needed)
- [x] Create `backend/src/index.ts` server entry

## Shared Types + Constants

- [ ] Add `backend/src/types.ts` (Room, Player, Round, PlacementState)
- [ ] Add `backend/src/messages.ts` (WS message schema)
- [ ] Add `backend/src/constants.ts` (phase durations + limits)

## IDs + Room Codes

- [ ] Add `backend/src/ids.ts` with `createRoomCode()` + `createId()`

## In-Memory Store

- [ ] Add `backend/src/rooms.ts`:
  - [ ] `rooms: Map<code, Room>`
  - [ ] `createRoom`, `getRoom`, `joinRoom`
  - [ ] `setHost`, `removePlayer`, `updatePlacement`
  - [ ] `broadcastRoomUpdate`

## REST API

- [ ] `POST /api/rooms` (create room)
- [ ] `POST /api/rooms/:code/join` (join room)
- [ ] `GET /api/rooms/:code` (snapshot)
- [ ] `POST /api/rooms/:code/start` (start round with `maskId`)
- [ ] `POST /api/rooms/:code/submit` (optional manual submit)
- [ ] `POST /api/rooms/:code/vote` (optional voting)

## WebSocket Protocol

- [ ] WS handshake `/ws?code=...&playerId=...`
- [ ] On connect: attach ws + send `room:update`
- [ ] On close: mark player disconnected
- [ ] Handle inbound events:
  - [ ] `placement:update` → store placements
  - [ ] `ping` (optional)
  - [ ] `player:ready` (optional)

## Phase Orchestration

- [ ] Add `backend/src/phase.ts`
  - [ ] `startRound(room, maskId)`
  - [ ] `advancePhase(room)`
  - [ ] set `phaseEndsAt` + schedule transitions
  - [ ] broadcast `phase:change` + `room:update`

## Scoring (Server-Side)

- [ ] Add `backend/src/scoring.ts`
  - [ ] Load mask image by `maskId` and read alpha holes
  - [ ] Rasterize placed pieces into player mask bitmap
  - [ ] Use `pixelmatch` to compute score
- [ ] Choose/verify a headless canvas lib compatible with Bun

## Voting (Optional)

- [ ] Store votes `votes: Map<voterId, targetId>`
- [ ] Handle `POST /vote` + broadcast
- [ ] End voting (timeout or all votes)
- [ ] Emit `vote:results`

## Asset Registry Contract

- [ ] Document JSON schema for `game-assets.json` in README or docs
- [ ] Backend expects `maskId` only (no need to load registry)

## Logging + Diagnostics

- [ ] Log room create/join
- [ ] Log phase transitions
- [ ] Log score results

## Manual QA

- [ ] Create room + join with 2 clients
- [ ] Verify placement updates sync via WS
- [ ] Verify phase timers
- [ ] Verify server-side scoring
