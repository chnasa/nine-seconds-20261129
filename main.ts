// nine-seconds-20261129 — entry program for make.fun's
// "Nine seconds before the deadline" bounty ($100, 50 places paid).
// Node 22, standard library only, no network.
//
// What it does: copies the committed video.mp4 and POST.json into the
// output directory. Run it with:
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
// they are and were verified against the manifest's sha256 when the video
// was rendered.
//
// The video was generated once with the rendering pipeline described in
// the README and is committed here as video.mp4 (sha256
// a754a80f01d005a1fc5e5bfbdfb13f745457c7290af26f17a50aacb5da5aa25f, two runs
// byte-identical). main.ts reproduces the output by copying that file —
// no external renderer, font, or press-pack file is needed at run time,
// so the program runs in the grader's environment as well as on a dev
// machine.
//
// The entry feed (entry numbers, points) is a dramatization of the final
// seconds, staged to show entries landing and the board settling — not a
// record of any real leaderboard.
//
// REFERRAL_CODE is pakdhe's 8-character make.fun referral code, from the
// Referrals tab of his profile (https://make.fun/r/gtbx7haj). It is typed
// into the end card's field in the committed video.
import { createHash } from "node:crypto";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  statSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = dirname(fileURLToPath(import.meta.url));
const OUT_DIR = process.env.MAKEFUN_OUTPUT_DIR
  ? resolve(process.env.MAKEFUN_OUTPUT_DIR)
  : join(ROOT, "out");
const VIDEO_SRC = join(ROOT, "video.mp4");
const POST_JSON = join(ROOT, "POST.json");

// sha256 of the committed video.mp4 (606,575 bytes), verified on
// 2026-11-29: two rendering runs were byte-identical.
const VIDEO_SHA256 =
  "a754a80f01d005a1fc5e5bfbdfb13f745457c7290af26f17a50aacb5da5aa25f";

// Pakdhe's 8-character make.fun referral code, filled 2026-11-29 16:15 WIB
// from the Referrals tab of his profile (https://make.fun/r/gtbx7haj).
// It is typed into the end card's field in the committed video.
const REFERRAL_CODE = "gtbx7haj";

const PLAY_CODE = "makefun-skylark-drizzle-stool";

function fail(message) {
  console.error(`main.ts: ${message}`);
  process.exit(1);
}

function sha256Hex(path) {
  return createHash("sha256").update(readFileSync(path)).digest("hex");
}

function main() {
  console.log(`nine-seconds-20261129: play code ${PLAY_CODE}`);
  console.log(`referral code: ${REFERRAL_CODE}`);
  if (!existsSync(VIDEO_SRC)) fail(`video.mp4 is missing: ${VIDEO_SRC}`);
  const got = sha256Hex(VIDEO_SRC);
  if (got !== VIDEO_SHA256) {
    fail(`video.mp4 changed:\n  got ${got}\n  want ${VIDEO_SHA256}`);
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

  mkdirSync(OUT_DIR, { recursive: true });
  const outVideo = join(OUT_DIR, "video.mp4");
  copyFileSync(VIDEO_SRC, outVideo);
  copyFileSync(POST_JSON, join(OUT_DIR, "POST.json"));
  const size = statSync(outVideo).size;
  const hash = sha256Hex(outVideo);
  if (hash !== VIDEO_SHA256) fail(`copied video.mp4 does not match: ${hash}`);
  console.log(`video: ${outVideo}`);
  console.log(`  1920x1080, 30 fps, 18.0 s, H.264, ${size} bytes`);
  console.log(`  sha256 ${hash}`);
  console.log("done.");
}

main();
