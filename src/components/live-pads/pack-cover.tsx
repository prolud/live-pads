import Image from "next/image";
import { assetUrl, type Pack } from "@/lib/pads";
import { cn } from "@/lib/utils";

/**
 * Square cover image of a pack. Renders nothing when the pack has no cover.
 * @param size Intrinsic size in pixels; the displayed size can be changed with `className`.
 */
export function PackCover({ pack, size, className }: { pack: Pack; size: number; className?: string }) {
  if (!pack.cover) return null;
  return (
    <Image
      src={assetUrl(pack.cover)}
      alt=""
      width={size}
      height={size}
      unoptimized
      className={cn("shrink-0 rounded-[4px] object-cover", className)}
    />
  );
}
