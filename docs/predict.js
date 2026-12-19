"use strict";

// A regularized linear predictor. Each feature averages a quarter millisecond
// ending at or before the last available sample. No circular history.
function predictNoise(samples, rate, ms) {
  if (samples.length < rate * 2 || !Number.isFinite(ms) || ms <= 0 || ms > 400) return null;
  const stop = Math.min(8 * rate, Math.floor(samples.length / 2));
  const delay = Math.max(1, Math.round(ms * rate / 1000));
  const step = Math.max(1, Math.round(rate / 2000));
  const width = Math.max(1, Math.round(rate / 4000));
  const taps = 24;
  const history = width - 1 + step * (taps - 1);
  const smooth = new Float32Array(samples.length);
  let sum = 0;
  for (let i = 0; i < samples.length; i++) {
    sum += samples[i] - (i < width ? 0 : samples[i - width]);
    smooth[i] = sum / width;
  }

  // Fit only on the prefix. The last training target must precede stop.
  const matrix = Array.from({length: taps}, () => new Float64Array(taps + 1));
  for (let n = history; n + delay < stop; n += step) {
    for (let j = 0; j < taps; j++) {
      const v = smooth[n - j * step];
      const row = matrix[j];
      for (let k = 0; k < taps; k++) row[k] += v * smooth[n - k * step];
      row[taps] += v * samples[n + delay];
    }
  }
  // Positive ridge makes the normal equations invertible even for a pure tone.
  const ridge = .01 * matrix[0][0];
  if (!(ridge > 0)) return null;
  for (let i = 0; i < taps; i++) matrix[i][i] += ridge;
  for (let i = 0; i < taps; i++) {
    const pivot = matrix[i][i];
    for (let k = i; k <= taps; k++) matrix[i][k] /= pivot;
    for (let j = 0; j < taps; j++) {
      if (j === i) continue;
      const factor = matrix[j][i];
      for (let k = i; k <= taps; k++) matrix[j][k] -= factor * matrix[i][k];
    }
  }

  // Freeze the coefficients. The first estimate is issued at stop.
  const weights = matrix.map(row => row[taps]);
  const first = stop + delay;
  const residual = new Float32Array(samples.length - first);
  for (let i = first; i < samples.length; i++) {
    let prediction = 0;
    for (let j = 0; j < taps; j++) prediction += weights[j] * smooth[i - delay - j * step];
    residual[i - first] = samples[i] - prediction;
  }
  return { first, delay, residual };
}

function comparePrediction(samples, rate, ms, baseline) {
  const result = predictNoise(samples, rate, ms);
  if (!result) return null;
  const { first, delay, residual } = result;
  let before = 0, after = 0, fixed = 0;
  for (let i = first; i < samples.length; i++) {
    before += samples[i] ** 2;
    after += residual[i - first] ** 2;
    fixed += (samples[i] - baseline[i - delay]) ** 2;
  }
  if (!(before > 0)) return null;
  const db = power => 10 * Math.log10(power / before);
  return { ms: 1000 * delay / rate, fixed: db(fixed), predicted: db(after) };
}

if (typeof module !== "undefined") module.exports = { predictNoise, comparePrediction };
