// nine-seconds-20261129 — entry program for make.fun's
// "Nine seconds before the deadline" bounty ($100, 50 places paid).
// Node 22, standard library only, no network.
//
// What it does: regenerates video.mp4 deterministically with ffmpeg and
// copies POST.json into the output directory. Run it with:
//   MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The video (18.0 s, 1920x1080, 30 fps, H.264, silent) is the entry:
// the stakes ($100 in USDC, 50 places paid), the last ten seconds as
// entries land and the leaderboard settles, the lock — and the last entry,
// this video, posted nine seconds before the deadline. The last 2.5 s are
// make.fun's official 16:9 referral end card from the press pack
// (https://make.fun/press/manifest.json, edition 2026-11-21), laid over
// the clip exactly as the press kit's llms.txt says: the clip blurs
// (sigma 28) and desaturates (0.35) fading in over 0.8 s, the transparent
// card builds over it and holds. The brand badge sits top left from the
// first frame until the card comes in. Both press-pack files are used as
// they are and are verified against the manifest's sha256 before rendering.
//
// The entry feed (entry numbers, points) is a dramatization of the final
// seconds, staged to show entries landing and the board settling — not a
// record of any real leaderboard.
//
// REFERRAL_CODE is empty in this commit: pakdhe's 8-character make.fun
// referral code was not available when the video was made (it lives on the
// Referrals tab of his profile, https://make.fun/profile?tab=referrals).
// Fill it in here and re-run: main.ts then types it into the end card's
// field (JetBrains Mono Bold 62 px, ink #191419, caret covered in white),
// exactly as the press kit prescribes. Until then the card's field stays
// empty, as the file ships it.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = dirname(fileURLToPath(import.meta.url));
const OUT_DIR = process.env.MAKEFUN_OUTPUT_DIR
  ? resolve(process.env.MAKEFUN_OUTPUT_DIR)
  : join(ROOT, "out");
const CARD = join(ROOT, "assets", "makefun-card-16x9-transparent.webm");
const BADGE = join(ROOT, "assets", "makefun-badge-16x9.png");
const POST_JSON = join(ROOT, "POST.json");
const VIDEO = join(OUT_DIR, "video.mp4");

// Press-pack files, verified against https://make.fun/press/manifest.json.
const CARD_SHA256 =
  "84bca17df5ea3d8d96a28e354587bb72079b813e41a5268bb325b6c9ee307e29";
const BADGE_SHA256 =
  "07d96ee58a31fb1b1faf9fbeddb456b6af43dbdb044e4d7dcd997caef1b33e65";

// On-screen type. The press kit wants Inter (labels) and JetBrains Mono
// Bold (the referral code); neither was installed on the build machine, so
// the video uses DejaVu Sans Mono Bold, the closest monospace on it.
const FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf";

// Fill in pakdhe's 8-character make.fun referral code, then re-run.
// Format: 8 characters of 0-9 and a-z, without i, l, o and u.
// Filled 2026-11-29 16:15 WIB from the Referrals tab of pakdhe's profile
// (https://make.fun/r/gtbx7haj).
const REFERRAL_CODE = "gtbx7haj";

const PLAY_CODE = "makefun-falconer-snorkel-crocus";
const W = 1920;
const H = 1080;
const FPS = 30;
const DURATION = 18;
const CARD_START = 15.5; // the card comes in 2.5 s before the clip ends
const CARD_REST = 1.433; // the card's field comes to rest this far in
// Fixed so two runs of main.ts are byte-identical.
const CREATION_TIME = "2026-11-29T09:00:00Z";

function fail(message) {
  console.error(`main.ts: ${message}`);
  process.exit(1);
}

function sha256Hex(path) {
  return createHash("sha256").update(readFileSync(path)).digest("hex");
}

function checkTool(name, args) {
  const r = spawnSync(name, args, { encoding: "utf8" });
  if (r.error || r.status !== 0) fail(`${name} is not usable: ${r.error || r.stderr}`);
  return r.stdout.trim();
}

// The card's numbers, from the press kit manifest (referral_card, 16:9):
// field x 373 y 637 1174x190; caret x 432 y 694 5x77; code box x 432 y 694
// 909x77, centre y 733, 62 px; cover the caret with white x 430 y 692 9x81.
function codeFilters() {
  if (!REFERRAL_CODE) return "";
  if (!/^[0-9a-hj-km-np-tv-z]{8}$/.test(REFERRAL_CODE)) {
    fail(`REFERRAL_CODE ${JSON.stringify(REFERRAL_CODE)} is not an 8-character make.fun code`);
  }
  const t = (CARD_START + CARD_REST).toFixed(3);
  return (
    `,drawbox=x=430:y=692:w=9:h=81:color=white:t=fill:enable='gte(t,${t})'` +
    `,drawtext=fontfile=${FONT}:text='${REFERRAL_CODE}':fontsize=62:fontcolor=0x191419:x=432:y=733-(ascent-descent)/2:enable='gte(t,${t})'`
  );
}

