import PhaseGeneric from "./components/phase-generic";
import PhaseLobby from "./components/phase-lobby";
import PhasePlay from "./components/phase-play";
import PhasePreview from "./components/phase-preview";
import PhaseResults from "./components/phase-results";
import PhaseReveal from "./components/phase-reveal";
import PhaseStarting from "./components/phase-starting";
import type { AssetsRegistry, RoomSnapshot } from "./types";

export type PhaseProps = {
  room: RoomSnapshot | null;
  roomCode: string;
  countdown: number | null;
  progress: number;
  assets: AssetsRegistry | null;
};

export const renderPhase = ({ room, roomCode, countdown, progress, assets }: PhaseProps) => {
  const phase = room?.state ?? "lobby";

  if (phase === "starting") {
    return (
      <PhaseStarting
        roomCode={roomCode}
        room={room}
        countdown={countdown}
        progress={progress}
      />
    );
  }

  if (phase === "preview") {
    return <PhasePreview room={room} assets={assets} countdown={countdown} />;
  }

  if (phase === "play") {
    return <PhasePlay countdown={countdown} />;
  }

  if (phase === "reveal") {
    return <PhaseReveal room={room} />;
  }

  if (phase === "voting") {
    return <PhaseGeneric label="Voting" />;
  }

  if (phase === "results") {
    return <PhaseResults room={room} />;
  }

  return (
    <PhaseLobby roomCode={roomCode} room={room} countdown={countdown} progress={progress} />
  );
};
