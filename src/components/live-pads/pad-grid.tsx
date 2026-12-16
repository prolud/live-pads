"use client";

import { LoaderCircle } from "lucide-react";
import type { EngineSnapshot, VoiceState } from "@/lib/audio/pad-engine";
import { KEYS, type Pack, type Pad } from "@/lib/pads";
import { cn } from "@/lib/utils";

export type PadStatus = "idle" | "loading" | "fading-in" | "playing" | "fading-out";

type PadGridProps = {
  pack: Pack;
  snapshot: EngineSnapshot;
  onPadPress: (pad: Pad) => void;
};

const STATUS_LABELS: Record<PadStatus, string> = {
  idle: "",
  loading: "Loading",
  "fading-in": "Fade in",
  playing: "Playing",
  "fading-out": "Fade out",
};

/**
 * Status of a pad in the engine, preferring the voice that is not fading out when the same pad
 * is both fading out and starting again.
 */
export function padStatus(snapshot: EngineSnapshot, padId: string): { status: PadStatus; voice?: VoiceState } {
  if (snapshot.loadingPadId === padId) return { status: "loading" };
  const voices = snapshot.voices.filter((voice) => voice.padId === padId);
  const voice = voices.find((candidate) => candidate.phase !== "fading-out") ?? voices[0];
  return voice ? { status: voice.phase, voice } : { status: "idle" };
}

/**
 * Grid with one pad per key, in chromatic order. Keys the pack does not have are shown disabled.
 */
export function PadGrid({ pack, snapshot, onPadPress }: PadGridProps) {
  return (
    <div className="grid flex-1 auto-rows-fr grid-cols-3 gap-2.5 sm:grid-cols-4 sm:gap-3">
      {KEYS.map((key) => {
        const pad = pack.pads.find((candidate) => candidate.key === key);
        if (!pad) return <MissingPad key={key} padKey={key} />;
        const { status, voice } = padStatus(snapshot, pad.id);
        return <PadButton key={key} pad={pad} status={status} voice={voice} onPress={() => onPadPress(pad)} />;
      })}
    </div>
  );
}

function PadButton({ pad, status, voice, onPress }: { pad: Pad; status: PadStatus; voice?: VoiceState; onPress: () => void }) {
  const live = status === "fading-in" || status === "playing";
  const fading = status === "fading-in" || status === "fading-out";

  return (
    <button
      type="button"
      onClick={onPress}
      aria-pressed={live}
      aria-label={`${pad.key}${STATUS_LABELS[status] ? `, ${STATUS_LABELS[status]}` : ""}`}
      className={cn(
        "glass group relative flex min-h-20 flex-col justify-between overflow-hidden rounded-2xl p-3 text-left transition-[background-color,border-color,box-shadow,transform] duration-200 outline-none select-none focus-visible:ring-3 focus-visible:ring-ring active:scale-[0.98] sm:p-4",
        isSharp(pad.key) && "bg-black/10",
        live && "border-signal/55 bg-signal/12 shadow-[0_0_28px_-8px_var(--signal),inset_0_1px_0_oklch(1_0_0/10%)]",
        status === "fading-out" && "border-signal/25",
        status === "loading" && "border-warning/45",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className={cn(
            "size-2 rounded-full bg-white/15 transition-colors",
            live && "bg-signal shadow-[0_0_8px_var(--signal)]",
            status === "fading-in" && "animate-[led-blink_1s_ease-in-out_infinite]",
            status === "fading-out" && "bg-signal/50",
            status === "loading" && "animate-[led-blink_0.6s_ease-in-out_infinite] bg-warning shadow-[0_0_8px_var(--warning)]",
          )}
        />
        <span
          className={cn(
            "flex items-center gap-1 font-mono text-[10px] tracking-wider uppercase",
            status === "loading" ? "text-warning" : "text-signal/90",
          )}
        >
          {status === "loading" && <LoaderCircle className="size-3 animate-spin" />}
          {STATUS_LABELS[status]}
        </span>
      </div>

      <span
        className={cn(
          "text-3xl font-semibold tracking-tight transition-colors sm:text-4xl",
          live ? "text-signal" : "text-foreground/90",
          status === "fading-out" && "text-signal/60",
        )}
      >
        {pad.key}
      </span>

      <div className="absolute inset-x-3 bottom-2 h-[3px] overflow-hidden rounded-full sm:inset-x-4">
        {fading && voice && (
          <div
            key={`${voice.phase}-${voice.phaseStartedAt}`}
            className="size-full origin-left rounded-full bg-signal/80"
            style={{
              animation: `${voice.phase === "fading-in" ? "fade-progress-in" : "fade-progress-out"} ${voice.fadeSeconds}s linear forwards`,
            }}
          />
        )}
      </div>
    </button>
  );
}

function MissingPad({ padKey }: { padKey: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        "flex min-h-20 flex-col justify-end rounded-2xl border border-dashed border-white/8 p-3 sm:p-4",
        isSharp(padKey) && "bg-black/5",
      )}
    >
      <span className="text-3xl font-semibold tracking-tight text-foreground/15 sm:text-4xl">{padKey}</span>
    </div>
  );
}

function isSharp(key: string) {
  return key.endsWith("#");
}
