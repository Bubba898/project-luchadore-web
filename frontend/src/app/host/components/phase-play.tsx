import CountdownBar from "./countdown-bar";

type PhasePlayProps = {
  countdown: number | null;
};

export default function PhasePlay({ countdown }: PhasePlayProps) {
  return (
    <section className="flex min-h-[60vh] flex-col items-center justify-center gap-8 text-center">
      <CountdownBar label="Build phase" countdown={countdown} progress={0} />
      <div className="text-xl text-zinc-400">Players are building their masks…</div>
    </section>
  );
}
