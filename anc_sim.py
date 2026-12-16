"""Run with Python 3, NumPy and Matplotlib. Writes anc_delay.png beside this file.

One simulated ear receives music, outside noise and an inverted copy of the
noise. The reference contains only noise. The driver has unity gain and a
pure delay. All signals use arbitrary pressure units. No audio devices are used.
"""

from pathlib import Path

import matplotlib
import numpy as np

matplotlib.use("Agg")  # Save the figure even on a computer without a display.
import matplotlib.pyplot as plt


SAMPLE_RATE = 48_000
DELAY = 48  # samples, exactly 1 ms at 48 kHz
OUTPUT = Path(__file__).with_name("anc_delay.png")


def at_ear(noise, music, delay):
    """Add the three pressures. The cancellation signal starts after delay samples."""
    anti_noise = np.zeros_like(noise)
    anti_noise[delay:] = -noise[:len(noise) - delay]
    return music + noise + anti_noise


def rms(signal):
    return np.sqrt(np.mean(signal**2))


def level_change(before, after):
    """Negative dB means quieter. Exact cancellation has zero residual pressure."""
    ratio = rms(after) / rms(before)
    return -np.inf if ratio == 0 else 20 * np.log10(ratio)


def check_tones():
    # Generate 1 ms of history so each measurement covers one full second
    # of steady state, with an integer number of cycles for both test tones.
    time = np.arange(-DELAY, SAMPLE_RATE) / SAMPLE_RATE
    silence = np.zeros_like(time)
    results = []
    for frequency, delay, expected in [(100, 0, -np.inf), (100, DELAY, -4.2), (500, DELAY, 6.0)]:
        tone = np.sin(2 * np.pi * frequency * time)
        residual = at_ear(tone, silence, delay)
        change = level_change(tone[DELAY:], residual[DELAY:])
        if not np.isclose(change, expected, atol=0.1, rtol=0):
            raise AssertionError(f"{frequency} Hz at {delay} samples: {change} dB, expected {expected}")
        result = "zero residual" if change == -np.inf else f"{change:+.2f} dB"
        print(f"PASS  {frequency} Hz, {1000 * delay / SAMPLE_RATE:g} ms  {result}")
        if delay:
            results.append((frequency, change))
    return results


def check_mix():
    # Synthetic engine sound with a slowly changing fundamental and harmonics.
    time = np.arange(-DELAY, 4 * SAMPLE_RATE) / SAMPLE_RATE
    frequency = 60 + 10 * np.sin(2 * np.pi * 0.5 * time)
    phase = 2 * np.pi * np.cumsum(frequency) / SAMPLE_RATE
    rumble = np.sin(phase) + 0.5 * np.sin(2 * phase) + 0.25 * np.sin(3 * phase)

    # Four notes with a smooth envelope and a bass line overlapping the rumble.
    notes = np.array([220, 262, 330, 294])
    beat = np.floor(time).astype(int) % len(notes)
    melody = np.sin(2 * np.pi * notes[beat] * time) * np.sin(np.pi * time)**2
    music = 0.4 * melody + 0.2 * np.sin(2 * np.pi * 110 * time)

    noise_only = at_ear(rumble, np.zeros_like(time), DELAY)
    mix = at_ear(rumble, music, DELAY)
    # Subtract matched runs to isolate the music contribution, even where
    # its frequency overlaps the engine harmonics. This requires a clean reference.
    np.testing.assert_allclose(mix - noise_only, music, rtol=0, atol=1e-12)
    before = rumble[DELAY:]
    after = noise_only[DELAY:]
    change = level_change(before, after)
    print(f"Synthetic rumble, 1 ms  {change:+.2f} dB RMS")
    print("PASS  Music matches input to 1e-12 with a noise-only reference")
    return before, after, change


def plot_results(results, before, after, change):
    fig, (response, waveform) = plt.subplots(2, 1, figsize=(10, 7), layout="constrained")
    ink, green, orange = "#18314b", "#00796b", "#b74418"
    for axis in (response, waveform):
        axis.spines[["top", "right"]].set_visible(False)
        axis.tick_params(colors=ink)
        axis.grid(axis="y", color="#dce4eb", linewidth=0.8)
        axis.set_axisbelow(True)

    # For two equal sinusoids the residual amplitude ratio is
    # |1 - exp(-j*2*pi*f*delay)| = 2*|sin(pi*f*delay)|.
    frequencies = np.arange(10, 701)
    ratio = 2 * np.abs(np.sin(np.pi * frequencies * DELAY / SAMPLE_RATE))
    curve = 20 * np.log10(ratio)
    response.set_title("One ear  /  A 1 ms delay can turn cancellation into amplification",
                       loc="left", color=ink, weight="bold", pad=12, fontsize=15)
    response.axhline(0, color=ink, lw=1)
    response.fill_between(frequencies, curve, 0, where=curve < 0, color=green, alpha=0.14)
    response.fill_between(frequencies, curve, 0, where=curve > 0, color=orange, alpha=0.12)
    response.plot(frequencies, curve, color=ink, lw=2)
    for frequency, db in results:
        color = green if db < 0 else orange
        response.scatter(frequency, db, color=color, s=60, zorder=3)
        response.annotate(f"{frequency} Hz   {db:+.2f} dB", (frequency, db),
                          xytext=(12, -22), textcoords="offset points", color=color, weight="bold")
    response.set(xlim=(0, 700), ylim=(-25, 9), xlabel="Frequency (Hz)",
                 ylabel="Level change (dB)")
    response.text(690, -1.3, "0 dB = equal level", ha="right", va="top", color=ink)

    waveform.set_title(f"Synthetic rumble  /  {change:+.2f} dB over four seconds",
                       loc="left", color=ink, weight="bold", pad=10, fontsize=13)
    count = SAMPLE_RATE // 10
    milliseconds = 1000 * np.arange(count) / SAMPLE_RATE
    waveform.plot(milliseconds, before[:count], color="#7c8da2", lw=1.6, label="Original")
    waveform.plot(milliseconds, after[:count], color=green, lw=2, label="Residual")
    waveform.set(xlim=(0, 100), ylim=(-1.8, 2.2), xlabel="First 100 ms of the analysis window",
                 ylabel="Pressure (arbitrary units)")
    waveform.legend(loc="upper right", frameon=False, ncol=2)
    fig.supxlabel("Ideal simulation   /   Clean noise reference, equal amplitudes, pure delay",
                  fontsize=10, color=ink)
    fig.savefig(OUTPUT, dpi=160)
    plt.close(fig)


if __name__ == "__main__":
    tone_results = check_tones()
    original, residual, rumble_change = check_mix()
    plot_results(tone_results, original, residual, rumble_change)
    print(f"Saved {OUTPUT.name}")
