"use client";

import { CloudCheck, CloudDownload, LoaderCircle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { PackOfflineState } from "@/hooks/use-offline-packs";
import type { Pack } from "@/lib/pads";
import { cn } from "@/lib/utils";

type PackSelectorProps = {
  packs: Pack[];
  selectedPackId: string;
  playingPackIds: string[];
  offline: Record<string, PackOfflineState>;
  onSelect: (packId: string) => void;
  onDownload: (pack: Pack) => void;
  onRemove: (pack: Pack) => void;
};

/**
 * Row of pack tabs, followed by the offline button of the selected pack.
 */
export function PackSelector({ packs, selectedPackId, playingPackIds, offline, onSelect, onDownload, onRemove }: PackSelectorProps) {
  const selected = packs.find((pack) => pack.id === selectedPackId);

  return (
    <div className="flex shrink-0 items-center gap-2">
      <div role="tablist" aria-label="Packs" className="flex min-w-0 flex-1 gap-2 overflow-x-auto [scrollbar-width:none]">
        {packs.map((pack) => {
          const isSelected = pack.id === selectedPackId;
          return (
            <button
              key={pack.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => onSelect(pack.id)}
              className={cn(
                "flex h-10 shrink-0 items-center gap-2 rounded-xl border px-3.5 text-sm font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring",
                isSelected
                  ? "border-white/15 bg-white/12 text-foreground shadow-[inset_0_1px_0_oklch(1_0_0/8%)]"
                  : "border-transparent text-muted-foreground hover:bg-white/5 hover:text-foreground",
              )}
            >
              {playingPackIds.includes(pack.id) && <span className="size-1.5 rounded-full bg-signal shadow-[0_0_6px_var(--signal)]" />}
              {pack.name}
              {offline[pack.id]?.status === "complete" && <CloudCheck aria-label="Available offline" className="size-3.5 text-signal/80" />}
            </button>
          );
        })}
      </div>

      {selected && (
        <OfflineButton pack={selected} state={offline[selected.id]} onDownload={onDownload} onRemove={onRemove} />
      )}
    </div>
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

  const className = "h-10 shrink-0 gap-2 rounded-xl border border-white/10 px-3";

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
