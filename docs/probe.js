// Output only the precomputed test signal. Never mix in microphone samples.
class TimingProbe extends AudioWorkletProcessor {
  constructor(options) {
    super();
    this.signal = options.processorOptions.signal;
    this.recorded = new Float32Array(this.signal.length);
    this.position = 0;
  }

  process(inputs, outputs) {
    const mic = inputs[0][0];
    const out = outputs[0][0];
    const end = Math.min(this.position + out.length, this.signal.length);
    out.set(this.signal.subarray(this.position, end));
    if (mic) this.recorded.set(mic.subarray(0, end - this.position), this.position);
    this.position = end;
    if (end < this.signal.length) return true;
    this.port.postMessage(this.recorded, [this.recorded.buffer]);
    return false;
  }
}
registerProcessor("timing-probe", TimingProbe);
