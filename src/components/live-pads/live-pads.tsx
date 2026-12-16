"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { useOfflinePacks } from "@/hooks/use-offline-packs";
import { usePersistentState } from "@/hooks/use-persistent-state";
import { useWakeLock } from "@/hooks/use-wake-lock";
import { PadEngine } from "@/lib/audio/pad-engine";
import { assetUrl, findPad, PACKS, type Pad } from "@/lib/pads";
import { AppHeader } from "./app-header";
import { faderToGain, MixerPanel } from "./mixer-panel";
import { NowPlaying } from "./now-playing";
import { PackSelector } from "./pack-selector";
import { PadGrid } from "./pad-grid";

const DEFAULT_FADE_SECONDS = 6;
const DEFAULT_VOLUME = 0.85;

/**
 * The pad player screen: header, now playing display, pack selector, pad grid and mixer.
 */
export function LivePads() {
  const [engine] = useState(() => new PadEngine());
  const snapshot = useSyncExternalStore(engine.subscribe, engine.getSnapshot, engine.getSnapshot);
  const wakeLock = useWakeLock();
  const offline = useOfflinePacks(PACKS);

  const [fadeSeconds, setFadeSeconds] = usePersistentState("fade-seconds", DEFAULT_FADE_SECONDS);
  const [volume, setVolume] = usePersistentState("volume", DEFAULT_VOLUME);
  const [tone, setTone] = usePersistentState("tone", 0);
  const [savedPackId, setSelectedPackId] = usePersistentState("pack", PACKS[0]?.id ?? "");
  const selectedPack = PACKS.find((pack) => pack.id === savedPackId) ?? PACKS[0];
  const [updateReady, setUpdateReady] = useState(false);

  useEffect(() => engine.setFadeSeconds(fadeSeconds), [engine, fadeSeconds]);
  useEffect(() => engine.setVolume(faderToGain(volume)), [engine, volume]);
  useEffect(() => engine.setTone(tone), [engine, tone]);

  useEffect(() => {
    const resume = () => engine.resume();
    document.addEventListener("pointerdown", resume);
    document.addEventListener("visibilitychange", resume);
    return () => {
      document.removeEventListener("pointerdown", resume);
      document.removeEventListener("visibilitychange", resume);
    };
  }, [engine]);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;

    let hasPreviousVersion = navigator.serviceWorker.controller !== null;
    const handleNewVersion = () => {
      if (hasPreviousVersion) setUpdateReady(true);
      hasPreviousVersion = true;
    };
    navigator.serviceWorker.addEventListener("controllerchange", handleNewVersion);

    const registration = navigator.serviceWorker.register(assetUrl("sw.js"), { scope: assetUrl("") });
    registration.catch((error: unknown) => console.error("Service worker registration failed", error));

    const checkForUpdate = () => {
      if (document.visibilityState !== "visible") return;
      registration
        .then((current) => current.update())
        .catch((error: unknown) => console.warn("Update check failed", error));
    };
    document.addEventListener("visibilitychange", checkForUpdate);

    return () => {
      navigator.serviceWorker.removeEventListener("controllerchange", handleNewVersion);
      document.removeEventListener("visibilitychange", checkForUpdate);
    };
  }, []);

  const idle = snapshot.voices.length === 0 && snapshot.loadingPadId === null;
  useEffect(() => {
    if (updateReady && idle) location.reload();
  }, [updateReady, idle]);

  const handlePadPress = (pad: Pad) => {
    engine.toggle(pad).catch((error: unknown) => {
      console.error(error);
      toast.error(`Could not play ${pad.key}. ${navigator.onLine ? "Try again." : "You are offline and this pack is not saved on the device."}`);
    });
  };

  const playingPackIds = snapshot.voices
    .filter((voice) => voice.phase !== "fading-out")
    .map((voice) => findPad(voice.padId)?.pack.id)
    .filter((packId): packId is string => packId !== undefined);

  return (
    <main className="mx-auto flex min-h-dvh max-w-[1400px] flex-col gap-3 px-[max(1rem,env(safe-area-inset-left))] pt-[calc(env(safe-area-inset-top)+1.5rem)] pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:gap-4 lg:px-6 lg:py-5">
      <AppHeader wakeLock={wakeLock} />

      <div className="flex flex-1 flex-col gap-3 sm:gap-4 lg:flex-row">
        <div className="flex min-w-0 flex-1 flex-col gap-3 sm:gap-4">
          <NowPlaying snapshot={snapshot} onStop={() => engine.stop()} />

          {selectedPack ? (
            <>
              <PackSelector
                packs={PACKS}
                selectedPackId={selectedPack.id}
                playingPackIds={playingPackIds}
                offline={offline.states}
                onSelect={setSelectedPackId}
                onDownload={offline.download}
                onRemove={offline.remove}
              />
              <PadGrid pack={selectedPack} snapshot={snapshot} onPadPress={handlePadPress} />
            </>
          ) : (
            <div className="panel flex flex-1 items-center justify-center rounded-2xl p-6 text-center text-sm text-muted-foreground">
              No pads yet. Add WAV files to the repository as pads/&lt;PACK&gt;/&lt;KEY&gt;.wav.
            </div>
          )}
        </div>

        <MixerPanel
          fadeSeconds={fadeSeconds}
          onFadeSecondsChange={setFadeSeconds}
          tone={tone}
          onToneChange={setTone}
          volume={volume}
          onVolumeChange={setVolume}
          getAnalysers={engine.getAnalysers}
        />
      </div>
    </main>
  );
}
