"use strict";

// Offline checks for the exact filter used in Phase Lab. No playback.
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const rumbleReference = require("./docs/rumble.js");

function change(samples, reference, delay) {
  let before = 0;
  let after = 0;
  for (let i = 0; i < samples.length; i++) {
    // A single recording starts with no previous signal.
    const copy = i < delay ? 0 : reference[i - delay];
    before += samples[i] ** 2;
    after += (samples[i] - copy) ** 2;
  }
  if (!before) throw new Error("Cannot measure a silent or empty clip");
  return 10 * Math.log10(after / before);
}

function checkFilter() {
  const rate = 48000;
  const tone = Float32Array.from({ length: rate }, (_, i) => Math.sin(2 * Math.PI * 100 * i / rate));
  const reference = rumbleReference(tone, rate);
  const prefix = tone.slice(0, 1000);
  assert.deepEqual(rumbleReference(prefix, rate), reference.slice(0, prefix.length));
  assert.ok(Math.abs(change(tone, reference, 48) + 1.79) < 0.02);
  assert.ok(change(tone, reference, 96) > 0);
  const loop = rumbleReference(tone, rate, true);
  for (let i = 0; i < 480; i++) {
    assert.ok(Math.abs(loop[i] - reference[rate - 480 + i]) < 0.00001);
  }
  console.log("PASS  Causal prefix, 100 Hz delay response and loop history");
}

function readClip(path) {
  const wav = readFileSync(path);
  const tag = i => wav.toString("latin1", i, i + 4);
  if (tag(0) !== "RIFF" || tag(8) !== "WAVE" || tag(12) !== "fmt " ||
      wav.readUInt32LE(16) !== 16 || wav.readUInt16LE(20) !== 1 ||
      wav.readUInt16LE(22) !== 1 || wav.readUInt16LE(34) !== 16) {
    throw new Error("Expected a mono 16-bit PCM WAV from Live Lab");
  }
  const rate = wav.readUInt32LE(24);
  if (rate <= 400) throw new Error("Sample rate too low for the filter");
  // Skip optional chunks, including the note, without interpreting them.
  for (let i = 36; i + 8 <= wav.length;) {
    const size = wav.readUInt32LE(i + 4);
    if (i + 8 + size > wav.length) break;
    if (tag(i) === "data" && size % 2 === 0) {
      const samples = new Float32Array(size / 2);
      for (let j = 0; j < samples.length; j++) samples[j] = wav.readInt16LE(i + 8 + 2 * j) / 32768;
      return { samples, rate };
    }
    i += 8 + size + size % 2;
  }
  throw new Error("Missing or truncated WAV audio");
}

function checkClip(path, index) {
  const { samples, rate } = readClip(path);
  const reference = rumbleReference(samples, rate);
  console.log("Clip", index + 1, samples.length / rate, "seconds at", rate, "Hz");
  for (const ms of [0, 0.5, 1, 2, 5, 10, 20]) {
    const db = change(samples, reference, Math.round(ms * rate / 1000));
    console.log(ms, "ms", db.toFixed(3), "dB", db > 0 ? "LOUDER" : "");
  }
}

module.exports = readClip;
if (require.main === module) {
  checkFilter();
  process.argv.slice(2).forEach(checkClip);
}
