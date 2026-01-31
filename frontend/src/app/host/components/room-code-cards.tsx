type RoomCodeCardsProps = {
  code: string;
};

export default function RoomCodeCards({ code }: RoomCodeCardsProps) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-4 text-white">
      {code.split("").map((char, index) => (
        <div
          key={`${char}-${index}`}
          className="flex h-24 w-20 items-center justify-center rounded-2xl border border-zinc-700 bg-zinc-900 text-5xl font-semibold shadow-lg sm:h-28 sm:w-24 sm:text-6xl"
        >
          {char}
        </div>
      ))}
    </div>
  );
}
