// node voice.mjs recording.mp3 -> voiceover.wav: lays the recording into the film as
// described in src/timeline.js, then plays it at SPEED with the pitch kept. Nothing removed.
import { execFileSync } from "node:child_process";
import { DURATION, LENGTH, SPEED, START, PAUSES } from "./src/timeline.js";

const cuts = [START, ...PAUSES.map(([at]) => at), null];
const f = 0.02; // fades sit inside silence and only avoid clicks
const parts = cuts.slice(0, -1).map((a, i) => {
  const b = cuts[i + 1];
  const end = b === null ? "" : `:end=${b}`;
  const tail = b === null ? "" : `,afade=t=out:st=${(b - a - f).toFixed(3)}:d=${f},apad=pad_dur=${PAUSES[i][1]}`;
  return `[s${i}]atrim=start=${a}${end},asetpts=PTS-STARTPTS,afade=t=in:d=${f}${tail}[p${i}]`;
});
const n = parts.length;
const graph = [
  `[0:a]aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=mono,highpass=f=70,asplit=${n}${parts.map((_, i) => `[s${i}]`).join("")}`,
  ...parts,
  `${parts.map((_, i) => `[p${i}]`).join("")}concat=n=${n}:v=0:a=1,volume=2.5dB,alimiter=limit=0.79:attack=3:release=80:level=false:latency=true,apad,atrim=end=${DURATION},atempo=${SPEED},apad,atrim=end_sample=${LENGTH * 48000}[out]`,
].join(";");
execFileSync("ffmpeg", ["-v", "error", "-y", "-i", process.argv[2] ?? "recording.mp3", "-filter_complex", graph, "-map", "[out]", "-c:a", "pcm_s16le", "voiceover.wav"], { stdio: "inherit" });
