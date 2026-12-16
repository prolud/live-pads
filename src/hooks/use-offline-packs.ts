"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { downloadPack, getOfflineStatus, pruneAudioCache, removePack, type OfflineStatus } from "@/lib/offline-packs";
import type { Pack } from "@/lib/pads";

export type PackOfflineState = {
  status: OfflineStatus;
  downloaded?: number;
};

/**
 * Offline state of every pack, with actions to download a pack to the device or remove it.
 */
export function useOfflinePacks(packs: Pack[]) {
  const [states, setStates] = useState<Record<string, PackOfflineState>>({});

  const setPackState = useCallback((packId: string, state: PackOfflineState) => {
    setStates((current) => ({ ...current, [packId]: state }));
  }, []);

  const refresh = useCallback(
    async (pack: Pack) => setPackState(pack.id, { status: await getOfflineStatus(pack) }),
    [setPackState],
  );

  useEffect(() => {
    void pruneAudioCache(packs).then(() => Promise.all(packs.map(refresh)));
  }, [packs, refresh]);

  const download = useCallback(
    async (pack: Pack) => {
      setPackState(pack.id, { status: "partial", downloaded: 0 });
      try {
        await downloadPack(pack, (downloaded) => setPackState(pack.id, { status: "partial", downloaded }));
        toast.success(`${pack.name} is available offline.`);
      } catch (error) {
        console.error(error);
        toast.error(`Could not download ${pack.name}. Check the connection and try again.`);
      }
      await refresh(pack);
    },
    [refresh, setPackState],
  );

  const remove = useCallback(
    async (pack: Pack) => {
      await removePack(pack);
      await refresh(pack);
    },
    [refresh],
  );

  return { states, download, remove };
}
