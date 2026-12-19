"use strict";

const get = id => document.getElementById(id);
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
const rate = 48000;
const tau = 2 * Math.PI;
const play = get("play");
const delay = get("delay");
const strength = get("strength");
const volume = get("volume");
const music = get("music");
const focusRumble = get("rumble");
const canvas = get("wave");
const pen = canvas.getContext("2d");
const presets = document.querySelectorAll("[data-source]");
let context, master, melody, playingNoise;
let startedAt = 0;
let enabled = true;
let selected = "bus";
let noise = generateNoise(selected);
let rumble;
let output;
let plotPeak = 1;
let frame;
let loadId = 0;
let pausedAt = 0;
let measuredDelay = null;

function clearComparison() {
  get("scores").hidden = true;
  get("comparisonNote").textContent = measuredDelay === null
    ? "Run the chirp test in Live Lab to include your round trip."
    : "Includes your last round trip of " + measuredDelay + " ms.";
}

function compareDelays() {
  const body = get("scores").tBodies[0];
  body.replaceChildren();
  const note = get("comparisonNote");
  const delays = [.5, 1, 2, 5, 20, 50];
  if (measuredDelay !== null && !delays.includes(measuredDelay)) delays.push(measuredDelay);
  const reference = rumbleReference(noise, rate);
  const sourceName = selected === "file" ? "Imported audio" : selected === "bus" ? "Synthetic bus" : selected + " Hz";
  for (const ms of delays.sort((a, b) => a - b)) {
    const score = comparePrediction(noise, rate, ms, reference);
    if (!score) continue;
    const row = body.insertRow();
    const label = document.createElement("th");
    label.scope = "row";
    label.textContent = ms + " ms";
    row.append(label);
    row.classList.toggle("measured", ms === measuredDelay);
    for (const value of [score.fixed, score.predicted]) {
      const cell = row.insertCell();
      cell.textContent = value < -100 ? "−∞" : (value >= .005 ? "+" : "") + (Math.abs(value) < .005 ? 0 : value).toFixed(2);
      cell.classList.toggle("hot", value >= .005);
    }
  }
  const seconds = Math.min(8, noise.length / rate / 2);
  get("scores").hidden = !body.rows.length;
  note.textContent = body.rows.length
    ? sourceName + " · Trained on the first " + seconds.toFixed(1) + " s. Later audio only, in dB. Negative means quieter." +
      (measuredDelay === null ? "" : " Shaded row uses your last chirp estimate as a model delay.")
    : "Choose at least two seconds of audio with sound in both halves.";
}

get("compare").onclick = compareDelays;
clearComparison();

// Keep the same four-second engine cycle as the Python experiment.
function generateNoise(source) {
  const data = new Float32Array(4 * rate);
  let phase = 0;
  for (let i = 0; i < data.length; i++) {
    const t = i / rate;
    if (source === "bus") {
      phase += tau * (60 + 10 * Math.sin(Math.PI * t)) / rate;
      data[i] = (Math.sin(phase) + 0.5 * Math.sin(2 * phase) + 0.25 * Math.sin(3 * phase)) / 1.4;
    } else {
      data[i] = Math.sin(tau * Number(source) * t);
    }
  }
  return data;
}

function musicLoop() {
  const data = new Float32Array(4 * rate);
  const notes = [220, 262, 330, 294];
  for (let i = 0; i < data.length; i++) {
    const t = i / rate;
    const note = notes[Math.floor(t)];
    data[i] = 0.4 * Math.sin(tau * note * t) * Math.sin(Math.PI * t) ** 2
            + 0.2 * Math.sin(tau * 110 * t);
  }
  return data;
}

// Measure the very same samples we play. Wrap the delay across the loop boundary.
function renderNoise() {
  const offset = Math.round(Number(delay.value) * rate / 1000);
  const gain = Number(strength.value) / 100;
  if (focusRumble.checked && !rumble) rumble = rumbleReference(noise, rate, true);
  const reference = focusRumble.checked ? rumble : noise;
  plotPeak = 1;
  let before = 0;
  let after = 0;
  output = new Float32Array(noise.length);
  for (let i = 0; i < noise.length; i++) {
    const previous = i < offset ? noise.length + i - offset : i - offset;
    const residual = noise[i] - gain * reference[previous];
    plotPeak = Math.max(plotPeak, Math.abs(residual));
    output[i] = enabled ? residual : noise[i];
    before += noise[i] ** 2;
    after += output[i] ** 2;
  }
  const change = 10 * Math.log10(after / before);
  const reading = change < -100 ? "−∞" : (change > 0.005 ? "+" : "") + change.toFixed(2);
  if (reading !== get("db").textContent && !reduceMotion.matches && !document.querySelector("input:active")) {
    get("db").parentElement.animate([{ opacity: .35, transform: "translateY(5px)" }, { opacity: 1, transform: "none" }],
      {duration: 240, easing: "ease-out"});
  }
  get("db").textContent = reading;
  get("db").parentElement.classList.toggle("hot", change > 0.005);
  get("trace").hidden = !enabled;
  get("trace").textContent = focusRumble.checked ? "Rumble focus" : "With ANC";
  get("on").setAttribute("aria-pressed", String(enabled));
  get("off").setAttribute("aria-pressed", String(!enabled));
  if (playingNoise) {
    fadeOut(playingNoise);
    playingNoise = startLoop(output, 1);
  }
  draw();
}

