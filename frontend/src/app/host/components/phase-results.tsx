import type { RoomSnapshot } from "../types";

type PhaseResultsProps = {
  room: RoomSnapshot | null;
};

export default function PhaseResults({ room }: PhaseResultsProps) {
  return (
    <section className="flex min-h-[60vh] flex-col items-center justify-center gap-6 text-center">
      <div className="text-4xl font-semibold text-white">Results</div>
      <div className="text-xl text-zinc-400">Round finished</div>
      <div className="text-sm text-zinc-500">Mask: {room?.round?.maskId ?? "-"}</div>
    </section>
  );
}
