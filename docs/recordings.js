"use strict";

const inbox = document.documentElement.hasAttribute("data-inbox");
const recordButton = get("recordSample");
const recordStatus = get("recordStatus");
const maxSeconds = 30;
const defaultMessage = inbox
  ? "Only Send uploads the clip and note to your private inbox."
  : "Save the WAV before closing this tab. It includes your note.";
let preparing = false;

function updateRecorder() {
  const recording = !!session?.recorder;
  recordButton.disabled = preparing || !!session?.probe || (!!session && !session.analyser);
  get("testDelay").disabled = preparing || recording || !session?.analyser || !get("outOfEar").checked;
  get("useDelay").disabled = preparing || recording || !!session?.probe;
  recordButton.classList.toggle("active", recording);
  get("recordLabel").textContent = recording ? "Stop recording" : "Record sample";
  get("micButton").hidden = recording;
  if (session) document.querySelectorAll(".clip audio").forEach(player => player.pause());
}

recordButton.onclick = async () => {
  if (session?.recorder) return stopMic();
  preparing = true;
  updateRecorder();
  recordStatus.textContent = "Preparing microphone…";
  try {
    if (!session) await startMic();
    const current = session;
    if (!current?.analyser) {
      recordStatus.textContent = "Start the microphone and try again.";
      return;
    }
    const audio = current.audio;
    if (audio.state !== "running") {
      recordStatus.textContent = "Resume the microphone before recording.";
      return;
    }
    await audio.audioWorklet.addModule("capture.js");
    if (session !== current) {
      recordStatus.textContent = defaultMessage;
      return;
    }
    const node = new AudioWorkletNode(audio, "sample-capture", {
      channelCount: 1, channelCountMode: "explicit", outputChannelCount: [1]
    });
    const samples = new Float32Array(audio.sampleRate * maxSeconds);
    const capture = { node, samples, length: 0, time: new Date() };
    current.recorder = capture;
    node.port.onmessage = ({ data }) => {
      if (session !== current || current.recorder !== capture) return;
      const block = data.subarray(0, samples.length - capture.length);
      samples.set(block, capture.length);
      capture.length += block.length;
      const seconds = Math.floor(capture.length / audio.sampleRate);
      get("timer").textContent = "0:" + String(seconds).padStart(2, "0") + " / 0:30";
      if (capture.length === samples.length) stopMic();
    };
    node.onprocessorerror = () => {
      if (session === current) stopMic("Capture interrupted. Check your sample.");
    };
    current.source.connect(node);
    const silence = audio.createGain();
    silence.gain.value = 0;
    node.connect(silence).connect(audio.destination);
    recordStatus.textContent = "Recording… Keep this tab open. Stops automatically at 30 seconds.";
  } catch {
    stopMic();
    recordStatus.textContent = "Recording couldn’t start. Reload this page in Safari and retry.";
  } finally {
    preparing = false;
    updateRecorder();
  }
};

function finishClip(current) {
  const { node, samples, length, time } = current.recorder;
  current.recorder = null;
  node.port.close();
  node.disconnect();
  get("timer").textContent = "0:00 / 0:30";
  const sampleRate = current.audio.sampleRate;
  const data = samples.slice(0, length);
  if (length < sampleRate / 4 || !data.some(value => value !== 0)) {
    recordStatus.textContent = "No usable audio. Check the mic level and record for at least one second.";
    return;
  }
  const clip = {
    id: crypto.randomUUID(), created: time.toISOString(), note: get("note").value.trim(),
    duration: length / sampleRate, sampleRate
  };
  addClip(clip, data);
  get("note").value = "";
  recordStatus.textContent = inbox ? "Review your sample below, then tap Send." : defaultMessage;
  if (!document.hidden && !live.hidden) get("clips").firstElementChild.scrollIntoView({
    block: "nearest", behavior: reduceMotion.matches ? "instant" : "smooth"
  });
}

// PCM16 WAV with a standard LIST/INFO comment. Keep recorded amplitudes intact.
function waveFile(clip, samples) {
  const comment = new TextEncoder().encode(clip.note + "\0");
  const padded = comment.length + comment.length % 2;
  const bytes = new Uint8Array(64 + padded + samples.length * 2);
  const view = new DataView(bytes.buffer);
  const tag = (position, name) => bytes.set(new TextEncoder().encode(name), position);
  const put = (position, value) => view.setUint32(position, value, true);
  tag(0, "RIFF");
  put(4, bytes.length - 8);
  tag(8, "WAVEfmt ");
  put(16, 16);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  put(24, clip.sampleRate);
  put(28, clip.sampleRate * 2);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  tag(36, "LIST");
  put(40, 12 + padded);
  tag(44, "INFOICMT");
  put(52, comment.length);
  bytes.set(comment, 56);
  tag(56 + padded, "data");
  put(60 + padded, samples.length * 2);
  for (let i = 0; i < samples.length; i++) {
    const pcm = Math.round(samples[i] * 32768);
    view.setInt16(64 + padded + 2 * i, Math.max(-32768, Math.min(32767, pcm)), true);
  }
  return new Blob([bytes], { type: "audio/wav" });
}

