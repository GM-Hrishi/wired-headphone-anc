"use strict";

// A bounded experiment at one frequency. A complex pair [a,b] represents
// a*cos(wt) + b*sin(wt). The secondary path rotates and scales that pair.
const add = ([a,b], [c,d]) => [a+c, b+d];
const sub = ([a,b], [c,d]) => [a-c, b-d];
const scale = ([a,b], k) => [a*k, b*k];
const size = ([a,b]) => Math.hypot(a,b);
const rotate = ([a,b], angle) => [
  a*Math.cos(angle) - b*Math.sin(angle), a*Math.sin(angle) + b*Math.cos(angle)
];
const angle = ([a,b]) => Math.atan2(b,a);
const difference = (a,b) => angle(rotate(a, -angle(b)));
const pilot = .005, limit = .015;
const unstable = "The source or path changed. Keep everything still and try again in a quiet room.";
const weak = "Weak or inconsistent earbud response. Check the mic and move the earbud closer.";

class ToneControl {
  constructor(rate, report, hz = 200) {
    if (!Number.isFinite(hz) || hz < 50 || hz > 220) throw new RangeError("Invalid target frequency");
    this.hz = hz;
    this.rate = rate;
    this.report = report;
    this.slot = Math.round(.75 * rate);
    this.window = Math.round(Math.round(.1 * hz) * rate / hz);
    this.start = Math.round(.5 * rate);
    this.ramp = Math.round(.02 * rate);
    this.n = 0;
    this.drive = [0,0];
    this.blocks = [];
    this.resetWindow();
  }

  resetWindow() {
    this.x = this.y = this.energy = 0;
  }

  stop(error) {
    this.done = true;
    this.drive = [0,0];
    this.report({ error });
  }

  measure(index) {
    const value = scale([this.x,this.y], 2 / this.window);
    const power = this.energy / this.window;
    this.resetWindow();
    if (power < 1e-14) return this.stop("No microphone signal. Check the input.");
    if (index === 0 && (size(value) < 1e-5 || size(value)**2 < .06 * power)) {
      return this.stop("No clear target tone. Check that the source is still running and the cable mic is active.");
    }
    if (!this.half) {
      this.half = value;
      return;
    }
    const mean = scale(add(this.half, value), .5);
    const base = index === 0 ? size(mean) : size(this.blocks[0].mean);
    const amplitude = Math.sqrt((size(this.half)**2 + size(value)**2) / 2);
    if (size(sub(this.half, value)) > .25 * Math.max(base, amplitude)) return this.stop(unstable);
    this.half = null;
    this.blocks.push({mean, amplitude});
    if (index === 0) this.report({stage: "Checking the earbud response…"});
    if ((index === 1 || index === 2) && amplitude > 10 * base) {
      return this.stop("The probe dominated the source. Move the earbud slightly away from the mic.");
    }
    if (index === 3) {
      const [off, plus, minus] = this.blocks.map(b => b.mean);
      const drift = difference(mean, off);
      if (Math.abs(drift) > .9 || Math.abs(size(mean) / base - 1) > .15) return this.stop(unstable);
      this.step = drift / 3;
      // Estimate the earbud response to +pilot and -pilot independently.
      const a = sub(plus, rotate(off, this.step));
      const b = sub(rotate(mean, -this.step), minus);
      this.path = scale(add(a,b), .5);
      if (size(this.path) < .15 * base || size(sub(a,b)) > .3 * size(this.path)) return this.stop(weak);
    }
    if (index === 4 || index === 6) {
      const previous = this.blocks[index - 1].mean;
      if (amplitude >= size(previous)) return this.stop("The tone did not decrease. Output stopped. Check placement.");
      const expected = scale(rotate(previous, this.step), 1 - this.fraction);
      if (size(sub(mean, expected)) > .4 * base) return this.stop(unstable);
    }
    if (index === 5 || index === 7) {
      const prior = this.blocks[index - 2].mean;
      if (size(sub(mean, rotate(prior, 2 * this.step))) > .22 * base) return this.stop(unstable);
      this.step = difference(mean, prior) / 2;
    }
    if (index === 7) {
      const levels = this.blocks.map(b => b.amplitude);
      const changes = [4,6].map(i => 20 * Math.log10(
        levels[i] / Math.sqrt((levels[i-1]**2 + levels[i+1]**2) / 2)
      ));
      if (changes.some(v => !Number.isFinite(v) || v < -35)) return this.stop(unstable);
      this.done = true;
      this.report({
        changes,
        levels: levels.slice(3).map(amplitude => 20 * Math.log10(amplitude / Math.SQRT2)),
        limited: !!this.limited
      });
    }
  }

  nextDrive(index) {
    if (index === 1) return [pilot,0];
    if (index === 2) return [-pilot,0];
    if (index !== 4 && index !== 6) return [0,0];
    this.report({stage: index === 4 ? "First cancellation check…" : "Second cancellation check…"});
    const source = this.blocks[index - 1].mean;
    const desired = .8 * pilot * size(source) / size(this.path);
    const amplitude = Math.min(limit, desired);
    if (desired > limit) this.limited = true;
    this.fraction = .8 * amplitude / desired;
    const phase = angle(source) + this.step - angle(this.path);
    return [-amplitude * Math.cos(phase), -amplitude * Math.sin(phase)];
  }

  process(input, output) {
    output.fill(0);
    if (this.done) return false;
    if (!input || input.length !== output.length) {
      this.stop("Microphone interrupted.");
      return false;
    }
    for (let i = 0; i < output.length && !this.done; i++, this.n++) {
      const sample = input[i];
      if (!Number.isFinite(sample) || Math.abs(sample) >= .98) {
        this.stop("Input overloaded. Lower the source level.");
        break;
      }
      const t = this.n % this.slot;
      const index = Math.floor(this.n / this.slot);
      if (!t) this.drive = this.nextDrive(index);
      const phase = 2 * Math.PI * this.hz * this.n / this.rate;
      const c = Math.cos(phase), s = Math.sin(phase);
      // Only a synthesized, capped sine can reach the output. No mic passthrough.
      const envelope = Math.min(1, t / this.ramp, (this.slot - 1 - t) / this.ramp);
      const out = envelope * (this.drive[0] * c + this.drive[1] * s);
      if (!Number.isFinite(out) || index > 7) {
        this.stop("Invalid calibration.");
        break;
      }
      output[i] = Math.max(-limit, Math.min(limit, out));
      const cursor = t - this.start;
      if (cursor >= 0 && cursor < this.window * 2) {
        this.x += sample * c;
        this.y += sample * s;
        this.energy += sample * sample;
        if ((cursor + 1) % this.window === 0) this.measure(index);
      }
    }
    return !this.done;
  }
}

if (typeof module !== "undefined") module.exports = ToneControl;
if (typeof AudioWorkletProcessor !== "undefined") {
  registerProcessor("tone-control", class extends AudioWorkletProcessor {
    constructor(options) {
      super();
      this.test = new ToneControl(sampleRate, message => this.port.postMessage(message), options.processorOptions.hz);
    }
    process(inputs, outputs) {
      return this.test.process(inputs[0][0], outputs[0][0]);
    }
  });
}
