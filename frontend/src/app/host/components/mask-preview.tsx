import type { AssetsRegistry } from "../types";

type MaskPreviewProps = {
  isVisible: boolean;
  assets: AssetsRegistry | null;
  maskId: string | null | undefined;
};

export default function MaskPreview({ isVisible, assets, maskId }: MaskPreviewProps) {
  if (!isVisible) return null;
  const mask = assets?.masks?.find((item) => item.id === maskId);

  return (
    <div className="mt-8 flex flex-col items-center gap-4">
      <div className="text-xs uppercase tracking-[0.4em] text-zinc-500">Memorize the mask</div>
      {mask ? (
        <img
          src={mask.src}
          alt={maskId ?? "mask"}
          className="max-h-[420px] w-auto rounded-3xl border border-zinc-800 bg-zinc-950 p-4"
          draggable={false}
        />
      ) : (
        <div className="text-sm text-zinc-500">Mask loading...</div>
      )}
    </div>
  );
}
