"use strict";

const live = get("live");
const spectrum = get("spectrum");
const chart = spectrum.getContext("2d");
let session = null;

function switchLab(showLive) {
  if (showLive === !live.hidden) return;
  if (showLive) pause();
  else {
    document.querySelectorAll(".clip audio").forEach(player => player.pause());
    stopMic();
  }
  live.hidden = !showLive;
  get("simulator").hidden = showLive;
  get("liveTab").setAttribute("aria-pressed", String(showLive));
  get("simulate").setAttribute("aria-pressed", String(!showLive));
  get("simHelp").hidden = showLive;
  get("liveHelp").hidden = !showLive;
  if (showLive) drawSpectrum();
  else draw();
  if (reduceMotion.matches) return;
  const panel = showLive ? live : get("simulator");
  const direction = showLive ? 1 : -1;
  panel.animate([
    {opacity: .25, transform: "translateX(" + 28 * direction + "px) scale(.985)"},
    {opacity: 1, transform: "translateX(" + -2 * direction + "px)", offset: .76},
    {opacity: 1, transform: "none"}
  ], { duration: 360, easing: "cubic-bezier(.22,.72,.33,1)" });
}

function selectLab(showLive) {
  history.replaceState(null, "", showLive ? "#live" : location.pathname + location.search);
  switchLab(showLive);
}
get("liveTab").onclick = () => selectLab(true);
get("simulate").onclick = () => selectLab(false);
window.addEventListener("hashchange", () => switchLab(location.hash === "#live"));

// Each permission request owns its stream. A late permission response must
// release its tracks even if the user already started another session.
function stopMic(message = "") {
  const previous = session;
  if (previous?.probe) endProbe(previous, "Test stopped.");
  get("outOfEar").checked = false;
  if (previous?.recorder) finishClip(previous);
  session = null;
  if (previous) {
    cancelAnimationFrame(previous.frame);
    previous.stream?.getTracks().forEach(track => track.stop());
    previous.source?.disconnect();
    previous.audio?.close().catch(() => {});
  }
  live.classList.remove("listening");
  get("micAction").textContent = "Start microphone";
  get("micState").textContent = "Mic off";
  get("micError").textContent = message;
  get("micError").hidden = !message;
  get("recovery").hidden = true;
  get("micName").textContent = "Off";
  for (const id of ["frequency", "inputLatency", "sampleRate", "windowTime"]) get(id).textContent = "—";
  get("inputLevel").textContent = "— dBFS";
  get("meterBar").style.transform = "scaleX(0)";
  drawSpectrum();
  updateRecorder();
}

async function startMic(useDefaults = false) {
  get("timingStatus").textContent = measuredDelay === null
    ? "Check the mic input before playing the test chirps."
    : "Last successful test in this tab. Repeat if you change devices.";
  if (!navigator.mediaDevices?.getUserMedia || !window.AudioContext) {
    return stopMic("Microphone analysis is unavailable here. Open the HTTPS link directly in Safari.");
  }
  get("micError").hidden = true;
  get("micAction").textContent = "Cancel";
  get("micState").textContent = "Starting…";
  const current = { useDefaults };
  session = current;
  updateRecorder();
  try {
    // On retry let the browser establish its preferred capture route first.
    if (!useDefaults) {
      current.audio = new AudioContext();
      current.audio.resume().catch(() => {});
    }
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: useDefaults || { echoCancellation: false, autoGainControl: false, noiseSuppression: false },
      video: false
    });
    if (session !== current) {
      stream.getTracks().forEach(track => track.stop());
      return;
    }
    current.stream = stream;
    const track = stream.getAudioTracks()[0];
    current.track = track;
    track.onended = () => {
      if (session === current) stopMic("The microphone disconnected. Tap Start to reconnect.");
    };
    current.audio ??= new AudioContext();
    const audio = current.audio;
    if (audio.state !== "running") audio.resume().catch(() => {});
    current.source = audio.createMediaStreamSource(stream);
    const analyser = audio.createAnalyser();
    analyser.fftSize = 8192;
    analyser.smoothingTimeConstant = .62;
    // Keep the graph rendering on mobile browsers. Only digital silence can reach the output.
    const silent = audio.createGain();
    silent.gain.value = 0;
    current.source.connect(analyser).connect(silent).connect(audio.destination);
    current.analyser = analyser;
    current.samples = new Float32Array(analyser.fftSize);
    current.bins = new Float32Array(analyser.frequencyBinCount);
    current.binHz = audio.sampleRate / analyser.fftSize;
    const settings = track.getSettings?.() || {};
    get("micName").textContent = track.label || "Browser default";
    get("sampleRate").textContent = audio.sampleRate.toLocaleString() + " Hz";
    get("inputLatency").textContent = Number.isFinite(settings.latency)
      ? (settings.latency * 1000).toFixed(1) + " ms" : "Unavailable";
    get("windowTime").textContent = Math.round(1000 / current.binHz) + " ms";
    live.classList.add("listening");
    get("micAction").textContent = "Stop microphone";
    get("micState").textContent = "Checking…";
    current.lastSignal = performance.now();
    current.lastAudible = current.lastSignal;
    current.frame = requestAnimationFrame(analyse);
    updateRecorder();
  } catch (error) {
    if (session !== current) return;
    const messages = {
      NotAllowedError: "Microphone access is off. Allow it in Safari’s website settings, then try again.",
      NotFoundError: "No microphone found. Check the EarPods connection and try again.",
      NotReadableError: "Microphone unavailable. Close other recording apps and try again."
    };
    stopMic(messages[error.name] || "Couldn’t start the microphone. Check your audio input and try again.");
  }
}

