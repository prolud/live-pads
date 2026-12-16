import manifest from "@/generated/pads.json";

export type Pad = {
  id: string;
  key: string;
  url: string;
  size: number;
};

export type Pack = {
  id: string;
  name: string;
  cover?: string;
  pads: Pad[];
};

export const KEYS: string[] = manifest.keys;
export const PACKS: Pack[] = manifest.packs;

/**
 * Builds the absolute URL of a file published with the app, including the GitHub Pages sub-path.
 * @param path Path relative to the site root, without a leading slash.
 */
export function assetUrl(path: string): string {
  return `${process.env.NEXT_PUBLIC_BASE_PATH}/${path}`;
}

/**
 * Finds a pad and the pack it belongs to by the pad id.
 */
export function findPad(padId: string): { pack: Pack; pad: Pad } | undefined {
  for (const pack of PACKS) {
    const pad = pack.pads.find((candidate) => candidate.id === padId);
    if (pad) return { pack, pad };
  }
  return undefined;
}
