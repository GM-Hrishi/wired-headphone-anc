# Wired Headphone ANC

[Open Tone bench](https://gm-hrishi.github.io/wired-headphone-anc/bench.html) · [Open Simulator](https://gm-hrishi.github.io/wired-headphone-anc/) · [Open Live Lab](https://gm-hrishi.github.io/wired-headphone-anc/#live)

Why does a 1 ms delay reduce a 100 Hz hum but double the sound pressure of a 500 Hz tone? The browser demo and offline Python experiment explore how timing affects active noise cancellation (ANC) for wired headphones.

## Try physical cancellation on a table

**Keep both earbuds out for the entire experiment.** This prototype tries to
reduce one steady tone at the cable microphone. It has passed synthetic tests.
Physical attenuation and iPhone audio routing still need verification. It
does not provide wearable ANC or speech suppression.

1. Lay the wired EarPods on a table. Connect them to the iPhone. Aim one
   earbud at the cable microphone about 1 cm away. Leave the other farther
   away. Stop music and keep both device volumes low.
2. On a laptop using its own speakers, open the
   [200 Hz source](https://gm-hrishi.github.io/wired-headphone-anc/bench.html?source)
   and start it. The tone ends after 45 seconds or when the tab is hidden.
3. In iPhone Safari open [Tone bench](https://gm-hrishi.github.io/wired-headphone-anc/bench.html).
   Start the mic. Verify that speaking near the cable moves the meter more
   than speaking near the phone. If the input is unclear, stop.
4. Confirm the setup and run the six-second test. Stay quiet and still.
   Look for two drops of at least 3 dB within 3 dB of one another. Repeat
   without moving the setup. See **Review measurements** for the controls.
5. Stop the laptop tone. Try **Room hum** near a steady fan or appliance.
   The first two seconds check for a stable 50–220 Hz tone. No match means
   no output. Keep the mic out of airflow.

If the source is too faint, move it closer. If the response is weak, move
the earbud closer to the cable mic. Avoid raising volume to force a reading.
The controller does not play the microphone signal or upload recordings.
See [research, measurement limits and next steps](RESEARCH.md).

## Compare prediction with delayed inversion

In Simulator select **Audio file**, then **Compare delays**. In Live Lab a
new recording of at least two seconds has the same shortcut. After a
successful timing test, **Test this delay in Simulator** includes the last
round trip from the same tab. Repeat the measurement if the route changes.

The comparison scores the later part of the clip at 100% strength, leaving
playback alone. The two columns use the same time range for each delay.
The predictor learns from the first half, capped at eight seconds. The
browser imports up to 20 seconds. Command-line tests use the entire WAV.

With Node.js, run from the repository root. No packages or real audio
devices are needed. A successful run prints PASS lines.

```powershell
Get-Location
Get-ChildItem
node check_tone.cjs
node check_timing.cjs
node check_predict.cjs
node check_rumble.cjs
```

Both `node check_predict.cjs recordings/sample.wav` and
`node check_tone.cjs recordings/sample.wav` take optional Live Lab WAVs.
The latter checks for stable tones in consecutive two-second windows.
Keep personal audio and notes out of issues, commits and pull requests.

## Listen on your phone

1. Connect your headphones and start with the phone volume low. Select **Bus rumble** and tap **Play**.
2. Switch between **ANC off** and **ANC on**. With the default 1 ms delay and 100% strength, expect a change from 0.00 to −5.72 dB.
3. Turn on **Add music**. The melody plays separately while the noise changes. Try reducing the delay to zero to isolate the music.
4. Use **Audio file** to try a recording saved in Files. The browser loops up to 20 seconds from a file of up to 10 MB. Decoding depends on your browser. The recording stays on the device.

Simulator uses a clean copy of the noise and only changes its own playback. The displayed change is a ratio of simulated RMS levels. Measuring real-world attenuation at the ear requires a physical prototype.

### Try Rumble focus

Select **Bus rumble**, leave **ANC on** and set strength to 100%. Turn on
**Rumble focus** under the sound sources. At 0.5 ms the synthetic loop should
read −7.85 dB. At 2 ms it should read −0.40 dB. Try the same settings with
**Audio file**. A positive reading means the recording got louder.

The [filter](docs/rumble.js) applies a first-order high-pass at 20 Hz and a
first-order low-pass at 200 Hz to the cancellation signal. Each sample uses
the current input and two stored values. The filter changes phase even at
zero added delay. The slider adds a separate delay. The original recording
and added music stay unfiltered.

### Check a full recording offline

With Node.js (tested on 24), run these commands from the project folder.
The second command takes one or more mono 16-bit PCM WAVs from Live Lab.
Use your own file path. The checks need no packages or audio devices.

```sh
node check_rumble.cjs
node check_rumble.cjs recordings/sample.wav
```

The first command checks causality, a 100 Hz tone and loop history. The
second also reports total RMS change at 100% strength and flags increases
with `LOUDER`. Each clip starts with zero history. The browser loops the
first 20 seconds, fades the edges and uses the preceding loop as history,
so its readings can differ. Keep personal clips under `recordings/`, which
Git ignores.

## Measure a sound in the room

1. Open **Live Lab** in Safari, tap **Start microphone** and allow access. Check the microphone name under **Audio input**. Safari may give a generic label.
2. Keep the phone and EarPods still, then mute and unmute a nearby TV. Watch the spectrum and compare input levels. A peak that follows the TV is a candidate for further study.
3. Tap **Stop microphone** to end the test. Switching to Simulator or hiding the page also releases the microphone.

Live Lab analyses the input locally. Recording starts only when you tap **Record sample**. The peak estimate covers 20 Hz to 10 kHz. The meter reads digital RMS level in dBFS. It cannot measure sound pressure at your ear. Input latency comes from the browser when available and excludes the output path. The analysis window spans 8,192 samples.

## Estimate round-trip delay

1. Remove both earbuds and set phone volume low. In a quiet room, start
   the microphone in Live Lab. Check the input name and meter.
2. Hold one earbud next to the active mic. Under **Round-trip delay**,
   confirm both earbuds are out and tap **Play 3 test chirps**.
3. Note the result and microphone name, then stop the mic. If detection
   fails, check the input and move the earbud closer.

The median of three matched sweeps includes playback, air travel and
microphone capture. The test rejects ambiguous matches or a spread above
2 ms. It cannot verify the audio route or measure real ANC. Test audio
stays in memory. Run `node check_timing.cjs` for synthetic checks.

## Compare two recordings

1. In Live Lab, enter a note such as “TV playing, 2 m away” and tap **Record sample**. Keep the tab open.
2. Tap **Stop recording** after 10–15 seconds. The recorder stops automatically at 30 seconds.
3. Review the waveform, play the clip and edit the note if needed. Tap **Save WAV** before leaving the page.
4. Mute the TV, keep the mic in place and repeat with the note “TV muted”.

The GitHub Pages version keeps clips in the current tab. WAV files contain mono 16-bit PCM at the browser's audio sample rate and the note in a UTF-8 INFO comment. Each preview waveform scales independently. Use the WAV samples to compare levels across clips.

An optional [private inbox](inbox/README.md) adds **Send** to store a clip and note together. The public demo has no upload endpoint.

## Results at a glance

| Signal | Delay | Simulated change in RMS level |
| --- | ---: | ---: |
| 100 Hz tone | 0 ms | Zero residual |
| 100 Hz tone | 1 ms | −4.18 dB |
| 500 Hz tone | 1 ms | +6.02 dB |
| Synthetic engine rumble | 1 ms | −5.72 dB |

Negative values mean quieter sound. Positive values mean louder sound. These values describe an ideal model with a clean noise reference.

![Simulated level change versus frequency and the first 100 ms of engine rumble](anc_delay.png)

## Run the experiment

Use Git and Python 3.11. The simulation was tested on Windows with Python 3.11.1, NumPy 2.4.6 and Matplotlib 3.11.2.

Start in the parent folder where you keep projects. Check the location and directory listing before cloning. If you already have a checkout, open it and skip the clone step.

```sh
pwd
ls
git clone https://github.com/GM-Hrishi/wired-headphone-anc.git
cd wired-headphone-anc
```

Choose the commands for your platform. The folder listing should include `anc_sim.py` and `requirements.txt`. After the first successful run, only the final command is needed to repeat the experiment.

### Windows PowerShell

```powershell
Get-Location
Get-ChildItem
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe anc_sim.py
```

### Ubuntu or macOS

```bash
pwd
ls
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python anc_sim.py
```

### Expected output

```text
PASS  100 Hz, 0 ms  zero residual
PASS  100 Hz, 1 ms  -4.18 dB
PASS  500 Hz, 1 ms  +6.02 dB
Synthetic rumble, 1 ms  -5.72 dB RMS
PASS  Music matches input to 1e-12 with a noise-only reference
Saved anc_delay.png
```

Each run regenerates [anc_delay.png](anc_delay.png). A successful run prints four `PASS` lines. The two finite tone checks allow 0.1 dB of error.

## What the model assumes

At 48 kHz, 48 samples represent 1 ms. The model adds music, the current noise and an inverted copy of the noise from 48 samples ago.

```text
pressure at ear = music + noise(t) − noise(t − delay)
```

At 100 Hz, 1 ms is one tenth of a cycle, so the inverted wave still cancels part of the original. At 500 Hz, the delay is half a cycle. Inverting the delayed wave brings it back into phase with the original and doubles the pressure.

The model gives the cancellation path a clean copy of the noise and assumes equal amplitudes. The music check subtracts two otherwise identical runs to verify the music contribution. A real feedback microphone would also pick up music. Actual earbud attenuation, stability and playback quality still need physical tests.

## Next experiment

Repeat Tone bench with a fixed microphone and speaker position. Record both
trials, the mic label, frequency, input processing status and round-trip
estimate. See the [project log](PROGRESS.md) for open questions.

If your results differ, [open an issue](https://github.com/GM-Hrishi/wired-headphone-anc/issues/new) with your operating system, Python version and terminal output.