function checkSignal(current, now, level) {
  const paused = current.audio.state !== "running";
  const muted = current.track.muted || !current.track.enabled;
  const received = !paused && !muted && Number.isFinite(level);
  if (received) current.lastSignal = now;
  const missing = now - current.lastSignal > 2000;
  if (received && level >= -80) current.lastAudible = now;
  const faint = received && level < -80 && now - current.lastAudible > 2000;
  const needsHelp = paused || muted || missing || faint;
  let state = current.hasSignal || received ? "Listening" : "Checking…";
  if (received) current.hasSignal = true;
  let hint = current.useDefaults
    ? "Still silent? Stop the mic, unplug the EarPods and start again to test the phone’s mic."
    : "Speak near the inline mic. If the bars stay flat, retry with the browser’s default settings.";
  if (paused) {
    state = "Paused";
    hint = "The browser paused audio. Tap Resume to restart the analyser.";
  } else if (muted) {
    state = "Muted";
    hint = "The browser muted this input. Check the mic control in the address bar or retry.";
  } else if (missing) {
    state = "No signal";
  } else if (faint) {
    state = "Very quiet";
    hint = "The mic signal is very weak. Speak near the inline mic and watch the meter.";
  }
  if (state === get("micState").textContent) return received;
  get("micState").textContent = state;
  get("recovery").hidden = !needsHelp;
  if (needsHelp) {
    get("signalHint").textContent = hint;
    get("retryMic").textContent = paused ? "Resume microphone" : "Retry with default mic settings";
  }
  return received;
}

function analyse(now) {
  const current = session;
  if (!current?.analyser) return;
  current.frame = requestAnimationFrame(analyse);
  if (now - current.lastUpdate < (reduceMotion.matches ? 250 : 50)) return;
  current.lastUpdate = now;
  const { analyser, samples, bins, binHz } = current;
  analyser.getFloatTimeDomainData(samples);
  analyser.getFloatFrequencyData(bins);
  let energy = 0;
  for (const sample of samples) energy += sample * sample;
  const level = 10 * Math.log10(energy / samples.length);
  const received = checkSignal(current, now, level);
  if (current.recorder && current.audio.state !== "running") {
    stopMic("Microphone interrupted. Check the recorded sample before sending.");
    return;
  }
  const fraction = received ? Math.max(0, Math.min(1, (level + 120) / 120)) : 0;
  get("meterBar").style.transform = "scaleX(" + fraction + ")";
  if (!received) {
    get("inputLevel").textContent = "— dBFS";
    get("frequency").textContent = "—";
    drawSpectrum();
    return;
  }
  let peak = Math.ceil(20 / binHz);
  for (let i = peak + 1; i < bins.length && i * binHz <= 10000; i++) {
    if (bins[i] > bins[peak]) peak = i;
  }
  if (now - current.lastReading >= 180 || !current.lastReading) {
    current.lastReading = now;
    get("inputLevel").textContent = level.toFixed(1) + " dBFS";
    // Interpolate the peak between adjacent FFT bins in the log magnitude spectrum.
    const left = bins[peak - 1], right = bins[peak + 1];
    const shift = 0.5 * (left - right) / (left - 2 * bins[peak] + right);
    const offset = Math.abs(shift) <= .5 ? shift : 0;
    const hz = Math.round((peak + offset) * binHz);
    get("frequency").textContent = Number.isFinite(bins[peak]) ? hz.toLocaleString() : "—";
  }
  drawSpectrum(bins, binHz, bins[peak]);
}

