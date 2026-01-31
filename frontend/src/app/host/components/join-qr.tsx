import { QRCodeCanvas } from "qrcode.react";

type JoinQrProps = {
  joinUrl: string;
};

export default function JoinQr({ joinUrl }: JoinQrProps) {
  if (!joinUrl) return null;
  return (
    <div className="pointer-events-none fixed bottom-6 right-6 rounded-2xl border border-zinc-800 bg-zinc-950 p-3 text-center text-xs text-zinc-400">
      <QRCodeCanvas value={joinUrl} size={224} bgColor="#0b0b0b" fgColor="#ffffff" />
      <div className="mt-2">Scan to join</div>
    </div>
  );
}
