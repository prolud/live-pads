"use client";

import { AudioWaveform, Sun, TriangleAlert } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { WakeLockStatus } from "@/hooks/use-wake-lock";
import { cn } from "@/lib/utils";
import { InstallButton } from "./install-button";

const WAKE_LOCK_INFO: Record<Exclude<WakeLockStatus, "pending">, { label: string; detail: string; ok: boolean }> = {
  active: { label: "Screen on", detail: "The screen will not turn off while the app is open.", ok: true },
  inactive: { label: "Screen may sleep", detail: "Tap anywhere to keep the screen on again.", ok: false },
  unsupported: {
    label: "Screen may sleep",
    detail: "This browser cannot keep the screen on. Turn off auto-lock in the device settings.",
    ok: false,
  },
};

/**
 * Top bar with the app name, the install button (only in a browser tab) and the screen wake lock indicator.
 */
export function AppHeader({ wakeLock }: { wakeLock: WakeLockStatus }) {
  const info = wakeLock === "pending" ? null : WAKE_LOCK_INFO[wakeLock];

  return (
    <header className="flex shrink-0 items-center justify-between gap-3">
      <div className="flex items-center gap-2.5">
        <span className="panel flex size-9 items-center justify-center rounded-xl">
          <AudioWaveform className="size-5 text-signal" />
        </span>
        <div className="leading-tight">
          <h1 className="text-[15px] font-semibold tracking-tight">Live Pads</h1>
          <p className="font-mono text-[10px] tracking-[0.18em] text-muted-foreground uppercase">Ambient engine</p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <InstallButton />
        {info && (
          <Tooltip>
            <TooltipTrigger
              render={
                <span
                  className={cn(
                    "panel flex h-8 items-center gap-1.5 rounded-lg px-3 font-mono text-[10px] tracking-wider uppercase",
                    info.ok ? "text-meter-low" : "text-warning",
                  )}
                />
              }
            >
              {info.ok ? <Sun className="size-3.5" /> : <TriangleAlert className="size-3.5" />}
              <span className="hidden sm:inline">{info.label}</span>
            </TooltipTrigger>
            <TooltipContent side="bottom">{info.detail}</TooltipContent>
          </Tooltip>
        )}
      </div>
    </header>
  );
}
