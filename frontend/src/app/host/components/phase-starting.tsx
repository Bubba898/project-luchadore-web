import CountdownBar from "./countdown-bar";
import PlayerCount from "./player-count";
import RoomCodeCards from "./room-code-cards";
import type { RoomSnapshot } from "../types";

type PhaseStartingProps = {
  roomCode: string;
  room: RoomSnapshot | null;
  countdown: number | null;
  progress: number;
};

export default function PhaseStarting({ roomCode, room, countdown, progress }: PhaseStartingProps) {
  return (
    <section className="flex min-h-[60vh] flex-col items-center justify-center gap-8 text-center">
      <RoomCodeCards code={roomCode} />
      <CountdownBar label="Game starts in" countdown={countdown} progress={progress} />
      <PlayerCount count={room?.players.length ?? 0} />
    </section>
  );
}
