"use client";

import {
  DndContext,
  DragOverlay,
  type DragEndEvent,
  type DragStartEvent,
  useDraggable,
  useDroppable,
} from "@dnd-kit/core";
import type Konva from "konva";
import pixelmatch from "pixelmatch";
import { useEffect, useMemo, useRef, useState } from "react";
import { Ellipse, Image as KonvaImage, Layer, Rect, Stage } from "react-konva";

const BASE_WIDTH = 640;
const BASE_HEIGHT = 640;

const PIECES = [
  { id: "eye", label: "Eye", src: "/pieces/eye.svg", width: 140, height: 70 },
  { id: "brow", label: "Brow", src: "/pieces/brow.svg", width: 160, height: 45 },
  { id: "nose", label: "Nose", src: "/pieces/nose.svg", width: 120, height: 160 },
  { id: "mouth", label: "Mouth", src: "/pieces/mouth.svg", width: 170, height: 75 },
];

const FIGHTERS = [
  { id: "storm", name: "El Tormenta", poster: "/posters/fighter-storm.svg" },
  { id: "nova", name: "La Nova", poster: "/posters/fighter-nova.svg" },
];

const TARGET_HOLES = [
  { id: "left-eye", kind: "ellipse", x: 220, y: 250, rx: 60, ry: 24 },
  { id: "right-eye", kind: "ellipse", x: 420, y: 250, rx: 60, ry: 24 },
  {
    id: "nose",
    kind: "triangle",
    points: [
      { x: 320, y: 285 },
      { x: 280, y: 395 },
      { x: 360, y: 395 },
    ],
  },
  { id: "mouth", kind: "ellipse", x: 320, y: 455, rx: 85, ry: 28 },
];

type PieceDef = (typeof PIECES)[number];

type PlacedPiece = {
  id: string;
  pieceId: PieceDef["id"];
  x: number;
  y: number;
  width: number;
  height: number;
};

type StageSize = { width: number; height: number };

type ScaledHole =
  | { id: string; kind: "ellipse"; x: number; y: number; rx: number; ry: number }
  | { id: string; kind: "triangle"; points: Array<{ x: number; y: number }> };

type Phase = "select" | "preview" | "play" | "result";

function useLoadedImages() {
  const [images, setImages] = useState<Record<string, HTMLImageElement>>({});

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      const entries = await Promise.all(
        PIECES.map(
          (piece) =>
            new Promise<[string, HTMLImageElement]>((resolve) => {
              const img = new window.Image();
              img.src = piece.src;
              img.onload = () => resolve([piece.id, img]);
            }),
        ),
      );

      if (!cancelled) {
        setImages(Object.fromEntries(entries));
      }
    };

    load();

    return () => {
      cancelled = true;
    };
  }, []);

  return images;
}

function useStageSize(containerRef: React.RefObject<HTMLDivElement | null>): StageSize {
  const [size, setSize] = useState<StageSize>({ width: BASE_WIDTH, height: BASE_HEIGHT });

  useEffect(() => {
    if (!containerRef.current) return;

    const update = () => {
      const nextWidth = Math.min(containerRef.current?.clientWidth ?? BASE_WIDTH, 720);
      const nextHeight = Math.round(nextWidth * 1);
      setSize({ width: nextWidth, height: nextHeight });
    };

    update();
    const observer = new ResizeObserver(update);
    observer.observe(containerRef.current);

    return () => observer.disconnect();
  }, [containerRef]);

  return size;
}

function scaleHoles(size: StageSize): ScaledHole[] {
  const scaleX = size.width / BASE_WIDTH;
  const scaleY = size.height / BASE_HEIGHT;

  return TARGET_HOLES.map((hole) => {
    if (hole.kind === "ellipse") {
      return {
        id: hole.id,
        kind: "ellipse",
        x: hole.x * scaleX,
        y: hole.y * scaleY,
        rx: hole.rx * scaleX,
        ry: hole.ry * scaleY,
      };
    }

    return {
      id: hole.id,
      kind: "triangle",
      points: hole.points.map((point) => ({ x: point.x * scaleX, y: point.y * scaleY })),
    };
  });
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(value, max));
}

