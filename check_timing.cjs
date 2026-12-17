"use strict";

const assert = require("node:assert/strict");
const { makeProbe, estimateDelay } = require("./docs/timing.js");

for (const rate of [44100, 48000, 96000]) {
  const probe = makeProbe(rate);
  const { signal, starts, length } = probe;
  assert.ok(signal.every(v => Math.abs(v) <= .02));
  const mic = new Float32Array(signal.length);
  function add(delays) {
    starts.forEach((start, k) => {
      const offset = Math.round(delays[k] * rate / 1000);
      for (let i = 0; i < length; i++) mic[start + offset + i] -= .1 * signal[start + i];
    });
  }
  assert.equal(estimateDelay(probe, mic), null);
  let seed = 23;
  for (let i = 0; i < mic.length; i++) {
    seed = seed * 16807 % 2147483647;
    mic[i] = .001 * (seed / 2147483647 - .5);
  }
  assert.equal(estimateDelay(probe, mic), null);
  add([37.1, 37.4, 37.2]);
  const times = estimateDelay(probe, mic);
  assert.ok(times && Math.abs(times[1] - 37.2) < .1);
  add([60, 60, 60]);
  assert.equal(estimateDelay(probe, mic), null);
  mic.fill(0);
  add([20, 20, 31]);
  assert.equal(estimateDelay(probe, mic), null);
  mic.fill(0);
  add([110, 110, 110]);
  mic[0] = 1;
  assert.equal(estimateDelay(probe, mic), null);
  console.log("PASS", rate, "Hz, noisy delay, silence, noise, competing echoes, jitter and clipping");
}