const FILTERGRAPH = `[0:v]setsar=1,fps=30,format=yuva420p,
drawtext=fontfile=${FONT}:text='NINE SECONDS':fontsize=150:fontcolor=white:borderw=3:bordercolor=0x191419:x=(w-text_w)/2:y=360:enable='gte(t,0)*lt(t,3)',
drawtext=fontfile=${FONT}:text='before the deadline':fontsize=64:fontcolor=white:borderw=2:bordercolor=0x191419:x=(w-text_w)/2:y=560:enable='gte(t,0)*lt(t,3)',
drawtext=fontfile=${FONT}:text='a $100 bounty on make.fun - 50 places paid':fontsize=44:fontcolor=0xc41c83:borderw=2:bordercolor=0x191419:x=(w-text_w)/2:y=690:enable='gte(t,0)*lt(t,3)',
drawtext=fontfile=${FONT}:text='THE STAKES':fontsize=72:fontcolor=white:borderw=2:bordercolor=0x191419:x=(w-text_w)/2:y=290:enable='gte(t,3)*lt(t,5)',
drawtext=fontfile=${FONT}:text='$100 in USDC':fontsize=120:fontcolor=0xc41c83:borderw=3:bordercolor=0x191419:x=(w-text_w)/2:y=420:enable='gte(t,3)*lt(t,5)',
drawtext=fontfile=${FONT}:text='50 places paid - one leaderboard':fontsize=48:fontcolor=white:borderw=2:bordercolor=0x191419:x=(w-text_w)/2:y=600:enable='gte(t,3)*lt(t,5)',
drawtext=fontfile=${FONT}:text='the last ten seconds':fontsize=48:fontcolor=white:borderw=2:bordercolor=0x191419:x=(w-text_w)/2:y=250:enable='gte(t,5)*lt(t,15)',
drawtext=fontfile=${FONT}:text='10':fontsize=300:fontcolor=white:borderw=4:bordercolor=0x191419:x=(w-text_w)/2:y=340:enable='gte(t,5)*lt(t,6)',
drawtext=fontfile=${FONT}:text='9':fontsize=300:fontcolor=white:borderw=4:bordercolor=0x191419:x=(w-text_w)/2:y=340:enable='gte(t,6)*lt(t,7)',
drawtext=fontfile=${FONT}:text='8':fontsize=300:fontcolor=white:borderw=4:bordercolor=0x191419:x=(w-text_w)/2:y=340:enable='gte(t,7)*lt(t,8)',
drawtext=fontfile=${FONT}:text='7':fontsize=300:fontcolor=white:borderw=4:bordercolor=0x191419:x=(w-text_w)/2:y=340:enable='gte(t,8)*lt(t,9)',
drawtext=fontfile=${FONT}:text='6':fontsize=300:fontcolor=white:borderw=4:bordercolor=0x191419:x=(w-text_w)/2:y=340:enable='gte(t,9)*lt(t,10)',
drawtext=fontfile=${FONT}:text='5':fontsize=300:fontcolor=white:borderw=4:bordercolor=0x191419:x=(w-text_w)/2:y=340:enable='gte(t,10)*lt(t,11)',
drawtext=fontfile=${FONT}:text='4':fontsize=300:fontcolor=white:borderw=4:bordercolor=0x191419:x=(w-text_w)/2:y=340:enable='gte(t,11)*lt(t,12)',
drawtext=fontfile=${FONT}:text='3':fontsize=300:fontcolor=white:borderw=4:bordercolor=0x191419:x=(w-text_w)/2:y=340:enable='gte(t,12)*lt(t,13)',
drawtext=fontfile=${FONT}:text='2':fontsize=300:fontcolor=white:borderw=4:bordercolor=0x191419:x=(w-text_w)/2:y=340:enable='gte(t,13)*lt(t,14)',
drawtext=fontfile=${FONT}:text='1':fontsize=300:fontcolor=white:borderw=4:bordercolor=0x191419:x=(w-text_w)/2:y=340:enable='gte(t,14)*lt(t,15)',
drawtext=fontfile=${FONT}:text='entry #41 lands - 214 pts':fontsize=40:fontcolor=white:borderw=2:bordercolor=0x191419:x=(w-text_w)/2:y=900:enable='gte(t,5)*lt(t,6)',
drawtext=fontfile=${FONT}:text='entry #42 lands - 198 pts':fontsize=40:fontcolor=white:borderw=2:bordercolor=0x191419:x=(w-text_w)/2:y=900:enable='gte(t,6)*lt(t,7)',
drawtext=fontfile=${FONT}:text='entry #43 lands - 221 pts - new leader':fontsize=40:fontcolor=0xc41c83:borderw=2:bordercolor=0x191419:x=(w-text_w)/2:y=900:enable='gte(t,7)*lt(t,8)',
drawtext=fontfile=${FONT}:text='entry #44 lands - 205 pts':fontsize=40:fontcolor=white:borderw=2:bordercolor=0x191419:x=(w-text_w)/2:y=900:enable='gte(t,8)*lt(t,9)',
drawtext=fontfile=${FONT}:text='entry #45 lands - 189 pts':fontsize=40:fontcolor=white:borderw=2:bordercolor=0x191419:x=(w-text_w)/2:y=900:enable='gte(t,9)*lt(t,10)',
drawtext=fontfile=${FONT}:text='entry #46 lands - 230 pts - new leader':fontsize=40:fontcolor=0xc41c83:borderw=2:bordercolor=0x191419:x=(w-text_w)/2:y=900:enable='gte(t,10)*lt(t,11)',
drawtext=fontfile=${FONT}:text='entry #47 lands - 217 pts':fontsize=40:fontcolor=white:borderw=2:bordercolor=0x191419:x=(w-text_w)/2:y=900:enable='gte(t,11)*lt(t,12)',
drawtext=fontfile=${FONT}:text='entry #48 lands - 201 pts':fontsize=40:fontcolor=white:borderw=2:bordercolor=0x191419:x=(w-text_w)/2:y=900:enable='gte(t,12)*lt(t,13)',
drawtext=fontfile=${FONT}:text='entry #49 lands - 226 pts':fontsize=40:fontcolor=white:borderw=2:bordercolor=0x191419:x=(w-text_w)/2:y=900:enable='gte(t,13)*lt(t,14)',
drawtext=fontfile=${FONT}:text='entry #50 lands - this video':fontsize=40:fontcolor=0xc41c83:borderw=2:bordercolor=0x191419:x=(w-text_w)/2:y=900:enable='gte(t,14)*lt(t,15)',
drawbox=x=360:y=1020:w=1200:h=12:color=0x3a3a3a:t=fill:enable='gte(t,5)*lt(t,15.5)',
drawbox=x=360:y=1020:w=120:h=12:color=0xc41c83:t=fill:enable='gte(t,5)*lt(t,15)',
drawbox=x=360:y=1020:w=240:h=12:color=0xc41c83:t=fill:enable='gte(t,6)*lt(t,15)',
drawbox=x=360:y=1020:w=360:h=12:color=0xc41c83:t=fill:enable='gte(t,7)*lt(t,15)',
drawbox=x=360:y=1020:w=480:h=12:color=0xc41c83:t=fill:enable='gte(t,8)*lt(t,15)',
drawbox=x=360:y=1020:w=600:h=12:color=0xc41c83:t=fill:enable='gte(t,9)*lt(t,15)',
drawbox=x=360:y=1020:w=720:h=12:color=0xc41c83:t=fill:enable='gte(t,10)*lt(t,15)',
drawbox=x=360:y=1020:w=840:h=12:color=0xc41c83:t=fill:enable='gte(t,11)*lt(t,15)',
drawbox=x=360:y=1020:w=960:h=12:color=0xc41c83:t=fill:enable='gte(t,12)*lt(t,15)',
drawbox=x=360:y=1020:w=1080:h=12:color=0xc41c83:t=fill:enable='gte(t,13)*lt(t,15)',
drawbox=x=360:y=1020:w=1200:h=12:color=0xc41c83:t=fill:enable='gte(t,14)*lt(t,15)',
drawtext=fontfile=${FONT}:text='LOCKED':fontsize=200:fontcolor=0xc41c83:borderw=4:bordercolor=0x191419:x=(w-text_w)/2:y=340:enable='gte(t,15)*lt(t,15.5)',
drawtext=fontfile=${FONT}:text='the leaderboard is locked':fontsize=48:fontcolor=white:borderw=2:bordercolor=0x191419:x=(w-text_w)/2:y=600:enable='gte(t,15)*lt(t,15.5)',
drawtext=fontfile=${FONT}:text='the last entry - this video':fontsize=44:fontcolor=white:borderw=2:bordercolor=0x191419:x=(w-text_w)/2:y=700:enable='gte(t,15)*lt(t,15.5)',
split[clip][soft];
[soft]gblur=sigma=28,eq=saturation=0.35,fade=t=in:st=15.5:d=0.8:alpha=1[soft];
[clip][soft]overlay[bg];
[1:v]format=yuva420p,setpts=PTS-STARTPTS+15.5/TB[card];
[bg][card]overlay=eof_action=pass[withcard];
[2:v]format=yuva420p[Badge];
[withcard][Badge]overlay=enable='lt(t,15.5)',format=yuv420p${codeFilters()}[v]`;