function startLoop(samples, gain) {
  const source = context.createBufferSource();
  source.buffer = context.createBuffer(1, samples.length, rate);
  source.buffer.getChannelData(0).set(samples);
  source.loop = true;
  const level = context.createGain();
  source.connect(level).connect(master);
  const now = context.currentTime;
  level.gain.setValueAtTime(0, now);
  level.gain.linearRampToValueAtTime(gain, now + 0.03);
  source.start(now, (now - startedAt) % source.buffer.duration);
  return { source, level };
}

function fadeOut(loop) {
  const now = context.currentTime;
  const gain = loop.level.gain;
  const current = gain.value;
  gain.cancelScheduledValues(now);
  gain.setValueAtTime(current, now);
  gain.linearRampToValueAtTime(0, now + 0.03);
  loop.source.stop(now + 0.035);
}

function updatePlayButton() {
  play.querySelector("span").textContent = playingNoise ? "Pause" : "Play";
  get("playIcon").setAttribute("d", playingNoise ? "M5 4h5v16H5zM14 4h5v16h-5z" : "M6 3.8v16.4L20 12Z");
  if (!reduceMotion.matches) play.querySelector("svg").animate(
    [{transform: "scale(.45)"}, {transform: "scale(1.16)"}, {transform: "scale(1)"}], 280);
}

function pause() {
  if (!playingNoise) return;
  pausedAt = context.currentTime - startedAt;
  fadeOut(playingNoise);
  fadeOut(melody);
  playingNoise = melody = null;
  updatePlayButton();
  draw();
}

function audioContext() {
  if (!context) {
    context = new AudioContext();
    master = context.createGain();
    master.gain.value = volume.value / 400;
    master.connect(context.destination);
    context.onstatechange = () => {
      if (context.state !== "running") pause();
    };
  }
  return context;
}

function showError(message) {
  get("error").hidden = !message;
  get("error").textContent = message;
}

play.onclick = async () => {
  if (playingNoise) return pause();
  play.disabled = true;
  showError("");
  try {
    await audioContext().resume();
    if (document.hidden || get("simulator").hidden) return;
    startedAt = context.currentTime - pausedAt;
    playingNoise = startLoop(output, 1);
    melody = startLoop(musicLoop(), music.checked ? 1 : 0);
    updatePlayButton();
    draw();
  } catch {
    showError("Playback couldn’t start. Check the audio output and try Play again.");
  } finally {
    play.disabled = false;
  }
};

document.addEventListener("visibilitychange", () => {
  if (document.hidden) pause();
});
window.addEventListener("pagehide", pause);

function draw() {
  cancelAnimationFrame(frame);
  if (get("simulator").hidden) return;
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const scale = Math.min(window.devicePixelRatio, 3);
  if (canvas.width !== Math.round(width * scale) || canvas.height !== Math.round(height * scale)) {
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    pen.setTransform(scale, 0, 0, scale, 0, 0);
  }
  pen.clearRect(0, 0, width, height);
  pen.lineWidth = 1;
  for (let i = 0; i <= 10; i++) {
    pen.fillStyle = i % 2 ? "#ffffff0a" : "#ffffff17";
    pen.fillRect(i * (width - 1) / 10, 0, 1, height);
  }
  for (let i = 0; i <= 4; i++) {
    pen.fillStyle = i === 2 ? "#ffffff37" : "#ffffff13";
    pen.fillRect(0, i * (height - 1) / 4, width, 1);
  }
  // Slow the scope sweep so individual cycles remain visible on a phone.
  const elapsed = playingNoise ? context.currentTime - startedAt : pausedAt;
  const start = Math.floor(elapsed * rate / (selected === "file" ? 1 : 80));
  const samples = rate * 0.05;
  const amplitude = height * 0.43 / plotPeak;
  function trace(signal, color, thickness) {
    pen.beginPath();
    for (let i = 0; i <= samples; i++) {
      const value = signal[(start + i) % signal.length];
      pen.lineTo(i * width / samples, height / 2 - value * amplitude);
    }
    pen.strokeStyle = color;
    pen.lineWidth = thickness;
    pen.stroke();
  }
  trace(noise, "#96969c", 2);
  if (enabled) trace(output, "#ff5942", 2.5);
  if (playingNoise && !reduceMotion.matches) {
    frame = requestAnimationFrame(draw);
  }
}

function setSource(source, samples, description = "") {
  loadId++;
  selected = source;
  pausedAt = 0;
  if (playingNoise) startedAt = context.currentTime;
  noise = samples;
  rumble = null;
  clearComparison();
  showError("");
  for (const button of presets) {
    button.setAttribute("aria-pressed", String(button.dataset.source === selected));
  }
  get("import").setAttribute("aria-pressed", String(selected === "file"));
  get("fileInfo").textContent = description;
  get("fileInfo").hidden = !description;
  renderNoise();
}

