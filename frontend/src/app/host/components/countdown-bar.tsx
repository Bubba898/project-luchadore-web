type CountdownBarProps = {
  label: string;
  countdown: number | null;
  progress: number;
};

export default function CountdownBar({ label, countdown, progress }: CountdownBarProps) {
  return (
    <div className="mt-6">
      <div className="text-3xl uppercase tracking-[0.4em] text-zinc-500">{label}</div>
      <div className="mt-4 text-8xl font-semibold text-white sm:text-[8rem]">
        {countdown ?? "-"}
      </div>
      <div className="mt-4 h-3 w-full max-w-3xl overflow-hidden rounded-full border border-zinc-800 bg-zinc-950">
        <div
          className="h-full origin-right bg-gradient-to-r from-emerald-400 via-emerald-200 to-white"
          style={{
            transform: `scaleX(${progress})`,
          }}
        />
      </div>
    </div>
  );
}
