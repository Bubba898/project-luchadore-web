import CountdownBar from "./countdown-bar";
import MaskPreview from "./mask-preview";
import type { AssetsRegistry, RoomSnapshot } from "../types";

type PhasePreviewProps = {
  room: RoomSnapshot | null;
  assets: AssetsRegistry | null;
  countdown: number | null;
};

export default function PhasePreview({ room, assets, countdown }: PhasePreviewProps) {
  return (
    <section className="flex min-h-[60vh] flex-col items-center justify-center gap-8 text-center">
      <CountdownBar label="Memorize" countdown={countdown} progress={0} />
      <MaskPreview isVisible assets={assets} maskId={room?.round?.maskId} />
    </section>
  );
}
