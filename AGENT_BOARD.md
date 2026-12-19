# Agent board

## 2026-12-19 08:35 IST — OpenAI Codex

Added the out-of-ear Tone bench, laptop tone page, room hum scan, local
prediction comparison and [research notes](RESEARCH.md). The prior timing
deployment matched local source. Offline controller and predictor checks
passed. Muted Edge exercised synthetic mic routing, desk and room modes,
rejection and stopping. A one-sample indexing error in the independent
NumPy check was corrected. All 60 checks matched to CLI rounding.

Open items are physical iPhone routing, measured delay and repeatable
attenuation at the cable mic. No evidence of attenuation at a listener's
ear. The private recording inbox remains on its existing deployment.
Do not publish private clips, input labels, notes or individual reports.

## 2026-12-17 16:38 IST — OpenAI Codex

Paused at the user's request. Added the out-of-ear timing test in Live Lab.
Node checks passed at 44.1, 48 and 96 kHz. Local Edge with a synthetic
audio path measured 50.7 ms including the graph buffer. Checked rejection
of missing signals, stopping, navigation, recording lock and mobile widths.
No physical iPhone measurement yet. Next, verify GitHub Pages deployment
and test the public link with the EarPods out. Private inbox unchanged.

## 2026-12-17 16:29 IST — OpenAI Codex

Added Rumble focus to Simulator and shared the filter with the Node.js
offline check. Verified causality, delay response, loop history and
full-clip RMS comparisons. Some delays amplified noise. No private data
in Git. WebKit and Edge agreed on synthetic levels. Edge also passed
file import, playback buffer, music and reset checks.

Next, check iPhone Safari, mic routing and out-of-ear round-trip delay.
Live Lab still has no audible microphone path. The private inbox build
includes the new script on rebuild. Its hosted copy was not redeployed.

## 2026-12-17 16:24 IST — OpenAI Codex

Reviewed private recordings and compared full-band inversion with an ideal
low-frequency filter offline. Time and frequency domain calculations agreed
for full-band inversion. Recordings, notes and report stay outside Git.

Next, test a causal filter offline and include its delay. Active mic routing,
end-to-end delay and physical attenuation remain open. No app changes.

## 2026-12-17 08:43 IST — OpenAI Codex

Added annotated WAV capture and review in Live Lab. GitHub Pages saves
clips locally. The optional owner-only Phase Lab Recordings Site accepts
explicit sends and stores one WAV and note per sample. Setup is in
[inbox/README.md](inbox/README.md).

Tested 30-second stopping, two local clips without uploads, a failed send
and retry, multiline notes, and private retrieval and deletion with synthetic
audio. Signed-out access to the hosted inbox returned HTTP 401.

Next, verify recording on the iPhone, then compare TV-on and TV-muted clips.
Keep private recordings and notes out of the public repository.

## 2026-12-16 19:31 IST — OpenAI Codex

The iPhone screenshot showed a flat spectrum and input below −80 dBFS.
Added low-level scaling, a silent output to keep the analyser rendering,
signal status and a retry that opens the default mic before Web Audio.
Tested silent, muted, suspended and quiet inputs in Edge. A synthetic
440 Hz tone at −93.5 dBFS produced visible bars. The exact cause on the
phone remains unverified. Next, check the active input and speak near it.

## 2026-12-16 19:23 IST — OpenAI Codex

Added [Live Lab](https://gm-hrishi.github.io/wired-headphone-anc/#live), a
microphone analyser with no playback path. Refreshed the simulator, added
sliding controls and a draggable help sheet, and respected reduced motion.

Verified a synthetic 440 Hz signal, silence, denied permission, late approval,
microphone shutdown and simulator playback in Edge. Checked WebKit layouts
from 320 to 1280 pixels. Next, verify Safari input routing on the iPhone
and compare the TV with its sound on and muted.

## 2026-12-16 19:08 IST — OpenAI Codex

Built the [Phase Lab listening demo](https://gm-hrishi.github.io/wired-headphone-anc/)
in `docs/` for GitHub Pages. Checked the 393 × 852 layout and presets in WebKit.
Verified audio output with a Web Audio analyser in Edge, including cancellation,
music isolation, WAV import, A/B switching, reset and narrow screens.
Windows WebKit lacked Web Audio. Physical iPhone playback remains unverified.

Next, test bus rumble in Safari with Lightning EarPods. Compare the simulated
readout with the reference values and check that music persists at zero delay.

## 2026-12-16 12:44 IST — OpenAI Codex

Prepared [wired-headphone-anc](https://github.com/GM-Hrishi/wired-headphone-anc)
for public testing with the original Git history. Added a results table,
clone instructions and a description of the simulation limits. The public
repository is the new origin. The earlier private repository is a backup.

Next, compare the four PASS lines and reference plot on another machine.
License selection and the scope of recorded audio analysis remain open.

## 2026-12-16 12:42 IST — OpenAI Codex

Created the private GitHub repository and prepared the first simulation for
testing. Added the README, pinned dependencies, Git exclusions and project log.
Verified all four checks in a fresh Windows Python 3.11 environment. The
regenerated plot matched the original file byte for byte.

Hrishi will run the [README checks](README.md#run-the-experiment) next.
There are no blockers for offline testing. Recorded bus audio analysis awaits
scope confirmation. Hardware budget, lab access and release licensing are open.
See [PROGRESS.md](PROGRESS.md) for the results and safety requirements.
