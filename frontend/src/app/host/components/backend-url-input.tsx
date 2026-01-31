type BackendUrlInputProps = {
  value: string;
  onChange: (value: string) => void;
};

export default function BackendUrlInput({ value, onChange }: BackendUrlInputProps) {
  return (
    <div className="fixed left-6 top-6 z-30 w-64">
      <label className="text-[10px] uppercase tracking-[0.2em] text-zinc-500">
        Backend URL
      </label>
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="mt-2 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-200"
      />
    </div>
  );
}
