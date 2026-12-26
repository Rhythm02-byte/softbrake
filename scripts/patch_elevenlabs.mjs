// Fixes a bug in @elevenlabs/client 1.45.0. Runs after every npm install.
//
// When a call starts, the audio helper first sends { type: "resampler_ready" }. The library reads
// every message as [sound, volume], so that one throws "object is not iterable". The call goes on,
// but each call logs an error. This skips messages that are not sound.
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const FILE = new URL(
  "../node_modules/@elevenlabs/client/dist/platform/web/webAudioAdapter.js",
  import.meta.url,
);
const BROKEN = "const [audioData, maxVolume] = event.data;";
const GUARD = "if (!Array.isArray(event.data)) return; ";

const code = existsSync(FILE) ? readFileSync(FILE, "utf8") : "";
if (code.includes(GUARD)) {
  console.log("ElevenLabs fix: already in place");
} else if (code.includes(BROKEN)) {
  writeFileSync(FILE, code.replace(BROKEN, GUARD + BROKEN));
  console.log("ElevenLabs fix: applied");
} else {
  // A newer version may have fixed it. Never fail an install over this.
  console.warn("ElevenLabs fix: code not found. If calls log no error, delete scripts/patch_elevenlabs.mjs.");
}
