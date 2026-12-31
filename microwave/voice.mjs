// node voice.mjs recording.m4a -> voiceover.wav: lays the recording into the film as described
// in src/timeline.js. Nothing is removed.
// node voice.mjs recording.m4a hook.m4a 0.4: the first HOOK_END seconds come from a second
// recording instead, from 0.4 s into it.
import { execFileSync } from "node:child_process";
import { renameSync } from "node:fs";
import { LENGTH, START, PAUSES, HOOK_END } from "./src/timeline.js";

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
  `[0:a]aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=mono,adeclip,highpass=f=70,asplit=${n}${parts.map((_, i) => `[s${i}]`).join("")}`,
  ...parts,
  `${parts.map((_, i) => `[p${i}]`).join("")}concat=n=${n}:v=0:a=1,volume=${process.env.VOICE_GAIN ?? 0}dB,alimiter=limit=0.79:attack=3:release=80:level=false:latency=true,apad,atrim=end_sample=${LENGTH * 48000}[out]`,
].join(";");
execFileSync("ffmpeg", ["-v", "error", "-y", "-i", process.argv[2], "-filter_complex", graph, "-map", "[out]", "-c:a", "pcm_s16le", "voiceover.wav"], { stdio: "inherit" });

const [, , , hook, from = "0"] = process.argv;
if (hook) {
  const both = `[1:a]aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=mono,atrim=start=${from}:duration=${HOOK_END},asetpts=PTS-STARTPTS,highpass=f=70,volume=${process.env.HOOK_GAIN ?? process.env.VOICE_GAIN ?? 0}dB,alimiter=limit=0.79:attack=3:release=80:level=false:latency=true,apad,atrim=end_sample=${HOOK_END * 48000}[h];[0:a]aformat=sample_fmts=fltp,atrim=start=${HOOK_END},asetpts=PTS-STARTPTS[r];[h][r]concat=n=2:v=0:a=1[out]`;
  execFileSync("ffmpeg", ["-v", "error", "-y", "-i", "voiceover.wav", "-i", hook, "-filter_complex", both, "-map", "[out]", "-c:a", "pcm_s16le", "voiceover-hook.wav"], { stdio: "inherit" });
  renameSync("voiceover-hook.wav", "voiceover.wav");
}