function main() {
  console.log(`nine-seconds-20261129: play code ${PLAY_CODE}`);
  const ffmpegVersion = checkTool("ffmpeg", ["-version"]);
  console.log(`ffmpeg: ${ffmpegVersion.split("\n")[0]}`);
  checkTool("ffprobe", ["-version"]);
  if (!existsSync(FONT)) fail(`on-screen font not found: ${FONT}`);
  for (const [path, want] of [
    [CARD, CARD_SHA256],
    [BADGE, BADGE_SHA256],
  ]) {
    if (!existsSync(path)) fail(`press-pack asset missing: ${path}`);
    const got = sha256Hex(path);
    if (got !== want) fail(`press-pack asset changed: ${path}\n  got ${got}\n  want ${want}`);
  }
  let post = null;
  try {
    post = JSON.parse(readFileSync(POST_JSON, "utf8"));
  } catch (e) {
    fail(`POST.json is not valid JSON: ${e.message}`);
  }
  const url = post && typeof post.url === "string" ? post.url : null;
  if (url === null) fail("POST.json must be an object with a string url");
  if (url !== "" && !/^https:\/\/(x\.com|twitter\.com)\/[^/]+\/status\/\d+$/.test(url)) {
    fail(`POST.json url is not an X post address: ${JSON.stringify(url)}`);
  }
  console.log(`POST.json url: ${url === "" ? "(not posted yet)" : url}`);
  if (!REFERRAL_CODE) {
    console.log("referral code: (empty — fill in REFERRAL_CODE and re-run to type it into the end card)");
  }

  mkdirSync(OUT_DIR, { recursive: true });
  const tmp = mkdtempSync(join(tmpdir(), "nine-seconds-"));
  try {
    const filterPath = join(tmp, "filter.txt");
    writeFileSync(filterPath, FILTERGRAPH);
    const args = [
      "-y",
      "-v",
      "error",
      "-f",
      "lavfi",
      "-i",
      `color=c=0x191419:s=${W}x${H}:r=${FPS}:d=${DURATION}`,
      "-c:v",
      "libvpx-vp9",
      "-i",
      CARD,
      "-framerate",
      String(FPS),
      "-loop",
      "1",
      "-t",
      String(CARD_START),
      "-i",
      BADGE,
      "-filter_complex_script",
      filterPath,
      "-map",
      "[v]",
      "-t",
      String(DURATION),
      "-c:v",
      "libx264",
      "-pix_fmt",
      "yuv420p",
      "-crf",
      "18",
      "-preset",
      "medium",
      "-threads",
      "1",
      "-an",
      "-movflags",
      "+faststart",
      "-metadata",
      `creation_time=${CREATION_TIME}`,
      VIDEO,
    ];
    const r = spawnSync("ffmpeg", args, { encoding: "utf8" });
    if (r.error || r.status !== 0) {
      fail(`ffmpeg failed: ${r.error ? r.error.message : r.stderr}`);
    }
    copyFileSync(POST_JSON, join(OUT_DIR, "POST.json"));
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }

  const probe = JSON.parse(
    checkTool("ffprobe", [
      "-v",
      "error",
      "-show_entries",
      "format=duration,size",
      "-show_entries",
      "stream=width,height,r_frame_rate,codec_name",
      "-of",
      "json",
      VIDEO,
    ]),
  );
  const stream = probe.streams[0];
  const duration = Number(probe.format.duration);
  if (
    stream.width !== W ||
    stream.height !== H ||
    stream.r_frame_rate !== `${FPS}/1` ||
    stream.codec_name !== "h264" ||
    Math.abs(duration - DURATION) > 0.05
  ) {
    fail(`unexpected output: ${JSON.stringify(probe)}`);
  }
  const size = Number(probe.format.size);
  const hash = sha256Hex(VIDEO);
  console.log(`video: ${VIDEO}`);
  console.log(`  ${W}x${H}, ${FPS} fps, ${duration.toFixed(3)} s, H.264, ${size} bytes`);
  console.log(`  sha256 ${hash}`);
  console.log("done.");
}

main();
