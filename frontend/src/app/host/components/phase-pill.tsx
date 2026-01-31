type PhasePillProps = {
  phase: string | null | undefined;
};

export default function PhasePill({ phase }: PhasePillProps) {
  return (
    <div className="fixed right-6 top-6 z-30 rounded-full border border-zinc-800 bg-zinc-900/80 px-4 py-2 text-xs uppercase tracking-[0.3em] text-zinc-300">
      {phase ?? "lobby"}
    </div>
  );
}