for (const button of presets) {
  button.onclick = () => setSource(button.dataset.source, generateNoise(button.dataset.source));
}
get("import").onclick = () => get("file").click();
get("file").onchange = async event => {
  const file = event.target.files[0];
  if (!file) return;
  event.target.value = "";
  pause();
  const id = ++loadId;
  if (file.size > 10000000) return showError("Choose an audio clip under 10 MB.");
  get("fileInfo").hidden = false;
  get("fileInfo").textContent = "Reading audio…";
  try {
    const buffer = await audioContext().decodeAudioData(await file.arrayBuffer());
    if (id !== loadId) return;
    loadAudioBuffer(buffer, file.name);
  } catch {
    if (id !== loadId) return;
    get("fileInfo").hidden = true;
    showError("Couldn’t read that clip. Try a short, audible WAV, MP3 or M4A file.");
  }
};

function loadAudioBuffer(buffer, name) {
  const length = Math.min(20 * rate, Math.floor(buffer.duration * rate));
  if (length < rate / 10) throw new Error("Too short");
  const samples = new Float32Array(length);
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const data = buffer.getChannelData(channel);
    for (let i = 0; i < length; i++) {
      const pos = i * buffer.sampleRate / rate;
      const index = Math.floor(pos);
      const next = data[index + 1] ?? data[index];
      samples[i] += data[index] + (next - data[index]) * (pos - index);
    }
  }
  let peak = 0;
  for (const value of samples) peak = Math.max(peak, Math.abs(value));
  if (!peak) throw new Error("Silent audio");
  for (let i = 0; i < length; i++) {
    const fade = Math.min(1, i / 480, (length - 1 - i) / 480);
    samples[i] *= fade / peak;
  }
  setSource("file", samples, name + " · " + (length / rate).toFixed(1) + " s loop");
}

function updateSliders() {
  for (const slider of [strength, delay, volume]) {
    slider.style.setProperty("--fill", 100 * slider.value / slider.max + "%");
    const value = slider === delay ? Number(slider.value).toFixed(1) + " ms" : slider.value + "%";
    get(slider.id + "Value").textContent = value;
    slider.setAttribute("aria-valuetext", value);
  }
  if (master) master.gain.setTargetAtTime(volume.value / 400, context.currentTime, 0.01);
}

delay.oninput = strength.oninput = () => {
  updateSliders();
  renderNoise();
};
volume.oninput = updateSliders;
focusRumble.onchange = renderNoise;
music.onchange = () => {
  if (melody) melody.level.gain.setTargetAtTime(music.checked ? 1 : 0, context.currentTime, 0.01);
};
get("on").onclick = () => { enabled = true; renderNoise(); };
get("off").onclick = () => { enabled = false; renderNoise(); };
const sheet = document.querySelector("dialog");
get("help").onclick = () => {
  sheet.showModal();
  sheet.scrollTop = 0;
  if (!reduceMotion.matches) sheet.animate(
    [{transform: "translateY(100%)"}, {transform: "translateY(0)"}],
    {duration: 390, easing: "cubic-bezier(.2,.91,.3,1.04)"});
};
function dismissSheet(event) {
  event?.preventDefault();
  const start = sheet.style.transform || "translateY(0)";
  sheet.style.transform = "";
  if (reduceMotion.matches) return sheet.close();
  const slide = sheet.animate([{transform: start}, {transform: "translateY(105%)", opacity: 0}],
    {duration: 230, easing: "ease-in"});
  slide.onfinish = () => sheet.close();
}
sheet.oncancel = dismissSheet;
sheet.querySelector("form").onsubmit = dismissSheet;
sheet.onclick = event => {
  if (event.target === sheet && event.clientY < sheet.getBoundingClientRect().top) dismissSheet();
};
const handle = sheet.querySelector(".handle");
handle.onpointerdown = event => {
  const start = event.clientY;
  handle.setPointerCapture(event.pointerId);
  handle.onpointermove = move => {
    const distance = Math.max(0, move.clientY - start);
    if (!reduceMotion.matches) sheet.style.transform = "translateY(" + distance + "px)";
  };
  handle.onpointerup = handle.onpointercancel = end => {
    handle.onpointermove = null;
    if (end.type === "pointerup" && end.clientY - start > 65) return dismissSheet();
    if (!reduceMotion.matches) sheet.animate([{transform: sheet.style.transform || "none"}, {transform: "none"}],
      {duration: 300, easing: "cubic-bezier(.24,1.3,.38,1)"});
    sheet.style.transform = "";
  };
};
get("reset").onclick = () => {
  pause();
  for (const slider of [strength, delay, volume]) slider.value = slider.defaultValue;
  music.checked = false;
  focusRumble.checked = false;
  enabled = true;
  updateSliders();
  setSource("bus", generateNoise("bus"));
};
updateSliders();
renderNoise();
new ResizeObserver(() => requestAnimationFrame(draw)).observe(canvas);