function DraggablePiece({ piece }: { piece: PieceDef }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: piece.id,
  });

  const style = transform
    ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` }
    : undefined;

  return (
    <button
      type="button"
      ref={setNodeRef}
      style={style}
      className={`flex items-center gap-3 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-zinc-300 hover:shadow-md ${
        isDragging ? "opacity-60" : "opacity-100"
      }`}
      {...listeners}
      {...attributes}
    >
      <img
        src={piece.src}
        alt={piece.label}
        className="h-12 w-12 rounded-lg border border-zinc-200 bg-zinc-50 p-1"
        draggable={false}
      />
      <div>
        <div className="text-sm font-semibold text-zinc-900">{piece.label}</div>
        <div className="text-xs text-zinc-500">Drag onto the face</div>
      </div>
    </button>
  );
}

export default function FacePuzzle() {
  const [placedPieces, setPlacedPieces] = useState<PlacedPiece[]>([]);
  const [score, setScore] = useState(0);
  const [activePieceId, setActivePieceId] = useState<PieceDef["id"] | null>(null);
  const [phase, setPhase] = useState<Phase>("select");
  const [selectedFighter, setSelectedFighter] = useState(FIGHTERS[0].id);

  const [previewSeconds, setPreviewSeconds] = useState(6);
  const [playSeconds, setPlaySeconds] = useState(20);
  const [winThreshold, setWinThreshold] = useState(68);

  const [timeLeft, setTimeLeft] = useState(0);
  const [resultImage, setResultImage] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const playerMaskRef = useRef<HTMLCanvasElement | null>(null);
  const targetMaskRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<Konva.Stage | null>(null);

  const { setNodeRef: setDropRef } = useDroppable({ id: "stage" });
  const stageSize = useStageSize(containerRef);
  const holes = useMemo(() => scaleHoles(stageSize), [stageSize]);
  const images = useLoadedImages();

  const setStageRef = (node: HTMLDivElement | null) => {
    containerRef.current = node;
    setDropRef(node);
  };

  const handleDragStart = (event: DragStartEvent) => {
    setActivePieceId(event.active.id as PieceDef["id"]);
  };

  const handleDrop = (event: DragEndEvent) => {
    setActivePieceId(null);
    if (!containerRef.current || phase !== "play") return;

    const rect = containerRef.current.getBoundingClientRect();
    const activeRect = event.active.rect.current.translated ?? event.active.rect.current.initial;
    if (!activeRect) return;

    const dropX = activeRect.left + activeRect.width / 2 - rect.left;
    const dropY = activeRect.top + activeRect.height / 2 - rect.top;
    const isInside =
      dropX >= 0 && dropX <= rect.width && dropY >= 0 && dropY <= rect.height;

    if (!isInside) return;

    const piece = PIECES.find((item) => item.id === event.active.id);
    if (!piece) return;

    const desiredX = dropX - piece.width / 2;
    const desiredY = dropY - piece.height / 2;

    const x = clamp(desiredX, 0, stageSize.width - piece.width);
    const y = clamp(desiredY, 0, stageSize.height - piece.height);

    setPlacedPieces((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        pieceId: piece.id,
        x,
        y,
        width: piece.width,
        height: piece.height,
      },
    ]);
  };

  const handleDragCancel = () => {
    setActivePieceId(null);
  };

  const handlePieceDragEnd = (id: string, nextX: number, nextY: number) => {
    const piece = placedPieces.find((item) => item.id === id);
    if (!piece) return;

    const x = clamp(nextX, 0, stageSize.width - piece.width);
    const y = clamp(nextY, 0, stageSize.height - piece.height);

    setPlacedPieces((prev) => prev.map((item) => (item.id === id ? { ...item, x, y } : item)));
  };

  const handleStartPreview = () => {
    const safePreview = clamp(Math.round(previewSeconds), 1, 30);
    const safePlay = clamp(Math.round(playSeconds), 5, 90);
    setPreviewSeconds(safePreview);
    setPlaySeconds(safePlay);
    setPlacedPieces([]);
    setResultImage(null);
    setScore(0);
    setPhase("preview");
    setTimeLeft(safePreview);
  };

  useEffect(() => {
    if (phase !== "preview" && phase !== "play") return;

    const initial =
      phase === "preview"
        ? clamp(Math.round(previewSeconds), 1, 30)
        : clamp(Math.round(playSeconds), 5, 90);

    setTimeLeft(initial);
    let remaining = initial;

    const interval = window.setInterval(() => {
      remaining -= 1;
      setTimeLeft(Math.max(0, remaining));
      if (remaining <= 0) {
        window.clearInterval(interval);
        setPhase((current) => (current === "preview" ? "play" : "result"));
      }
    }, 1000);

    return () => window.clearInterval(interval);
  }, [phase, previewSeconds, playSeconds]);

  useEffect(() => {
    const playerCanvas = playerMaskRef.current;
    const targetCanvas = targetMaskRef.current;
    if (!playerCanvas || !targetCanvas) return;

    playerCanvas.width = stageSize.width;
    playerCanvas.height = stageSize.height;
    targetCanvas.width = stageSize.width;
    targetCanvas.height = stageSize.height;

    const playerCtx = playerCanvas.getContext("2d");
    const targetCtx = targetCanvas.getContext("2d");
    if (!playerCtx || !targetCtx) return;

    // Target mask
    targetCtx.clearRect(0, 0, stageSize.width, stageSize.height);
    targetCtx.fillStyle = "#000";
    targetCtx.fillRect(0, 0, stageSize.width, stageSize.height);
    targetCtx.fillStyle = "#fff";

    holes.forEach((hole) => {
      if (hole.kind === "ellipse") {
        targetCtx.beginPath();
        targetCtx.ellipse(hole.x, hole.y, hole.rx, hole.ry, 0, 0, Math.PI * 2);
        targetCtx.fill();
        return;
      }

      targetCtx.beginPath();
      targetCtx.moveTo(hole.points[0].x, hole.points[0].y);
      hole.points.slice(1).forEach((point) => targetCtx.lineTo(point.x, point.y));
      targetCtx.closePath();
      targetCtx.fill();
    });

    // Player mask
    playerCtx.clearRect(0, 0, stageSize.width, stageSize.height);
    playerCtx.fillStyle = "#000";
    playerCtx.fillRect(0, 0, stageSize.width, stageSize.height);

    placedPieces.forEach((piece) => {
      const img = images[piece.pieceId];
      if (!img) return;
      playerCtx.drawImage(img, piece.x, piece.y, piece.width, piece.height);
    });

    const playerData = playerCtx.getImageData(0, 0, stageSize.width, stageSize.height);
    for (let i = 0; i < playerData.data.length; i += 4) {
      const alpha = playerData.data[i + 3];
      const value = alpha > 20 ? 255 : 0;
      playerData.data[i] = value;
      playerData.data[i + 1] = value;
      playerData.data[i + 2] = value;
      playerData.data[i + 3] = 255;
    }
    playerCtx.putImageData(playerData, 0, 0);

    const targetData = targetCtx.getImageData(0, 0, stageSize.width, stageSize.height);
    const diff = new Uint8ClampedArray(stageSize.width * stageSize.height * 4);

    const diffPixels = pixelmatch(
      playerData.data,
      targetData.data,
      diff,
      stageSize.width,
      stageSize.height,
      { threshold: 0.1 },
    );

    const totalPixels = stageSize.width * stageSize.height;
    const matchRatio = totalPixels === 0 ? 0 : 1 - diffPixels / totalPixels;
    setScore(Math.max(0, Math.round(matchRatio * 100)));
  }, [placedPieces, images, holes, stageSize]);

  useEffect(() => {
    if (phase !== "result") return;
    if (!stageRef.current) return;

    const url = stageRef.current.toDataURL({ pixelRatio: 2 });
    setResultImage(url);
  }, [phase]);

  const fighter = FIGHTERS.find((item) => item.id === selectedFighter) ?? FIGHTERS[0];
  const didWin = score >= winThreshold;

  return (
    <DndContext
      onDragStart={handleDragStart}
      onDragEnd={handleDrop}
      onDragCancel={handleDragCancel}
    >
      <div className="min-h-screen bg-zinc-950 text-zinc-50">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-6 py-10">
          <header className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs uppercase tracking-[0.3em] text-zinc-400">Luchador match</p>
              <h1 className="mt-2 text-3xl font-semibold text-white">Mask Match Arena</h1>
            </div>
            <div className="rounded-full border border-zinc-800 bg-zinc-900/70 px-4 py-2 text-sm text-zinc-300">
              Phase: <span className="font-semibold text-white">{phase}</span>
              {phase === "preview" || phase === "play" ? (
                <span className="ml-3 text-zinc-400">Time: {timeLeft}s</span>
              ) : null}
            </div>
          </header>

          {phase === "select" ? (
            <div className="grid gap-6 lg:grid-cols-[1.1fr_1fr]">
              <div className="rounded-3xl border border-zinc-800 bg-zinc-900/70 p-6">
                <h2 className="text-xl font-semibold text-white">Choose your fighter</h2>
                <p className="mt-2 text-sm text-zinc-400">
                  Pick a luchador from the poster wall. You will memorize their mask before
                  assembling it.
                </p>
                <div className="mt-6 grid gap-4 md:grid-cols-2">
                  {FIGHTERS.map((fighterOption) => (
                    <button
                      key={fighterOption.id}
                      type="button"
                      onClick={() => setSelectedFighter(fighterOption.id)}
                      className={`overflow-hidden rounded-2xl border transition ${
                        selectedFighter === fighterOption.id
                          ? "border-white/80"
                          : "border-zinc-800"
                      }`}
                    >
                      <img
                        src={fighterOption.poster}
                        alt={fighterOption.name}
                        className="h-48 w-full object-cover"
                        draggable={false}
                      />
                      <div className="bg-zinc-900 px-4 py-3 text-left">
                        <p className="text-sm font-semibold text-white">{fighterOption.name}</p>
                        <p className="text-xs text-zinc-400">Tap to select</p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
              <div className="rounded-3xl border border-zinc-800 bg-zinc-900/70 p-6">
                <h3 className="text-lg font-semibold text-white">Game settings</h3>
                <div className="mt-4 grid gap-4 text-sm text-zinc-300">
                  <label className="flex items-center justify-between gap-3">
                    <span>Mask preview (seconds)</span>
                    <input
                      type="number"
                      min={1}
                      max={30}
                      value={previewSeconds}
                      onChange={(event) =>
                        setPreviewSeconds(clamp(Number(event.target.value || 1), 1, 30))
                      }
                      className="w-20 rounded-lg border border-zinc-700 bg-zinc-950 px-2 py-1 text-right"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-3">
                    <span>Build time (seconds)</span>
                    <input
                      type="number"
                      min={5}
                      max={90}
                      value={playSeconds}
                      onChange={(event) =>
                        setPlaySeconds(clamp(Number(event.target.value || 5), 5, 90))
                      }
                      className="w-20 rounded-lg border border-zinc-700 bg-zinc-950 px-2 py-1 text-right"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-3">
                    <span>Win threshold (%)</span>
                    <input
                      type="number"
                      min={10}
                      max={100}
                      value={winThreshold}
                      onChange={(event) =>
                        setWinThreshold(clamp(Number(event.target.value || 10), 10, 100))
                      }
                      className="w-20 rounded-lg border border-zinc-700 bg-zinc-950 px-2 py-1 text-right"
                    />
                  </label>
                </div>
                <button
                  type="button"
                  onClick={handleStartPreview}
                  className="mt-6 w-full rounded-xl border border-white/70 bg-white/10 px-4 py-2 text-sm font-semibold text-white transition hover:bg-white/20"
                >
                  Start round
                </button>
              </div>
            </div>
          ) : null}

          {phase === "preview" ? (
            <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
              <div className="rounded-3xl border border-zinc-800 bg-zinc-900/70 p-6">
                <h2 className="text-xl font-semibold text-white">Memorize the mask</h2>
                <p className="mt-2 text-sm text-zinc-400">
                  Study the mask holes. You have {timeLeft} seconds before the build phase.
                </p>
                <div className="mt-6 overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950 p-6">
                  <canvas ref={targetMaskRef} className="mx-auto w-full max-w-md" />
                </div>
              </div>
              <div className="rounded-3xl border border-zinc-800 bg-zinc-900/70 p-6">
                <h3 className="text-lg font-semibold text-white">Poster</h3>
                <p className="mt-2 text-sm text-zinc-400">
                  Selected fighter: <span className="text-white">{fighter.name}</span>
                </p>
                <img
                  src={fighter.poster}
                  alt={fighter.name}
                  className="mt-4 h-72 w-full rounded-2xl object-cover"
                  draggable={false}
                />
              </div>
            </div>
          ) : null}

          {phase === "play" ? (
            <div className="flex flex-col gap-8 lg:flex-row">
              <aside className="w-full max-w-sm space-y-6">
                <div className="rounded-2xl border border-zinc-800 bg-zinc-900/80 p-5">
                  <p className="text-xs uppercase tracking-[0.3em] text-zinc-400">Face pieces</p>
                  <h2 className="mt-2 text-2xl font-semibold text-white">Build the mask</h2>
                  <p className="mt-2 text-sm text-zinc-400">
                    Drop pieces anywhere on the face. Time left: {timeLeft}s
                  </p>
                </div>

                <div className="space-y-3">
                  {PIECES.map((piece) => (
                    <DraggablePiece key={piece.id} piece={piece} />
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setPlacedPieces([])}
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-2 text-sm font-semibold text-zinc-200 transition hover:border-zinc-500"
                >
                  Clear canvas
                </button>
              </aside>

              <div className="flex w-full flex-1 flex-col gap-6">
                <div className="rounded-3xl border border-zinc-800 bg-zinc-900/60 p-4">
                  <div className="mb-3 flex items-center justify-between text-sm text-zinc-400">
                    <span>Face canvas</span>
                    <span>Score: {score}%</span>
                  </div>
                  <div
                    ref={setStageRef}
                    className="w-full overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950"
                  >
                    <Stage width={stageSize.width} height={stageSize.height} ref={stageRef}>
                      <Layer>
                        <Rect width={stageSize.width} height={stageSize.height} fill="#0f0f12" />
                        <Ellipse
                          x={stageSize.width / 2}
                          y={stageSize.height / 2}
                          radiusX={stageSize.width * 0.32}
                          radiusY={stageSize.height * 0.4}
                          fill="#f3d2bd"
                          stroke="#d3b09a"
                          strokeWidth={3}
                        />
                      </Layer>
                      <Layer>
                        {placedPieces.map((piece) => {
                          const img = images[piece.pieceId];
                          if (!img) return null;

                          return (
                            <KonvaImage
                              key={piece.id}
                              image={img}
                              x={piece.x}
                              y={piece.y}
                              width={piece.width}
                              height={piece.height}
                              draggable
                              onDragEnd={(event) =>
                                handlePieceDragEnd(piece.id, event.target.x(), event.target.y())
                              }
                            />
                          );
                        })}
                      </Layer>
                    </Stage>
                  </div>
                </div>

                <div className="grid gap-6 md:grid-cols-2">
                  <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4">
                    <div className="text-xs uppercase tracking-[0.3em] text-zinc-500">
                      Player mask
                    </div>
                    <canvas ref={playerMaskRef} className="mt-3 h-auto w-full rounded-xl" />
                  </div>
                  <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4">
                    <div className="text-xs uppercase tracking-[0.3em] text-zinc-500">
                      Target mask
                    </div>
                    <canvas ref={targetMaskRef} className="mt-3 h-auto w-full rounded-xl" />
                  </div>
                </div>
              </div>
            </div>
          ) : null}

          {phase === "result" ? (
            <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
              <div className="rounded-3xl border border-zinc-800 bg-zinc-900/70 p-6">
                <h2 className="text-xl font-semibold text-white">
                  {didWin ? "Victory poster" : "Match result"}
                </h2>
                <p className="mt-2 text-sm text-zinc-400">
                  Score: <span className="text-white">{score}%</span> · Win threshold: {winThreshold}%
                </p>
                <div className="mt-6 overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950 p-4">
                  {resultImage ? (
                    <img src={resultImage} alt="Final mask" className="w-full" />
                  ) : (
                    <div className="flex h-64 items-center justify-center text-sm text-zinc-500">
                      Building poster...
                    </div>
                  )}
                </div>
                <div className="mt-6 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => setPhase("select")}
                    className="rounded-xl border border-white/70 bg-white/10 px-4 py-2 text-sm font-semibold text-white transition hover:bg-white/20"
                  >
                    New fighter
                  </button>
                  <button
                    type="button"
                    onClick={handleStartPreview}
                    className="rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-2 text-sm font-semibold text-zinc-200 transition hover:border-zinc-500"
                  >
                    Replay round
                  </button>
                </div>
              </div>
              <div className="rounded-3xl border border-zinc-800 bg-zinc-900/70 p-6">
                <h3 className="text-lg font-semibold text-white">Fighter poster</h3>
                <img
                  src={fighter.poster}
                  alt={fighter.name}
                  className="mt-4 h-80 w-full rounded-2xl object-cover"
                  draggable={false}
                />
              </div>
            </div>
          ) : null}
        </div>

        <DragOverlay>
          {activePieceId ? (
            <img
              src={PIECES.find((piece) => piece.id === activePieceId)?.src}
              alt=""
              className="h-16 w-16 rounded-lg border border-zinc-200 bg-white/90 p-2 shadow-lg"
              draggable={false}
            />
          ) : null}
        </DragOverlay>
      </div>
    </DndContext>
  );
}
