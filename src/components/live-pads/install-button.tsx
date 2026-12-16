"use client";

import { useState, type ReactNode } from "react";
import { Download, EllipsisVertical, Share, SquarePlus } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useInstallPrompt } from "@/hooks/use-install-prompt";

type Platform = "ios" | "mac-safari" | "android-firefox" | "desktop-firefox" | "other";

/**
 * Header button shown only when the app is open in a browser tab. In browsers that allow it, it
 * opens the browser's own install dialog; elsewhere it shows how to install from the browser menu.
 */
export function InstallButton() {
  const { available, canPrompt, install } = useInstallPrompt();
  const [instructionsOpen, setInstructionsOpen] = useState(false);

  if (!available) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => (canPrompt ? void install() : setInstructionsOpen(true))}
        className="panel flex h-8 items-center gap-1.5 rounded-lg px-3 font-mono text-[10px] tracking-wider text-signal uppercase transition-colors outline-none hover:bg-[#45454a] focus-visible:ring-3 focus-visible:ring-ring"
      >
        <Download className="size-3.5" />
        Install
      </button>

      <Sheet open={instructionsOpen} onOpenChange={setInstructionsOpen}>
        <SheetContent side="bottom" className="mx-auto max-w-md rounded-t-lg pb-[calc(env(safe-area-inset-bottom)+1rem)]">
          <SheetHeader className="pr-12">
            <SheetTitle>Install Live Pads</SheetTitle>
            <SheetDescription>
              Installed, it opens full screen, keeps the packs saved for offline use and is harder to close by accident on stage.
            </SheetDescription>
          </SheetHeader>
          <div className="px-4">{instructionsOpen && <InstallInstructions platform={detectPlatform()} />}</div>
        </SheetContent>
      </Sheet>
    </>
  );
}

function InstallInstructions({ platform }: { platform: Platform }) {
  switch (platform) {
    case "ios":
      return (
        <Steps>
          <Step icon={<Share />}>Tap the Share button in the browser toolbar.</Step>
          <Step icon={<SquarePlus />}>Choose “Add to Home Screen”.</Step>
          <Step>Tap “Add”, then open Live Pads from the home screen.</Step>
        </Steps>
      );
    case "mac-safari":
      return (
        <Steps>
          <Step>In the menu bar, choose File → Add to Dock.</Step>
        </Steps>
      );
    case "android-firefox":
      return (
        <Steps>
          <Step icon={<EllipsisVertical />}>Open the browser menu.</Step>
          <Step>Choose “Install” (or “Add app to Home screen”).</Step>
        </Steps>
      );
    case "desktop-firefox":
      return <p className="text-sm text-muted-foreground">Firefox cannot install web apps. Open this page in Chrome, Edge or Safari to install it.</p>;
    default:
      return (
        <Steps>
          <Step icon={<EllipsisVertical />}>Open the browser menu.</Step>
          <Step>Choose “Install app” or “Add to Home screen”.</Step>
        </Steps>
      );
  }
}

function Steps({ children }: { children: ReactNode }) {
  return <ol className="space-y-3 text-sm [counter-reset:step]">{children}</ol>;
}

function Step({ icon, children }: { icon?: ReactNode; children: ReactNode }) {
  return (
    <li className="flex items-center gap-3 [counter-increment:step]">
      <span className="well flex size-9 shrink-0 items-center justify-center rounded-lg font-mono text-xs text-signal [&_svg]:size-4">
        {icon ?? <span className="before:content-[counter(step)]" />}
      </span>
      <span className="text-foreground/90">{children}</span>
    </li>
  );
}

function detectPlatform(): Platform {
  const agent = navigator.userAgent;
  const isIpadWithDesktopAgent = /Macintosh/.test(agent) && navigator.maxTouchPoints > 1;
  if (/iPhone|iPad|iPod/.test(agent) || isIpadWithDesktopAgent) return "ios";
  if (/Firefox/.test(agent)) return /Android/.test(agent) ? "android-firefox" : "desktop-firefox";
  if (/Macintosh/.test(agent) && /Safari/.test(agent) && !/Chrome|Chromium|Edg/.test(agent)) return "mac-safari";
  return "other";
}
