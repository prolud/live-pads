"use client";

import { useState } from "react";
import { ChevronRight, CloudCheck, CloudDownload, LoaderCircle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import type { PackOfflineState } from "@/hooks/use-offline-packs";
import type { Pack } from "@/lib/pads";
import { cn } from "@/lib/utils";
import { PackCover } from "./pack-cover";

type PackSelectorProps = {
  packs: Pack[];
  selectedPackId: string;
  playingPackIds: string[];
  offline: Record<string, PackOfflineState>;
  onSelect: (packId: string) => void;
  onDownload: (pack: Pack) => void;
  onRemove: (pack: Pack) => void;
};

const BYTES_PER_MEGABYTE = 1_000_000;

/**
 * Button showing the selected pack. It opens the pad library, a screen listing every pack, where
 * the user picks another pack or saves packs to the device for offline use.
 */
export function PackSelector({ packs, selectedPackId, playingPackIds, offline, onSelect, onDownload, onRemove }: PackSelectorProps) {
  const [open, setOpen] = useState(false);
  const selected = packs.find((pack) => pack.id === selectedPackId) ?? packs[0];

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        render={
          <button
            type="button"
            className="panel flex h-14 w-full shrink-0 items-center gap-3 rounded-lg px-2 text-left transition-colors outline-none hover:bg-[#45454a] focus-visible:ring-3 focus-visible:ring-ring"
          />
        }
      >
        <PackCover pack={selected} size={40} className="size-10" />
        <div className="min-w-0 flex-1">
          <p className="font-mono text-[10px] tracking-[0.18em] text-muted-foreground uppercase">Pack</p>
          <p className="flex items-center gap-1.5 truncate text-sm font-medium">
            {selected.name}
            {offline[selected.id]?.status === "complete" && <CloudCheck aria-label="Available offline" className="size-3.5 shrink-0 text-signal/80" />}
          </p>
        </div>
        <span className="flex shrink-0 items-center gap-1 pr-1 text-xs text-muted-foreground">
          {packs.length} {packs.length === 1 ? "pack" : "packs"}
          <ChevronRight className="size-4" />
        </span>
      </SheetTrigger>

      <SheetContent side="right" className="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-md">
        <SheetHeader className="border-b px-4 pt-[calc(env(safe-area-inset-top)+1rem)] pb-4">
          <SheetTitle>Pad library</SheetTitle>
          <SheetDescription>Pick a pack to play, or save it to this device to play it offline.</SheetDescription>
        </SheetHeader>
        <ul className="flex-1 space-y-2 overflow-y-auto p-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]">
          {packs.map((pack) => (
            <PackRow
              key={pack.id}
              pack={pack}
              selected={pack.id === selected.id}
              playing={playingPackIds.includes(pack.id)}
              offline={offline[pack.id]}
              onSelect={() => {
                onSelect(pack.id);
                setOpen(false);
              }}
              onDownload={onDownload}
              onRemove={onRemove}
            />
          ))}
        </ul>
      </SheetContent>
    </Sheet>
  );
}

function PackRow({
  pack,
  selected,
  playing,
  offline,
  onSelect,
  onDownload,
  onRemove,
}: {
  pack: Pack;
  selected: boolean;
  playing: boolean;
  offline?: PackOfflineState;
  onSelect: () => void;
  onDownload: (pack: Pack) => void;
  onRemove: (pack: Pack) => void;
}) {
  const megabytes = pack.pads.reduce((total, pad) => total + pad.size, 0) / BYTES_PER_MEGABYTE;

  return (
    <li
      className={cn(
        "flex items-center gap-2 rounded-lg border p-2",
        selected ? "border-signal/40 bg-signal/8" : "border-white/8 bg-white/[0.03]",
      )}
    >
      <button
        type="button"
        onClick={onSelect}
        aria-current={selected}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-md text-left outline-none focus-visible:ring-3 focus-visible:ring-ring"
      >
        <PackCover pack={pack} size={56} className="size-14 rounded-md" />
        <div className="min-w-0">
          <p className="truncate font-medium text-foreground">{pack.name}</p>
          <p className="font-mono text-[11px] text-muted-foreground tabular-nums">
            {pack.pads.length} keys · {megabytes.toFixed(0)} MB
          </p>
          {(playing || selected) && (
            <p className="mt-0.5 flex items-center gap-1.5 font-mono text-[10px] tracking-wider text-signal uppercase">
              {playing && <span className="size-1.5 rounded-full bg-signal shadow-[0_0_6px_var(--signal)]" />}
              {playing ? "Playing" : "Selected"}
            </p>
          )}
        </div>
      </button>
      <OfflineButton pack={pack} state={offline} onDownload={onDownload} onRemove={onRemove} />
    </li>
  );
}

function OfflineButton({
  pack,
  state,
  onDownload,
  onRemove,
}: {
  pack: Pack;
  state?: PackOfflineState;
  onDownload: (pack: Pack) => void;
  onRemove: (pack: Pack) => void;
}) {
  if (!state || state.status === "unsupported") return null;

  const className = "h-10 shrink-0 gap-2 rounded-lg border border-white/10 px-3";

  if (state.downloaded !== undefined) {
    return (
      <Button variant="secondary" disabled className={className}>
        <LoaderCircle className="animate-spin" />
        <span className="font-mono text-xs tabular-nums">
          {state.downloaded}/{pack.pads.length}
        </span>
      </Button>
    );
  }

  if (state.status === "complete") {
    return (
      <Button
        variant="secondary"
        className={cn(className, "text-signal")}
        aria-label={`${pack.name} is available offline. Remove it from this device`}
        onClick={() => {
          if (window.confirm(`Remove ${pack.name} from this device? It will need internet to play again.`)) onRemove(pack);
        }}
      >
        <CloudCheck />
        <span className="hidden sm:inline">Offline</span>
      </Button>
    );
  }

  const partial = state.status === "partial";
  const label = partial ? "Update offline" : "Save offline";
  return (
    <Button variant="secondary" className={className} aria-label={`${label}: ${pack.name}`} onClick={() => onDownload(pack)}>
      {partial ? <RefreshCw /> : <CloudDownload />}
      <span className="hidden sm:inline">{label}</span>
    </Button>
  );
}
