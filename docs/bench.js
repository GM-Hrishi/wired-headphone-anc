"use strict";

const el = id => document.getElementById(id);
const speakerMode = new URLSearchParams(location.search).has("source");
el(speakerMode ? "source" : "phone").hidden = false;
let active = null;
let ambient = false;

function chooseHum(room) {
  if (active) return;
  ambient = room;
  el("ambient").setAttribute("aria-pressed", String(room));
  el("laptop").setAttribute("aria-pressed", String(!room));
  el("laptopTip").hidden = room;
  el("ambientTip").hidden = !room;
  el("target").textContent = room ? "Room hum at the mic" : "200 Hz at the mic";
  el("answer").textContent = "Ready to set up";
  el("status").textContent = room ? "A two-second scan checks for a steady hum before any output." :
    "Two trials compare the tone with cancellation off and on.";
  el("run").textContent = room ? "Scan and test · 8 seconds" : "Run 6-second test";
  el("report").hidden = el("levels").hidden = true;
  progress(0);
}
el("ambient").onclick = () => chooseHum(true);
el("laptop").onclick = () => chooseHum(false);

function release() {
  const test = active;
  active = null;
  if (!test) return;
  clearTimeout(test.timer);
  cancelAnimationFrame(test.frame);
  test.stream?.getTracks().forEach(track => track.stop());
  test.cancelScan?.();
  test.control?.port.close();
  test.control?.disconnect();
  // Closing the context also stops the speaker oscillator.
  test.audio?.close().catch(() => {});
  el("meterBar").style.transform = "scaleX(0)";
  el("start").hidden = false;
  el("ambient").disabled = el("laptop").disabled = false;
  el("setup").hidden = el("stop").hidden = true;
  el("confirm").checked = el("speakers").checked = false;
  el("confirm").disabled = el("speakers").disabled = false;
  el("run").disabled = el("tone").disabled = true;
  el("tone").textContent = "Start 200 Hz tone";
}

function progress(count) {
  document.querySelectorAll(".steps i").forEach((bar, i) => bar.classList.toggle("filled", i < count));
}

function stop(message = "Test stopped.") {
  if (!active) return;
  release();
  if (speakerMode) {
    el("sourceStatus").textContent = message;
    return;
  }
  el("answer").textContent = "No result";
  el("status").textContent = message;
  el("mic").textContent = "Mic off";
  progress(0);
}

function begin() {
  const test = {};
  active = test;
  test.audio = new AudioContext({latencyHint: "interactive"});
  test.audio.onstatechange = () => {
    if (active === test && test.started && test.audio.state !== "running") stop("Audio interrupted.");
  };
  return test;
}

el("speakers").onchange = () => { el("tone").disabled = !el("speakers").checked; };
el("tone").onclick = async () => {
  if (!speakerMode) return;
  if (active) return stop("Speaker stopped.");
  if (!el("speakers").checked || document.hidden) return;
  try {
    const test = begin();
    el("speakers").disabled = true;
    el("tone").textContent = "Stop tone";
    const audio = test.audio;
    await audio.resume();
    if (active !== test) return;
    test.started = true;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.frequency.value = 200;
    const now = audio.currentTime;
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(.03, now + .1);
    gain.gain.setValueAtTime(.03, now + 44.9);
    gain.gain.linearRampToValueAtTime(0, now + 45);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start(now);
    oscillator.stop(now + 45);
    oscillator.onended = () => { if (active === test) stop("Tone finished."); };
    el("sourceStatus").textContent = "Playing for up to 45 seconds. Run the test on the iPhone now.";
  } catch {
    stop("Unable to start the speaker.");
  }
};

function meter(test) {
  if (active !== test) return;
  test.meter.getFloatTimeDomainData(test.samples);
  let peak = 0;
  for (const sample of test.samples) peak = Math.max(peak, Math.abs(sample));
  const level = Math.max(0, Math.min(1, 1 + 20 * Math.log10(peak) / 90));
  el("meterBar").style.transform = "scaleX(" + level + ")";
  test.frame = requestAnimationFrame(() => meter(test));
}

el("start").onclick = async () => {
  if (speakerMode || active || document.hidden) return;
  let test;
  try {
    test = begin();
    el("ambient").disabled = el("laptop").disabled = true;
    el("target").textContent = ambient ? "Room hum at the mic" : "200 Hz at the mic";
    el("start").hidden = el("levels").hidden = el("report").hidden = true;
    el("report").open = false;
    el("stop").hidden = false;
    el("answer").textContent = "Opening mic…";
    el("status").textContent = "Allow microphone access.";
    el("mic").textContent = "Waiting for input";
    progress(0);
    test.timer = setTimeout(() => { if (active === test) stop("Setup timed out. Try again."); }, 90000);
    test.audio.resume().catch(() => {});
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
    });
    if (active !== test) {
      stream.getTracks().forEach(track => track.stop());
      return;
    }
    test.stream = stream;
    const track = test.track = stream.getAudioTracks()[0];
    track.onended = track.onmute = () => { if (active === test) stop("Mic disconnected or muted."); };
    const settings = track.getSettings?.() || {};
    const controls = ["echoCancellation", "noiseSuppression", "autoGainControl"];
    if (controls.some(key => settings[key])) return stop("Mic processing is active. Try a different audio route or browser.");
    const audio = test.audio;
    if (!audio.audioWorklet || audio.sampleRate < 16000) return stop("Audio worklets are unavailable. Try Safari over HTTPS.");
    test.input = audio.createMediaStreamSource(stream);
    test.meter = audio.createAnalyser();
    const silent = audio.createGain();
    silent.gain.value = 0;
    test.input.connect(test.meter).connect(silent).connect(audio.destination);
    test.samples = new Float32Array(test.meter.fftSize);
    test.label = (track.label || "Default input") + " · " + audio.sampleRate + " Hz";
    if (controls.some(key => settings[key] === undefined)) test.label += " · Processing unverified";
    el("mic").textContent = test.label;
    el("answer").textContent = "Check the input";
    el("status").textContent = "Verify the cable mic and sound source. Keep the setup still.";
    el("setup").hidden = false;
    meter(test);
  } catch {
    if (active === test || !test) stop("Cannot open the mic. Check browser permission and the headset connection.");
  }
};

