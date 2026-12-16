import { assetUrl, type Pack } from "@/lib/pads";

export type OfflineStatus = "unsupported" | "none" | "partial" | "complete";

const AUDIO_CACHE = "live-pads-audio";

/**
 * Whether the browser can store pads for offline use (Cache Storage needs HTTPS or localhost).
 */
export function isOfflineSupported(): boolean {
  return typeof window !== "undefined" && "caches" in window;
}

/**
 * Tells how many of the pack's pads are stored on the device.
 */
export async function getOfflineStatus(pack: Pack): Promise<OfflineStatus> {
  if (!isOfflineSupported()) return "unsupported";
  const cache = await caches.open(AUDIO_CACHE);
  const matches = await Promise.all(pack.pads.map((pad) => cache.match(assetUrl(pad.url))));
  const stored = matches.filter(Boolean).length;
  if (stored === 0) return "none";
  return stored === pack.pads.length ? "complete" : "partial";
}

/**
 * Downloads every pad of the pack that is not stored yet, one at a time.
 * @param onProgress Called after each pad with the number of pads stored so far.
 */
export async function downloadPack(pack: Pack, onProgress: (stored: number) => void) {
  await navigator.storage?.persist?.();
  const cache = await caches.open(AUDIO_CACHE);
  let stored = 0;
  for (const pad of pack.pads) {
    const url = assetUrl(pad.url);
    if (!(await cache.match(url))) await cache.add(url);
    onProgress(++stored);
  }
}

/**
 * Removes the pack's pads from the device.
 */
export async function removePack(pack: Pack) {
  const cache = await caches.open(AUDIO_CACHE);
  await Promise.all(pack.pads.map((pad) => cache.delete(assetUrl(pad.url))));
}

/**
 * Deletes stored pads that are no longer published, such as old versions of re-recorded pads.
 */
export async function pruneAudioCache(packs: Pack[]) {
  if (!isOfflineSupported()) return;
  const published = new Set(packs.flatMap((pack) => pack.pads.map((pad) => new URL(assetUrl(pad.url), location.href).href)));
  const cache = await caches.open(AUDIO_CACHE);
  const requests = await cache.keys();
  await Promise.all(requests.filter((request) => !published.has(request.url)).map((request) => cache.delete(request)));
}
