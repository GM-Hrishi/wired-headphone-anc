"use strict";

// Play and sample on the same render clock. Different sweeps help reject
// echoes that arrive during the following measurement.
function makeProbe(rate) {
  const signal = new Float32Array(Math.ceil(1.9 * rate));
  const starts = [.2, .72, 1.35].map(t => Math.round(t * rate));
  const length = Math.round(.04 * rate);
  starts.forEach((start, k) => {
    const from = [600, 5400, 1200][k];
    const to = [5400, 600, 4800][k];
    for (let i = 0; i < length; i++) {
      const phase = 2 * Math.PI * i / rate * (from + (to - from) * i / (2 * length));
      const fade = Math.min(1, i / (.003 * rate), (length - 1 - i) / (.003 * rate));
      signal[start + i] = .02 * fade * Math.sin(phase);
    }
  });
  return { signal, starts, length, rate };
}

function estimateDelay(probe, recorded) {
  const { signal, starts, length, rate } = probe;
  if (recorded.length !== signal.length || recorded.some(v => !Number.isFinite(v) || Math.abs(v) >= .999)) return null;
  const stride = Math.max(1, Math.floor(rate / 16000));
  const delays = [];
  for (const start of starts) {
    const scores = new Float32Array(Math.floor(.4 * rate / stride) + 1);
    let best = 0;
    let power = 0;
    for (let i = 0; i < length; i += stride) power += signal[start + i] ** 2;
    for (let lag = 0; lag < scores.length; lag++) {
      let cross = 0;
      let energy = 0;
      const offset = start + lag * stride;
      for (let i = 0; i < length; i += stride) {
        const sample = recorded[offset + i];
        cross += signal[start + i] * sample;
        energy += sample * sample;
      }
      if (energy > 1e-12) scores[lag] = Math.abs(cross) / Math.sqrt(power * energy);
      if (scores[lag] > scores[best]) best = lag;
    }
    // Reject weak matches, competing paths and peaks at search boundaries.
    if (!best || best === scores.length - 1 || scores[best] < .22) return null;
    if (scores.some((v, i) => Math.abs(i - best) * stride > .002 * rate && v > .75 * scores[best])) return null;
    delays.push(1000 * best * stride / rate);
  }
  delays.sort((a, b) => a - b);
  return delays[2] - delays[0] <= 2 ? delays : null;
}

if (typeof module !== "undefined") module.exports = { makeProbe, estimateDelay };