async function scanHum(test) {
  const { audio } = test;
  await audio.audioWorklet.addModule("capture.js");
  if (active !== test) return null;
  return new Promise(resolve => {
    const samples = new Float32Array(2 * audio.sampleRate);
    let offset = 0;
    const node = new AudioWorkletNode(audio, "sample-capture", {
      channelCount: 1, channelCountMode: "explicit", outputChannelCount: [1]
    });
    function finish(hz) {
      node.port.close();
      node.disconnect();
      test.input.disconnect(node);
      test.cancelScan = null;
      resolve(hz);
    }
    test.cancelScan = node.onprocessorerror = () => finish(null);
    node.port.onmessage = ({ data }) => {
      const block = data.subarray(0, samples.length - offset);
      samples.set(block, offset);
      offset += block.length;
      if (offset === samples.length) finish(findHum(samples, audio.sampleRate));
    };
    const silent = audio.createGain();
    silent.gain.value = 0;
    test.input.connect(node).connect(silent).connect(audio.destination);
  });
}

el("confirm").onchange = () => { el("run").disabled = !el("confirm").checked; };
el("run").onclick = async () => {
  const test = active;
  if (speakerMode || !test?.input || !el("confirm").checked || test.started || document.hidden) return;
  const { audio, track } = test;
  test.started = true;
  el("setup").hidden = true;
  clearTimeout(test.timer);
  test.timer = setTimeout(() => { if (active === test) stop("Test timed out."); }, 13000);
  el("answer").textContent = "Measuring…";
  el("status").textContent = ambient ? "Listening for a steady hum…" : "Checking the laptop tone…";
  progress(1);
  try {
    await audio.resume();
    if (active !== test) return;
    const hz = ambient ? await scanHum(test) : 200;
    if (active !== test) return;
    if (!hz) return stop("No stable hum found. No tone played. Try Laptop tone first.");
    el("target").textContent = hz.toFixed(1) + " Hz at the mic";
    await audio.audioWorklet.addModule("tone-control.js");
    if (active !== test) return;
    if (track.muted || track.readyState !== "live" || audio.state !== "running") return stop("Audio interrupted.");
    const node = test.control = new AudioWorkletNode(audio, "tone-control", {
      channelCount: 1, channelCountMode: "explicit", outputChannelCount: [1], processorOptions: { hz }
    });
    node.onprocessorerror = () => { if (active === test) stop("Audio processor interrupted."); };
    let stage = 1;
    node.port.onmessage = ({data}) => {
      if (active !== test) return;
      if (data.error) return stop(data.error);
      if (data.stage) {
        progress(++stage);
        el("status").textContent = data.stage;
        return;
      }
      release();
      const [a,b] = data.changes;
      const passed = a <= -3 && b <= -3 && Math.abs(a-b) <= 3;
      el("answer").textContent = passed ? "Tone reduced" : "Inconclusive";
      el("status").textContent = passed ? "Both checks dropped by at least 3 dB at the mic. Repeat to confirm." :
        "Both checks need a 3 dB drop and agreement within 3 dB. Check placement and repeat.";
      const table = el("readings").tBodies[0];
      table.replaceChildren();
      for (const trial of [0, 1]) {
        const row = table.insertRow();
        const header = document.createElement("th");
        header.scope = "row";
        header.textContent = String(trial + 1);
        row.append(header);
        for (const level of data.levels.slice(2 * trial, 2 * trial + 3)) {
          row.insertCell().textContent = level.toFixed(1);
        }
      }
      el("calibration").textContent = data.limited
        ? "Output reached the test limit. Try moving the earbud closer to the cable mic."
        : "Both trials used the calibrated output within the test limit.";
      el("report").hidden = false;
      el("levels").hidden = false;
      el("levels").textContent = "Trial 1   " + a.toFixed(1) + " dB   ·   Trial 2   " + b.toFixed(1) + " dB";
      el("mic").textContent = "Mic off · " + test.label;
      progress(4);
    };
    test.input.connect(node).connect(audio.destination);
  } catch {
    if (active === test) stop("Unable to run this test. Check the connection and retry.");
  }
};

el("stop").onclick = () => stop();
document.addEventListener("visibilitychange", () => { if (document.hidden) stop(); });
window.addEventListener("pagehide", () => stop());
navigator.mediaDevices?.addEventListener("devicechange", () => {
  if (active?.started || el("confirm").checked) stop("Audio devices changed. Recheck the setup.");
});
