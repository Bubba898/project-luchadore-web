type SetupScreenProps = {
  isCreating: boolean;
  status: string | null;
  onStart: () => void | Promise<void>;
};

export default function SetupScreen({ isCreating, status, onStart }: SetupScreenProps) {
  return (
    <section className="flex min-h-[60vh] flex-col items-center justify-center gap-8 text-center">
      <div>
        <h2 className="text-4xl font-semibold text-white">Project Luchadore</h2>
      </div>
      <button
        type="button"
        onClick={onStart}
        disabled={isCreating}
        className="rounded-3xl border border-white/70 bg-white/10 px-10 py-5 text-2xl font-semibold text-white transition hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isCreating ? "Creating..." : "Start Game"}
      </button>
      {status ? <p className="text-sm text-emerald-400">{status}</p> : null}
    </section>
  );
}
