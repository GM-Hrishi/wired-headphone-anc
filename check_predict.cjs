"use strict";

const assert = require("node:assert/strict");
const { predictNoise, comparePrediction } = require("./docs/predict.js");
const rumbleReference = require("./docs/rumble.js");
const readClip = require("./check_rumble.cjs");

for (const rate of [44100, 48000]) {
  const tone = Float32Array.from({length: 4 * rate}, (_, i) => Math.sin(i * 2 * Math.PI * 100 / rate));
  const baseline = rumbleReference(tone, rate);
  const test = comparePrediction(tone, rate, 5, baseline);
  assert.ok(test.predicted < -30 && test.fixed > 4);
  assert.equal(predictNoise(new Float32Array(tone.length), rate, 10), null);
  assert.equal(predictNoise(tone, rate, 0), null);
  const { first, delay, residual } = predictNoise(tone, rate, 5);
  // Changing the future cannot change any estimate already issued.
  const cut = rate * 3;
  const altered = tone.slice();
  altered.fill(.25, cut);
  const second = predictNoise(altered, rate, 5);
  for (let i = first; i < cut + delay; i++) {
    const diff = tone[i] - residual[i - first] - (altered[i] - second.residual[i - first]);
    assert.ok(Math.abs(diff) < 1e-6);
  }
  // A source that disappears can leave a harmful prediction behind.
  altered.fill(0, cut);
  assert.ok(comparePrediction(altered, rate, 5, rumbleReference(altered, rate)).predicted > test.predicted);
  console.log("PASS", rate, "Hz, periodic input, silence, future isolation and tone ending");
}

for (const [index, path] of process.argv.slice(2).entries()) {
  const { samples, rate } = readClip(path);
  const baseline = rumbleReference(samples, rate);
  console.log("Clip", index + 1, " /  ms, fixed dB, predicted dB");
  for (const ms of [.125, .25, .5, 1, 2, 5, 10, 20, 50, 100]) {
    const result = comparePrediction(samples, rate, ms, baseline);
    if (!result) throw new Error("Need two seconds of audio and signal in both parts");
    console.log(ms, result.fixed.toFixed(3), result.predicted.toFixed(3), result.predicted > 0 ? "LOUDER" : "");
  }
}
