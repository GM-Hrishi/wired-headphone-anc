# Active noise cancellation for wired headphones

How much does a 1 ms delay matter on a bus? This offline Python experiment models one ear receiving synthetic engine rumble, music and an inverted copy of the rumble. At 100 Hz the tone gets quieter. At 500 Hz the same delay makes it louder.

The script uses synthetic signals and writes a plot. It requires no microphone, headphones or audio playback.

![Simulated level change versus frequency and the first 100 ms of engine rumble](anc_delay.png)

## Run the experiment

Open a terminal in the `ANC_WIRED_HEADPHONES` folder. The first two commands should show that folder and list `anc_sim.py` and `requirements.txt`. Use Python 3.11 to reproduce the tested environment. Install the dependencies once, then use just the final command for repeat runs.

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

Each run regenerates [anc_delay.png](anc_delay.png). The two finite tone checks allow 0.1 dB of error. Negative values mean quieter sound and positive values mean louder sound.

## What the model assumes

At 48 kHz, 48 samples represent 1 ms. The model adds the current noise to an inverted copy from 48 samples ago. At 500 Hz that delay is half a cycle, so inversion brings the copy back into phase with the original and doubles the pressure.

The model gives the cancellation path a clean copy of the noise and assumes equal amplitudes. The music check subtracts two otherwise identical runs to verify the music contribution. A real feedback microphone would also pick up music. Actual earbud attenuation, stability and playback quality still need physical tests.

See [project progress](PROGRESS.md) and the [agent handoff](AGENT_BOARD.md).
