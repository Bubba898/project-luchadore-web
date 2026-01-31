type PlayerCountProps = {
  count: number;
  hidden?: boolean;
};

export default function PlayerCount({ count, hidden }: PlayerCountProps) {
  if (hidden) return null;
  return <div className="mt-4 text-5xl text-zinc-300">{count} Players</div>;
}
