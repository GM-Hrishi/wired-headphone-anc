# Wired Headphone ANC

**Why does a 1 ms delay reduce a 100 Hz hum but double the sound pressure of a 500 Hz tone?** This Python experiment explores how timing affects active noise cancellation (ANC) for wired headphones.

The long-term goal is to reduce bus rumble while preserving music playback. The current version simulates one ear offline with synthetic signals. It runs without audio hardware and writes a plot to disk. Live cancellation and physical earbud testing are future work.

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

Compare the synthetic rumble with a real bus recording and study how the result varies with delay. See the [project log](PROGRESS.md) for completed checks and open questions.

If your results differ, [open an issue](https://github.com/GM-Hrishi/wired-headphone-anc/issues/new) with your operating system, Python version and terminal output.
