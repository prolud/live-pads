import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const OUT_DIR = "out";
const SW_FILE = "sw.js";
const TEMPLATE_FILE = path.join("scripts", "service-worker.js");
const EXCLUDED_DIRS = ["pads"];

/**
 * Lists every file of the static export, relative to its root, except the pad audio files
 * (cached only when the user makes a pack available offline) and the service worker itself.
 * @param {string} directory
 * @returns {Promise<string[]>}
 */
async function listShellFiles(directory = "") {
  const entries = await readdir(path.join(OUT_DIR, directory), { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const relative = path.posix.join(directory, entry.name);
    if (entry.isDirectory()) {
      if (!EXCLUDED_DIRS.includes(relative)) files.push(...(await listShellFiles(relative)));
    } else if (relative !== SW_FILE) {
      files.push(relative);
    }
  }
  return files;
}

const files = (await listShellFiles()).sort();
const hash = createHash("sha256");
for (const file of files) hash.update(file).update(await readFile(path.join(OUT_DIR, file)));

const precacheUrls = ["./", ...files.map((file) => `./${file}`)];
const template = await readFile(TEMPLATE_FILE, "utf8");
const header =
  `const SHELL_VERSION = ${JSON.stringify(hash.digest("hex").slice(0, 12))};\n` +
  `const PRECACHE_URLS = ${JSON.stringify(precacheUrls)};\n\n`;

await writeFile(path.join(OUT_DIR, SW_FILE), header + template);
console.log(`Service worker generated with ${precacheUrls.length} precached URLs.`);
