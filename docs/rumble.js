"use strict";

// High-pass at 20 Hz, then low-pass at 200 Hz. Both stages use only
// the current sample and the two stored values from the previous sample.
function rumbleReference(samples, rate, loop = false) {
  const slow = 1 - Math.exp(-2 * Math.PI * 20 / rate);
  const fast = 1 - Math.exp(-2 * Math.PI * 200 / rate);
  const reference = new Float32Array(samples.length);
  let baseline = 0;
  let rumble = 0;
  // On repeating playback the preceding loop supplies the filter history.
  const history = loop ? Math.min(samples.length, Math.round(rate / 10)) : 0;
  for (let i = -history; i < samples.length; i++) {
    const sample = samples[i < 0 ? samples.length + i : i];
    baseline += slow * (sample - baseline);
    rumble += fast * (sample - baseline - rumble);
    if (i >= 0) reference[i] = rumble;
  }
  return reference;
}

if (typeof module !== "undefined") module.exports = rumbleReference;
