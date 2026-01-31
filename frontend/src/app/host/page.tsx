"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createApiClient, getDefaultBackendUrl, getStoredBackendUrl, setStoredBackendUrl } from "@/lib/api";
import BackendUrlInput from "./components/backend-url-input";
import JoinQr from "./components/join-qr";
import PhasePill from "./components/phase-pill";
import SetupScreen from "./components/setup-screen";
import { renderPhase } from "./phase-map";
import type { AssetsRegistry, RoomSnapshot } from "./types";

export default function HostPage() {
  const [backendUrl, setBackendUrl] = useState(
    typeof window === "undefined" ? getDefaultBackendUrl() : getStoredBackendUrl(),
  );
  const [room, setRoom] = useState<RoomSnapshot | null>(null);
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [assets, setAssets] = useState<AssetsRegistry | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  const backendBase = backendUrl.replace(/\/$/, "");
  const api = useMemo(() => createApiClient(backendBase), [backendBase]);

  useEffect(() => {
    setStoredBackendUrl(backendUrl);
  }, [backendUrl]);

  useEffect(() => {
    fetch("/game-assets.json")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) {
          setAssets(data as AssetsRegistry);
        }
      })
      .catch(() => null);
  }, []);

  const createRoom = useCallback(async () => {
    setStatus(null);
    setIsCreating(true);
    try {
      const { data, error } = await api.api.rooms.post({});
      if (!data || error) {
        setStatus("Failed to create room.");
        return null;
      }
      setRoom(data.room as RoomSnapshot);
      const nextCode = data.roomCode as string;
      setRoomCode(nextCode);
      setStatus("Room created.");
      return nextCode;
    } catch {
      setStatus("Backend unreachable.");
      return null;
    } finally {
      setIsCreating(false);
    }
  }, [api]);

  const refreshRoom = useCallback(async () => {
    if (!roomCode) return;
    try {
      const { data } = await api.api.rooms({ code: roomCode }).get();
      if (!data) return;
      setRoom(data.room as RoomSnapshot);
    } catch {
      // ignore
    }
  }, [api, roomCode]);

  useEffect(() => {
    if (!roomCode) return;
    const socket = api.ws.subscribe({ query: { code: roomCode, role: "host" } });

    socket.subscribe((event) => {
      if (event.data?.type === "room:update") {
        setRoom(event.data.room as RoomSnapshot);
      }
    });

    refreshRoom();

    return () => {
      socket.close();
    };
  }, [api, refreshRoom, roomCode]);

  const startRound = useCallback(async (overrideCode?: string) => {
    const code = overrideCode ?? roomCode;
    if (!code) return;
    setStatus(null);
    try {
      const { data, error } = await api.api.rooms({ code }).start.post({
        playerId: 0,
      });
      if (!data || error) {
        setStatus("Failed to start round.");
        return;
      }
      setStatus("Round started.");
    } catch {
      setStatus("Backend unreachable.");
    }
  }, [api, roomCode]);

  const handleStartSession = useCallback(async () => {
    if (!roomCode) {
      const created = await createRoom();
      if (created) {
        await startRound(created);
      }
      return;
    }
    await startRound();
  }, [createRoom, roomCode, startRound]);

  const joinUrl = useMemo(() => {
    if (!roomCode || typeof window === "undefined") return "";
    return `${window.location.origin}/join/${roomCode}`;
  }, [roomCode]);

  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!room?.timers.phaseEndsAt) return;
    let frameId = 0;
    const tick = () => {
      setNow(Date.now());
      frameId = window.requestAnimationFrame(tick);
    };
    frameId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frameId);
  }, [room?.timers.phaseEndsAt]);

  const phaseCountdown = useMemo(() => {
    if (!room?.timers.phaseEndsAt) return null;
    const remainingMs = room.timers.phaseEndsAt - now;
    return Math.max(0, Math.ceil(remainingMs / 1000));
  }, [now, room?.timers.phaseEndsAt]);

  const phaseProgress = useMemo(() => {
    if (!room?.timers.phaseEndsAt) return 0;
    const totalMs = Math.max(1, (room.settings.startDelaySeconds ?? 0) * 1000);
    const remainingMs = Math.max(0, room.timers.phaseEndsAt - now);
    const ratio = remainingMs / totalMs;
    return Math.max(0, Math.min(1, ratio < 1 ? ratio : 1));
  }, [now, room?.settings.startDelaySeconds, room?.timers.phaseEndsAt]);

  return (
    <div className="flex min-h-screen items-center bg-zinc-950 text-zinc-50">
      <BackendUrlInput value={backendUrl} onChange={setBackendUrl} />
      <PhasePill phase={room?.state} />
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-6 py-10">
        {!roomCode ? (
          <SetupScreen isCreating={isCreating} status={status} onStart={handleStartSession} />
        ) : (
          renderPhase({
            room,
            roomCode,
            countdown: room?.state === "starting" ? phaseCountdown : room?.state === "lobby" ? null : phaseCountdown,
            progress: room?.state === "starting" ? phaseProgress : 0,
            assets,
          })
        )}
      </div>
      <JoinQr joinUrl={joinUrl} />
    </div>
  );
}
