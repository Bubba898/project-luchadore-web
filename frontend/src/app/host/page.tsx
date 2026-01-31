"use client";

import { QRCodeCanvas } from "qrcode.react";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  createApiClient,
  getDefaultBackendUrl,
  getStoredBackendUrl,
  setStoredBackendUrl,
} from "@/lib/api";

type RoomSnapshot = {
  code: string;
  hostId: number;
  state: string;
  players: Array<{ id: number; name: string; emoji: string; connected: boolean }>;
  round: { id: number; maskId: string; startedAt: number } | null;
  settings: {
    startDelaySeconds: number;
    previewSeconds: number;
    playSeconds: number;
    votingEnabled: boolean;
    votingSeconds: number;
  };
  timers: { phaseEndsAt: number | null };
};

type AssetsRegistry = {
  masks: Array<{ id: string; src: string; width?: number; height?: number }>;
  pieces: Array<{ id: string; src: string; width?: number; height?: number }>;
};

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

  return (
    <div className="flex min-h-screen items-center bg-zinc-950 text-zinc-50">
      <div className="fixed left-6 top-6 z-30 w-64">
        <label className="text-[10px] uppercase tracking-[0.2em] text-zinc-500">
          Backend URL
        </label>
        <input
          value={backendUrl}
          onChange={(event) => setBackendUrl(event.target.value)}
          className="mt-2 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-200"
        />
      </div>
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-6 py-10">
        {!roomCode ? (
          <section className="flex min-h-[60vh] flex-col items-center justify-center gap-8 text-center">
            <div>
              <h2 className="text-4xl font-semibold text-white">Project Luchadore</h2>
            </div>
            <button
              type="button"
              onClick={handleStartSession}
              disabled={isCreating}
              className="rounded-3xl border border-white/70 bg-white/10 px-10 py-5 text-2xl font-semibold text-white transition hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isCreating ? "Creating..." : "Start Game"}
            </button>
          </section>
        ) : (
          <section className="flex min-h-[60vh] flex-col items-center justify-center gap-8 text-center">
            <div className="flex flex-wrap items-center justify-center gap-4 text-white">
              {roomCode.split("").map((char, index) => (
                <div
                  key={`${char}-${index}`}
                  className="flex h-24 w-20 items-center justify-center rounded-2xl border border-zinc-700 bg-zinc-900 text-5xl font-semibold shadow-lg sm:h-28 sm:w-24 sm:text-6xl"
                >
                  {char}
                </div>
              ))}
            </div>
            <div className="mt-6">
              <div className="text-3xl uppercase tracking-[0.4em] text-zinc-500">
                Game starts in
              </div>
              <div className="mt-4 text-8xl font-semibold text-white sm:text-[8rem]">
                {room?.state === "starting" ? phaseCountdown ?? "-" : room?.state === "lobby" ? "--" : "0"}
              </div>
            </div>
            <div className="mt-4 h-3 w-full max-w-3xl overflow-hidden rounded-full border border-zinc-800 bg-zinc-950">
              <div
                className="h-full origin-right bg-gradient-to-r from-emerald-400 via-emerald-200 to-white"
                style={{
                  transform:
                    room?.state === "starting" && room.settings.startDelaySeconds
                      ? `scaleX(${phaseProgress})`
                      : "scaleX(0)",
                }}
              />
            </div>
            <div className="mt-4 text-5xl text-zinc-300">
              {room?.players.length ?? 0} Players
            </div>
            {room?.state === "preview" ? (
              <div className="mt-8 flex flex-col items-center gap-4">
                <div className="text-xs uppercase tracking-[0.4em] text-zinc-500">
                  Memorize the mask
                </div>
                {assets?.masks?.find((mask) => mask.id === room.round?.maskId) ? (
                  <img
                    src={assets.masks.find((mask) => mask.id === room.round?.maskId)?.src}
                    alt={room.round?.maskId ?? "mask"}
                    className="max-h-[420px] w-auto rounded-3xl border border-zinc-800 bg-zinc-950 p-4"
                    draggable={false}
                  />
                ) : (
                  <div className="text-sm text-zinc-500">Mask loading...</div>
                )}
              </div>
            ) : null}

            {room?.state !== "lobby" ? null : null}
          </section>
        )}

        <section className="relative">
          {roomCode && joinUrl ? (
            <div className="pointer-events-none fixed bottom-6 right-6 rounded-2xl border border-zinc-800 bg-zinc-950 p-3 text-center text-xs text-zinc-400">
              <QRCodeCanvas value={joinUrl} size={224} bgColor="#0b0b0b" fgColor="#ffffff" />
              <div className="mt-2">Scan to join</div>
            </div>
          ) : null}
        </section>
      </div>

      <div className="fixed right-6 top-6 z-30 rounded-full border border-zinc-800 bg-zinc-900/80 px-4 py-2 text-xs uppercase tracking-[0.3em] text-zinc-300">
        {room?.state ?? "lobby"}
      </div>
    </div>
  );
}
