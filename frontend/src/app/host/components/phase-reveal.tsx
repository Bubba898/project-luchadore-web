import type { RoomSnapshot } from "../types";

type PhaseRevealProps = {
  room: RoomSnapshot | null;
};

export default function PhaseReveal({ room }: PhaseRevealProps) {
  return (
    <section className="flex min-h-[60vh] flex-col items-center justify-center gap-6 text-center">
      <div className="text-4xl font-semibold text-white">Results</div>
      <div className="text-xl text-zinc-400">Calculating scores…</div>
      <div className="text-sm text-zinc-500">Mask: {room?.round?.maskId ?? "-"}</div>
    </section>
  );
}
