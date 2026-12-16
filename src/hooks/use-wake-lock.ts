"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

export type WakeLockStatus = "pending" | "active" | "inactive" | "unsupported";

/**
 * Keeps the screen on while the app is open. The lock is requested again whenever the page
 * becomes visible or the user touches it, because the system releases it when the app goes to
 * the background.
 */
export function useWakeLock(): WakeLockStatus {
  const supported = useSyncExternalStore(subscribeToNothing, () => "wakeLock" in navigator, () => true);
  const [status, setStatus] = useState<WakeLockStatus>("pending");

  useEffect(() => {
    if (!supported) return;

    let sentinel: WakeLockSentinel | null = null;

    const request = async () => {
      if (document.visibilityState !== "visible" || (sentinel && !sentinel.released)) return;
      try {
        sentinel = await navigator.wakeLock.request("screen");
        setStatus("active");
        sentinel.addEventListener("release", () => setStatus("inactive"));
      } catch {
        setStatus("inactive");
      }
    };

    void request();
    document.addEventListener("visibilitychange", request);
    document.addEventListener("pointerdown", request);
    return () => {
      document.removeEventListener("visibilitychange", request);
      document.removeEventListener("pointerdown", request);
      void sentinel?.release();
    };
  }, [supported]);

  return supported ? status : "unsupported";
}

function subscribeToNothing() {
  return () => {};
}
