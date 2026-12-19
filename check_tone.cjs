"use strict";
const assert = require("node:assert/strict");
const ToneControl = require("./docs/tone-control.js");
const findHum = require("./docs/hum.js");
const readClip = require("./check_rumble.cjs");

// Drive the production controller through a delayed, attenuating acoustic
// model. The external oscillator is independent of the controller output.
function run({ rate = 48000, ms = 42, gain = .24, hz = 200, amplitude = .002,
               change = false, drop = false, clip = false, seed = 7, target = 200 } = {}) {
  let result;
  const test = new ToneControl(rate, message => { if (!message.stage) result = message; }, target);
  const block = 128;
  const delay = Math.round(rate * ms / 1000);
  assert.ok(delay >= block);
  const played = new Float32Array(rate * 7);
  const input = new Float32Array(block);
  let peak = 0;
  for (let n = 0; n < rate * 6.1; n += block) {
    for (let i = 0; i < block; i++) {
      const t = (n+i) / rate;
      seed = seed * 16807 % 2147483647;
      const noise = .0002 * (seed / 2147483647 - .5);
      const source = amplitude * Math.cos(2 * Math.PI * hz * t + .71);
      const echo = (played[n+i-delay] || 0) * gain * (change && t >= 3 ? -1 : 1);
      input[i] = (drop && t > 3.8 ? 0 : source) + noise + echo;
    }
    if (clip) input[5] = 1;
    const out = played.subarray(n,n+block);
    const running = test.process(input, out);
    for (const v of out) {
      assert.ok(Number.isFinite(v) && Math.abs(v) <= .015000001);
      peak = Math.max(peak, Math.abs(v));
    }
    if (!running) break;
  }
  assert.ok(result, "controller did not finish");
  assert.equal(test.process(input, input), false);
  assert.ok(input.every(v => v === 0));
  return { ...result, peak };
}

for (const rate of [44100,48000,96000]) {
  for (const ms of [4, 16.7, 50.7, 103, 395]) {
    const result = run({ rate, ms, hz: 200.01 });
    assert.ok(result.changes?.every(v => v < -10 && v > -18), JSON.stringify(result));
    assert.equal(result.levels.length, 5);
    assert.ok(result.levels.every(Number.isFinite));
    assert.equal(result.limited, false);
  }
  for (const hz of [50, 73.26, 99.92, 119.7, 175.73, 220]) {
    const tone = Float32Array.from({length: 2 * rate}, (_, i) => .005 * Math.sin(2 * Math.PI * hz * i / rate));
    const target = findHum(tone, rate);
    assert.ok(target && Math.abs(target - hz) < .02, JSON.stringify({rate,hz,target}));
    const result = run({rate, target, hz});
    assert.ok(result.changes?.every(v => v < -10), JSON.stringify(result));
  }
  assert.equal(findHum(new Float32Array(2*rate),rate),null);
  const drift = Float32Array.from({length: 2*rate}, (_,i) => .01*Math.sin(2*Math.PI*(100+i/rate)*i/rate));
  assert.equal(findHum(drift,rate),null);
  console.log("PASS", rate, "Hz, five delays, independent tone and noise");
}
for (const conditions of [{amplitude:0}, {hz:208}, {gain:0}, {gain:.005},
                          {change:true}, {drop:true}, {clip:true}]) {
  const result = run(conditions);
  assert.ok(result.error, JSON.stringify({conditions,result}));
  if (conditions.clip || conditions.amplitude === 0) assert.equal(result.peak,0);
}
const limited = run({gain:.07});
assert.equal(limited.limited, true);
assert.ok(limited.peak > .0149 && limited.changes.every(v => v < -3));
console.log("PASS missing source, wrong tone, weak path, reversals, dropout, clipping and cap");
console.log("Synthetic 50.7 ms response in dB", run({ms:50.7}).changes.map(v => v.toFixed(2)));
for (const [index, path] of process.argv.slice(2).entries()) {
  const {samples, rate} = readClip(path);
  const matches = [];
  for (let i = 0; i + 2*rate <= samples.length; i += 2*rate) {
    const hz = findHum(samples.subarray(i, i + 2*rate), rate);
    if (hz) matches.push([i/rate,hz.toFixed(2)]);
  }
  console.log("Clip", index+1, "stable windows [second, Hz]", matches);
}
