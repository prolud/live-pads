"use client";

import { Square, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { EngineSnapshot } from "@/lib/audio/pad-engine";
import { findPad } from "@/lib/pads";
import { cn } from "@/lib/utils";
import { PackCover } from "./pack-cover";

type NowPlayingProps = {
  snapshot: EngineSnapshot;
  onStop: () => void;
};

/**
 * Display with the pad that is playing (or loading) and its state, plus the stop button.
 */
export function NowPlaying({ snapshot, onStop }: NowPlayingProps) {
  const current = snapshot.voices.find((voice) => voice.phase !== "fading-out");
  const fadingOut = snapshot.voices.find((voice) => voice.phase === "fading-out");
  const shown = snapshot.loadingPadId ?? current?.padId ?? fadingOut?.padId;
  const found = shown ? findPad(shown) : undefined;
  const active = snapshot.loadingPadId !== null || snapshot.voices.length > 0;

  const statusText = snapshot.loadingPadId
    ? "Loading…"
    : current?.phase === "fading-in"
      ? `Fading in · ${current.fadeSeconds.toFixed(1)} s`
      : current
        ? "Looping"
        : fadingOut
          ? `Fading out · ${fadingOut.fadeSeconds.toFixed(1)} s`
          : "Stopped";

  return (
    <section className="panel flex shrink-0 items-center gap-3 rounded-2xl p-2.5 sm:gap-4 sm:p-3">
      <div className="well flex min-w-0 flex-1 items-center gap-3 rounded-xl px-3 py-2 sm:px-4 sm:py-2.5">
        {found && <PackCover pack={found.pack} size={48} className="hidden size-12 rounded-md sm:block" />}
        <span
          className={cn(
            "w-12 shrink-0 text-center text-3xl font-semibold tracking-tight tabular-nums sm:w-14 sm:text-4xl",
            current ? "text-signal" : snapshot.loadingPadId ? "text-warning" : "text-foreground/25",
          )}
        >
          {found?.pad.key ?? "–"}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-mono text-[10px] tracking-[0.12em] text-muted-foreground uppercase sm:tracking-[0.18em]">
            {found ? found.pack.name : "Now playing"}
          </p>
          {snapshot.suspended && active ? (
            <p className="flex items-center gap-1.5 truncate text-sm text-warning">
              <TriangleAlert className="size-3.5 shrink-0" />
              Audio paused by the system. Tap to resume.
            </p>
          ) : (
            <p className="truncate text-sm text-foreground/85">{found ? statusText : "Tap a pad to start"}</p>
          )}
        </div>
      </div>

      <Button
        variant="secondary"
        onClick={onStop}
        disabled={!active}
        className="h-14 gap-2 rounded-xl border border-white/10 px-4 text-sm sm:px-6"
      >
        <Square className="size-4 fill-current" />
        Stop
      </Button>
    </section>
  );
}
