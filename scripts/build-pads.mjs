import { createHash } from "node:crypto";
import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import ffmpegPath from "ffmpeg-static";

const KEYS = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const SOURCE_DIR = "pads";
const OUTPUT_DIR = path.join("public", "pads");
const COVER_DIR = path.join("public", "covers");
const MANIFEST_FILE = path.join("src", "generated", "pads.json");
const AAC_BITRATE = "256k";
const START_OFFSET_SECONDS = 15;
const MAX_DURATION_SECONDS = 180;
const SOURCE_EXTENSIONS = [".wav", ".mp3"];
const COVER_NAME = "_cover";
const COVER_EXTENSIONS = [".jpg", ".jpeg", ".png", ".webp"];
const COVER_SIZE = 256;
const HASH_LENGTH = 10;

const run = promisify(execFile);

/**
 * Turns a pack folder name into a lowercase, URL-safe identifier.
 * @param {string} name Pack folder name.
 * @returns {string}
 */
function slugify(name) {
  return name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/**
 * Lists the names of the sub-directories of a directory, sorted alphabetically.
 * @param {string} directory
 * @returns {Promise<string[]>}
 */
async function listDirectories(directory) {
  if (!existsSync(directory)) return [];
  const entries = await readdir(directory, { withFileTypes: true });
  return entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b));
}

/**
 * Converts an audio file to AAC, keeping MAX_DURATION_SECONDS of audio after skipping the first
 * START_OFFSET_SECONDS, so a fade-in recorded in the file never reaches the app (the app applies
 * its own fade-in and loops the audio). Writes through a temporary file so an interrupted
 * conversion never leaves a broken output behind.
 * @param {string} source WAV or MP3 file path.
 * @param {string} target M4A file path.
 */
async function convertToAac(source, target) {
  const temporary = `${target}.${process.pid}.tmp.m4a`;
  await run(ffmpegPath, [
    "-y", "-v", "error",
    "-ss", String(START_OFFSET_SECONDS),
    "-i", source,
    "-t", String(MAX_DURATION_SECONDS),
    "-map", "0:a:0", "-map_metadata", "-1", "-map_chapters", "-1",
    "-c:a", "aac", "-b:a", AAC_BITRATE,
    "-movflags", "+faststart",
    temporary,
  ]);
  await rename(temporary, target);
}

/**
 * Writes a small square JPEG of the pack cover to the covers folder.
 * @param {string} source Cover image path.
 * @param {string} target JPEG file path.
 */
async function createCover(source, target) {
  await run(ffmpegPath, [
    "-y", "-v", "error",
    "-i", source,
    "-vf", `scale=${COVER_SIZE}:${COVER_SIZE}:force_original_aspect_ratio=increase,crop=${COVER_SIZE}:${COVER_SIZE}`,
    "-q:v", "3",
    target,
  ]);
}

/**
 * Builds the cover of a pack from its "_cover" image, if the pack has one.
 * @param {string} packDir Pack folder path.
 * @param {string} packId Pack identifier.
 * @returns {Promise<string | undefined>} Cover path relative to the site root.
 */
async function buildCover(packDir, packId) {
  const coverFile = (await readdir(packDir)).find((file) => {
    const { name, ext } = path.parse(file);
    return name === COVER_NAME && COVER_EXTENSIONS.includes(ext.toLowerCase());
  });
  if (!coverFile) return undefined;

  const source = path.join(packDir, coverFile);
  const hash = createHash("sha256").update(await readFile(source)).digest("hex").slice(0, HASH_LENGTH);
  const outputName = `${packId}.${hash}.jpg`;
  await createCover(source, path.join(COVER_DIR, outputName));
  return `covers/${outputName}`;
}

/**
 * Builds one pack: converts each of its audio files and returns the pack entry for the manifest.
 * The output file name carries a hash of the source content and of the conversion settings, so a
 * re-recorded pad or a settings change gets a new URL, and unchanged pads are not converted again.
 * @param {string} packName Pack folder name inside the source directory.
 */
async function buildPack(packName) {
  const packId = slugify(packName);
  const packDir = path.join(SOURCE_DIR, packName);
  const files = (await readdir(packDir)).filter((file) => SOURCE_EXTENSIONS.includes(path.extname(file).toLowerCase()));
  const invalid = files.filter((file) => !KEYS.includes(path.parse(file).name));
  if (invalid.length > 0) {
    throw new Error(
      `Invalid pad file name(s) in "${packDir}": ${invalid.join(", ")}. ` +
        `Name each file after its key: ${KEYS.join(", ")} (e.g. "C#.wav").`,
    );
  }

  const outputDir = path.join(OUTPUT_DIR, packId);
  await mkdir(outputDir, { recursive: true });

  const pads = [];
  for (const file of files) {
    const key = path.parse(file).name;
    const source = path.join(packDir, file);
    const hash = createHash("sha256")
      .update(`${AAC_BITRATE}:${START_OFFSET_SECONDS}:${MAX_DURATION_SECONDS}:`)
      .update(await readFile(source))
      .digest("hex")
      .slice(0, HASH_LENGTH);
    const outputName = `${key.replace("#", "s")}.${hash}.m4a`;
    const target = path.join(outputDir, outputName);

    if (!existsSync(target)) {
      console.log(`  converting ${source}`);
      await convertToAac(source, target);
    }

    pads.push({
      id: `${packId}/${key}`,
      key,
      url: `pads/${packId}/${outputName}`,
      size: (await stat(target)).size,
    });
  }

  pads.sort((a, b) => KEYS.indexOf(a.key) - KEYS.indexOf(b.key));
  return { id: packId, name: packName, cover: await buildCover(packDir, packId), pads };
}

/**
 * Deletes converted files and pack folders that no longer exist in the manifest.
 * @param {{ id: string, pads: { url: string }[] }[]} packs
 */
async function removeStaleOutputs(packs) {
  const expected = new Set(packs.flatMap((pack) => pack.pads.map((pad) => path.join("public", pad.url))));
  for (const packDir of await listDirectories(OUTPUT_DIR)) {
    const directory = path.join(OUTPUT_DIR, packDir);
    if (!packs.some((pack) => pack.id === packDir)) {
      await rm(directory, { recursive: true, force: true });
      continue;
    }
    for (const file of await readdir(directory)) {
      const filePath = path.join(directory, file);
      if (!expected.has(filePath)) await rm(filePath, { force: true });
    }
  }
}

await rm(COVER_DIR, { recursive: true, force: true });
await mkdir(COVER_DIR, { recursive: true });

const packs = [];
for (const packName of await listDirectories(SOURCE_DIR)) {
  const pack = await buildPack(packName);
  if (pack.pads.length > 0) packs.push(pack);
}

await removeStaleOutputs(packs);
await mkdir(path.dirname(MANIFEST_FILE), { recursive: true });
await writeFile(MANIFEST_FILE, `${JSON.stringify({ keys: KEYS, packs }, null, 2)}\n`);

const padCount = packs.reduce((total, pack) => total + pack.pads.length, 0);
console.log(`Pads ready: ${packs.length} pack(s), ${padCount} pad(s).`);
