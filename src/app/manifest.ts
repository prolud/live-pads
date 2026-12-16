import type { MetadataRoute } from "next";

export const dynamic = "force-static";

/**
 * Web app manifest that lets the app be installed on the home screen and run full screen.
 * Paths are relative so they resolve under the GitHub Pages sub-path.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Live Pads",
    short_name: "Live Pads",
    description: "Ambient pad player for live performance.",
    start_url: "./",
    scope: "./",
    display: "standalone",
    orientation: "any",
    background_color: "#2e2f3a",
    theme_color: "#2e2f3a",
    icons: [
      { src: "icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
