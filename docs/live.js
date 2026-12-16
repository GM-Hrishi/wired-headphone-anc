"use strict";

const live = get("live");
const spectrum = get("spectrum");
const chart = spectrum.getContext("2d");
let session = null;

function switchLab(showLive) {
  if (showLive === !live.hidden) return;
  if (showLive) pause();
  else stopMic();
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
  session = null;
  if (previous) {
    cancelAnimationFrame(previous.frame);
    previous.stream?.getTracks().forEach(track => track.stop());
    previous.source?.disconnect();
    previous.audio.close().catch(() => {});
  }
  live.classList.remove("listening");
  get("micAction").textContent = "Start microphone";
  get("micState").textContent = "Mic off";
  get("micError").textContent = message;
  get("micError").hidden = !message;
  get("micName").textContent = "Off";
  for (const id of ["frequency", "inputLatency", "sampleRate", "windowTime"]) get(id).textContent = "—";
  get("inputLevel").textContent = "— dBFS";
  get("meterBar").style.transform = "scaleX(0)";
  drawSpectrum();
}

async function startMic() {
  if (!navigator.mediaDevices?.getUserMedia || !window.AudioContext) {
    return stopMic("Microphone analysis is unavailable here. Open the HTTPS link directly in Safari.");
  }
  get("micError").hidden = true;
  get("micAction").textContent = "Cancel";
  get("micState").textContent = "Starting…";
  const current = {};
  try {
    current.audio = new AudioContext();
    session = current;
    // Resume directly in the tap handler so iOS can grant audio access.
    const resumed = current.audio.resume().catch(() => false);
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, autoGainControl: false, noiseSuppression: false },
      video: false
    });
    if (session !== current) {
      stream.getTracks().forEach(track => track.stop());
      return;
    }
    current.stream = stream;
    const track = stream.getAudioTracks()[0];
    track.onended = () => {
      if (session === current) stopMic("The microphone disconnected. Tap Start to reconnect.");
    };
    await resumed;
    if (session !== current) return;
    const audio = current.audio;
    if (audio.state !== "running") throw new Error("Audio interrupted");
    audio.onstatechange = () => {
      if (session === current && audio.state !== "running") stopMic("Audio paused. Tap Start to reconnect.");
    };
    current.source = audio.createMediaStreamSource(stream);
    const analyser = audio.createAnalyser();
    analyser.fftSize = 8192;
    analyser.smoothingTimeConstant = .62;
    current.source.connect(analyser); // Analysis ends here. No connection to the audio output.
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
    get("micState").textContent = "Listening";
    current.frame = requestAnimationFrame(analyse);
  } catch (error) {
    if (current.audio && session !== current) return;
    const messages = {
      NotAllowedError: "Microphone access is off. Allow it in Safari’s website settings, then try again.",
      NotFoundError: "No microphone found. Check the EarPods connection and try again.",
      NotReadableError: "Microphone unavailable. Close other recording apps and try again."
    };
    stopMic(messages[error.name] || "Couldn’t start the microphone. Check your audio input and try again.");
  }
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
  const fraction = Math.max(0, Math.min(1, (level + 80) / 80));
  get("meterBar").style.transform = "scaleX(" + fraction + ")";
  let peak = Math.ceil(20 / binHz);
  for (let i = peak + 1; i < bins.length && i * binHz <= 10000; i++) {
    if (bins[i] > bins[peak]) peak = i;
  }
  if (now - current.lastReading >= 180 || !current.lastReading) {
    current.lastReading = now;
    get("inputLevel").textContent = (level < -80 ? "Below −80" : level.toFixed(1)) + " dBFS";
    // Interpolate the peak between adjacent FFT bins in the log magnitude spectrum.
    const left = bins[peak - 1], right = bins[peak + 1];
    const shift = 0.5 * (left - right) / (left - 2 * bins[peak] + right);
    const offset = Math.abs(shift) <= .5 ? shift : 0;
    const hz = Math.round((peak + offset) * binHz);
    get("frequency").textContent = level > -80 && Number.isFinite(bins[peak]) ? hz.toLocaleString() : "—";
  }
  drawSpectrum(bins, binHz);
}

function drawSpectrum(bins, binHz) {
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
  for (let bar = 0; bar < bars; bar++) {
    let height = 2;
    if (bins) {
      const start = binAt(bar);
      const end = Math.min(bins.length, Math.max(start + 1, binAt(bar + 1)));
      let value = -90;
      for (let i = start; i < end; i++) value = Math.max(value, bins[i]);
      height = Math.max(2, h * Math.min(1, (value + 90) / 90));
    }
    chart.fillStyle = height > 2 ? "#ff5942" : "#88888e";
    chart.fillRect(bar * step + 1, h - height, step - 2, height);
  }
  if (!bins) {
    chart.fillStyle = "#b5b5ba";
    chart.font = "15px -apple-system, BlinkMacSystemFont, Arial, sans-serif";
    chart.textAlign = "center";
    chart.fillText("Frequency spectrum", w / 2, h / 2);
  }
}

get("micButton").onclick = () => session ? stopMic() : startMic();
document.addEventListener("visibilitychange", () => {
  if (document.hidden && session) stopMic();
});
window.addEventListener("pagehide", () => stopMic());
new ResizeObserver(() => drawSpectrum(session?.bins, session?.binHz)).observe(spectrum);
if (location.hash === "#live") switchLab(true);