function drawSpectrum(bins, binHz, peakDb) {
  if (live.hidden) return;
  const w = spectrum.clientWidth;
  const h = spectrum.clientHeight;
  const scale = Math.min(devicePixelRatio, 3);
  if (spectrum.width !== Math.round(w * scale) || spectrum.height !== Math.round(h * scale)) {
    spectrum.width = Math.round(w * scale);
    spectrum.height = Math.round(h * scale);
    chart.setTransform(scale, 0, 0, scale, 0, 0);
  }
  chart.clearRect(0, 0, w, h);
  chart.fillStyle = "#ffffff18";
  for (let i = 0; i <= 5; i++) chart.fillRect((w - 1) * i / 5, 0, 1, h);
  for (let i = 0; i <= 4; i++) chart.fillRect(0, (h - 1) * i / 4, w, 1);
  const bars = Math.floor(w / 5);
  const step = w / bars;
  const binAt = pos => Math.ceil(20 * 500 ** (pos / bars) / binHz);
  // Expand the view for low-level input without changing the measured dBFS.
  const top = Number.isFinite(peakDb) ? Math.min(0, peakDb + 8) : 0;
  for (let bar = 0; bar < bars; bar++) {
    let height = 2;
    if (bins) {
      const start = binAt(bar);
      const end = Math.min(bins.length, Math.max(start + 1, binAt(bar + 1)));
      let value = top - 65;
      for (let i = start; i < end; i++) value = Math.max(value, bins[i]);
      height = Math.max(2, h * Math.min(1, (value - top + 65) / 65));
    }
    chart.fillStyle = height > 2 ? "#ff5942" : "#88888e";
    chart.fillRect(bar * step + 1, h - height, step - 2, height);
  }
  if (!bins) {
    chart.fillStyle = "#b5b5ba";
    chart.font = "15px -apple-system, BlinkMacSystemFont, Arial, sans-serif";
    chart.textAlign = "center";
    chart.fillText(session ? "Waiting for sound" : "Frequency spectrum", w / 2, h / 2);
  }
}

function endProbe(current, message) {
  const { timer, node } = current.probe;
  clearTimeout(timer);
  if (node) {
    node.disconnect();
    current.source.disconnect(node);
    node.port.close();
  }
  current.probe = null;
  get("outOfEar").checked = false;
  get("outOfEar").disabled = false;
  get("testDelay").textContent = "Play 3 test chirps";
  get("timingStatus").textContent = message;
  updateRecorder();
}

get("outOfEar").onchange = () => updateRecorder();
function showComparison() {
  selectLab(false);
  compareDelays();
  get("forecast").scrollIntoView({ block: "center" });
}
get("useDelay").onclick = showComparison;
get("testDelay").onclick = async () => {
  const current = session;
  if (!current?.analyser || get("testDelay").disabled) return;
  if (current.probe) return endProbe(current, "Test stopped.");
  const { audio, track } = current;
  const status = get("timingStatus");
  measuredDelay = null;
  get("useDelay").hidden = true;
  clearComparison();
  get("roundTrip").textContent = "—";
  if (audio.state !== "running" || track.muted || !track.enabled) {
    status.textContent = "Resume or reconnect the microphone first.";
    return;
  }
  const test = {};
  current.probe = test;
  const active = () => session === current && current.probe === test;
  const fail = () => {
    if (active()) endProbe(current, "Test interrupted. Restart the mic in Safari and try again.");
  };
  get("outOfEar").disabled = true;
  get("testDelay").textContent = "Stop test";
  status.textContent = "Measuring… Keep the earbud still and out of your ear.";
  updateRecorder();
  test.timer = setTimeout(fail, 5000);
  try {
    if (audio.sampleRate < 16000) return fail();
    await audio.audioWorklet.addModule("probe.js");
    if (!active()) return;
    if (audio.state !== "running" || track.muted || !track.enabled) return fail();
    const probe = makeProbe(audio.sampleRate);
    const node = new AudioWorkletNode(audio, "timing-probe", {
      channelCount: 1, channelCountMode: "explicit", outputChannelCount: [1],
      processorOptions: { signal: probe.signal }
    });
    node.onprocessorerror = fail;
    node.port.onmessage = ({ data }) => {
      if (!active()) return;
      const times = estimateDelay(probe, data);
      if (!times) return endProbe(current, "No reliable match. Check the active mic, move the earbud closer and retry in a quiet room.");
      const precision = times[1] < .1 ? 3 : 1;
      measuredDelay = Number(times[1].toFixed(precision));
      get("roundTrip").textContent = measuredDelay.toFixed(precision) + " ms";
      get("useDelay").hidden = false;
      clearComparison();
      endProbe(current, "Three matches within " + (times[2] - times[0]).toFixed(1) +
        " ms. Includes playback, air and mic capture via " + get("micName").textContent + ".");
    };
    current.source.connect(node);
    test.node = node;
    node.connect(audio.destination);
  } catch {
    fail();
  }
};

get("micButton").onclick = () => session ? stopMic() : startMic();
get("retryMic").onclick = () => {
  if (!session) return;
  if (session.audio.state !== "running") {
    session.audio.resume().catch(() => {});
    return;
  }
  stopMic();
  startMic(true);
};
document.addEventListener("visibilitychange", () => {
  if (document.hidden && session) stopMic();
});
window.addEventListener("pagehide", () => stopMic());
new ResizeObserver(() => { if (!session) drawSpectrum(); }).observe(spectrum);
if (location.hash === "#live" || document.documentElement.hasAttribute("data-inbox")) switchLab(true);