function waveform(graph, samples) {
  graph.width = 660;
  graph.height = 128;
  const paint = graph.getContext("2d");
  paint.fillStyle = "#ff5942";
  const peaks = new Float32Array(165);
  for (let i = 0; i < samples.length; i++) {
    const bar = Math.floor(i * peaks.length / samples.length);
    peaks[bar] = Math.max(peaks[bar], Math.abs(samples[i]));
  }
  const peak = Math.max(...peaks, 1e-8);
  peaks.forEach((value, index) => {
    const height = Math.max(2, 112 * value / peak);
    paint.fillRect(index * 4, (128 - height) / 2, 2.5, height);
  });
}

function addClip(clip, samples) {
  const card = get("clipTemplate").content.firstElementChild.cloneNode(true);
  const find = name => card.querySelector("." + name);
  const player = card.querySelector("audio");
  const endpoint = "/api/clips/" + clip.id;
  const description = find("description");
  const result = find("result");
  const send = find("send");
  const remove = find("remove");
  const compare = find("compare");
  compare.hidden = !samples || clip.duration < 2;
  compare.onclick = () => {
    if (session) {
      result.textContent = "Stop the microphone before comparing delays.";
      return;
    }
    try {
      const buffer = new AudioBuffer({numberOfChannels: 1, length: samples.length, sampleRate: clip.sampleRate});
      buffer.copyToChannel(samples, 0);
      loadAudioBuffer(buffer, "Live Lab sample");
      showComparison();
    } catch {
      result.textContent = "Couldn’t analyse this sample. Check for silence or save the WAV and use Audio file.";
    }
  };
  let saved = !samples;
  description.value = clip.note;
  description.readOnly = saved;
  find("duration").textContent = clip.duration.toFixed(1) + " s · WAV";
  find("stamp").textContent = new Date(clip.created).toLocaleString(undefined, {
    month: "short", day: "numeric", hour: "numeric", minute: "2-digit"
  });
  if (samples) {
    waveform(find("history"), samples);
    player.src = URL.createObjectURL(waveFile(clip, samples));
  } else {
    find("history").hidden = true;
    player.src = endpoint;
    player.preload = "none";
    result.textContent = "Sent to private inbox";
  }
  player.onplay = () => {
    if (session || live.hidden) {
      player.pause();
      result.textContent = "Open Live Lab and stop the mic before playing a sample.";
      return;
    }
    document.querySelectorAll(".clip audio").forEach(other => {
      if (other !== player) other.pause();
    });
  };
  send.hidden = !inbox || saved;
  send.onclick = async () => {
    clip.note = description.value.trim();
    if (!clip.note) {
      description.focus();
      result.textContent = "Add a short note before sending.";
      return;
    }
    send.disabled = remove.disabled = description.readOnly = true;
    result.textContent = "Sending…";
    try {
      const form = new FormData();
      form.set("note", clip.note);
      form.set("audio", waveFile(clip, samples), "sample.wav");
      const response = await fetch(endpoint, { method: "PUT", body: form, redirect: "error" });
      if (!response.ok || (await response.json()).id !== clip.id) throw new Error();
      saved = true;
      send.hidden = true;
      result.textContent = "Sent to private inbox";
      recordStatus.textContent = defaultMessage;
    } catch {
      result.textContent = "Send unconfirmed. Retry or save the WAV before leaving.";
      send.disabled = description.readOnly = false;
    } finally {
      remove.disabled = false;
    }
  };
  find("save").onclick = () => {
    clip.note = description.value.trim();
    const name = clip.note.replace(/[^\p{L}\p{N}]+/gu, "-").slice(0, 48) || "Phase-Lab";
    const link = document.createElement("a");
    link.download = name + "-" + clip.id.slice(0, 8) + ".wav";
    link.href = samples ? URL.createObjectURL(waveFile(clip, samples)) : endpoint;
    link.click();
    if (samples) setTimeout(() => URL.revokeObjectURL(link.href), 60000);
  };
  remove.onclick = async () => {
    if (!confirm(saved ? "Delete this sample from your private inbox?" : "Discard this unsaved sample?")) return;
    if (saved) {
      try {
        const response = await fetch(endpoint, {method: "DELETE", headers: {"X-Phase-Lab": "delete"}, redirect: "error"});
        if (response.status !== 204) throw new Error();
      } catch {
        result.textContent = "Couldn’t delete this sample. Try again.";
        return;
      }
    }
    player.pause();
    if (samples) URL.revokeObjectURL(player.src);
    card.remove();
    if (!get("clips").childElementCount) recordStatus.textContent = defaultMessage;
  };
  if (saved) get("clips").append(card);
  else get("clips").prepend(card);
}

async function loadInbox() {
  try {
    const response = await fetch("/api/clips", {cache: "no-store"});
    if (!response.ok) throw new Error();
    for (const clip of await response.json()) addClip(clip);
  } catch {
    recordStatus.textContent = "Couldn’t load the inbox. Save unsent clips before refreshing.";
  }
}

recordStatus.textContent = defaultMessage;
if (inbox) {
  get("privacy").textContent = "Private inbox";
  loadInbox();
}
