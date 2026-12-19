"use strict";

// Look for a stable 50–220 Hz line in two seconds of input. A time-domain
// box average makes the coarse scan cheap. Verify on the full-rate signal.
function findHum(input, rate) {
  if (input.length !== 2 * rate || input.some(v => !Number.isFinite(v) || Math.abs(v) >= .98)) return null;
  const stride = Math.max(1, Math.floor(rate / 1600));
  const short = new Float64Array(Math.floor(input.length / stride));
  let power = 0;
  for (let i = 0; i < input.length; i++) {
    power += input[i] ** 2;
    if (i < short.length * stride) short[Math.floor(i / stride)] += input[i];
  }
  power /= input.length;
  if (power < 1e-11) return null;
  let best = 0, hz = 0;
  for (let f = 50; f <= 220; f += .5) {
    // Goertzel recurrence for a single spectral bin.
    const coeff = 2 * Math.cos(2 * Math.PI * f * stride / rate);
    let a = 0, b = 0;
    for (let i = 0; i < short.length; i++) {
      const next = short[i] + coeff * a - b;
      b = a;
      a = next;
    }
    const energy = a*a + b*b - coeff*a*b;
    if (energy > best) {
      best = energy;
      hz = f;
    }
  }
  // The phase advance in successive half seconds refines the bin center.
  const angles = [], amplitudes = [];
  for (let k = 0; k < 4; k++) {
    let x = 0, y = 0;
    for (let i = Math.round(k * rate / 2); i < Math.round((k+1) * rate / 2); i++) {
      const angle = 2 * Math.PI * hz * i / rate;
      x += input[i] * Math.cos(angle);
      y -= input[i] * Math.sin(angle);
    }
    amplitudes.push(4 * Math.hypot(x,y) / rate);
    angles.push(Math.atan2(y,x));
  }
  const low = Math.min(...amplitudes);
  if (low < 1e-5 || low**2 < .2 * power || Math.max(...amplitudes) > 1.25 * low) return null;
  const slopes = angles.slice(1).map((v,i) => {
    const d = v - angles[i];
    return Math.atan2(Math.sin(d), Math.cos(d)) / Math.PI;
  });
  if (Math.max(...slopes) - Math.min(...slopes) > .08) return null;
  const refined = hz + (slopes[0] + slopes[1] + slopes[2]) / 3;
  if (refined < 49.99 || refined > 220.01 || Math.abs(refined - hz) > .3) return null;
  return Math.max(50, Math.min(220, refined));
}

if (typeof module !== "undefined") module.exports = findHum;
