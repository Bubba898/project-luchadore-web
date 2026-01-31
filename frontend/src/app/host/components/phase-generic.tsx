type PhaseGenericProps = {
  label: string;
};

export default function PhaseGeneric({ label }: PhaseGenericProps) {
  return (
    <section className="flex min-h-[60vh] flex-col items-center justify-center text-center">
      <div className="text-4xl font-semibold text-white">{label}</div>
    </section>
  );
}
