#!/usr/bin/env node
/* =========================================================
   Even out the narrator clips after making them.

     npm run level-narrator                      # every clip that needs it
     npm run level-narrator -- path/to/a.mp3     # only these files

   Needs ffmpeg. For each clip in meadow/audio/narrator,
   audio/narrator/abc and audio/narrator/rhymes it trims the quiet
   start and end (so a tap is answered straight away), sets every clip to
   the same loudness (-16 LUFS, peaks under -1.5 dB) and saves mono MP3.
   Clips already trimmed and within 1 LU of that level are left alone,
   so running it again after new clips only touches the new ones.
   ========================================================= */

import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, renameSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIRS = ["meadow/audio/narrator", "audio/narrator/abc", "audio/narrator/rhymes"].map((d) => path.join(root, d));
const TARGET_LUFS = -16;
const TRIM =
  "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.03," +
  "areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.08,areverse";

/** Run ffmpeg and return its log (ffmpeg writes measurements to stderr). */
function ffmpeg(args) {
  const r = spawnSync("ffmpeg", ["-hide_banner", "-nostats", "-y", ...args], { encoding: "utf8" });
  if (r.error) throw new Error("ffmpeg is not installed.");
  if (r.status !== 0) throw new Error(r.stderr.split("\n").slice(-3).join(" "));
  return r.stderr;
}

/**
 * Integrated loudness (LUFS) of a file, optionally after a filter.
 * A word shorter than one 0.4 s measuring block reads as silence (-70), so
 * it is measured again played a few times in a row.
 */
function loudness(file, pre = "") {
  const read = (extra) => {
    const chain = [pre, extra, "ebur128"].filter(Boolean).join(",");
    const log = ffmpeg(["-i", file, "-af", chain, "-f", "null", "-"]);
    const m = log.split("Summary:").pop().match(/I:\s+(-?[\d.]+) LUFS/);
    return m ? Number(m[1]) : null;
  };
  const v = read("");
  return v === null || v <= -69 ? read("aloop=loop=4:size=480000") : v;
}

/** Seconds of quiet before the voice starts. */
function leadSilence(file) {
  const log = ffmpeg(["-i", file, "-af", "silencedetect=n=-45dB:d=0.04", "-f", "null", "-"]);
  const first = log.match(/silence_start: (-?[\d.]+)[\s\S]*?silence_end: ([\d.]+)/);
  return first && Number(first[1]) <= 0.01 ? Number(first[2]) : 0;
}

function level(file) {
  const now = loudness(file);
  if (now !== null && Math.abs(now - TARGET_LUFS) <= 1 && leadSilence(file) <= 0.06) return "kept";
  const trimmed = loudness(file, TRIM);
  if (trimmed === null) throw new Error("could not measure");
  const gain = (TARGET_LUFS - trimmed).toFixed(2);
  const tmp = file + ".tmp.mp3";
  ffmpeg([
    "-i", file,
    "-af", `${TRIM},volume=${gain}dB,alimiter=limit=0.84:level=disabled,aresample=24000`,
    "-ac", "1", "-c:a", "libmp3lame", "-b:a", "64k", "-map_metadata", "-1",
    tmp
  ]);
  renameSync(tmp, file);
  return `${trimmed.toFixed(1)} -> ${loudness(file).toFixed(1)} LUFS`;
}

const args = process.argv.slice(2);
const files = args.length
  ? args.map((a) => path.resolve(a))
  : DIRS.filter((d) => existsSync(d)).flatMap((d) => readdirSync(d).filter((f) => f.endsWith(".mp3")).sort().map((f) => path.join(d, f)));
let failed = 0;
for (const file of files) {
  const name = path.relative(root, file);
  try {
    console.log(`  ${name.padEnd(48)} ${level(file)}`);
  } catch (err) {
    failed++;
    rmSync(file + ".tmp.mp3", { force: true });
    console.error(`  ${name}: ${err.message}`);
  }
}
if (failed) process.exitCode = 1;
