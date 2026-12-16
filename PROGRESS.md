# DIY ANC for wired headphones

Updated 16 December 2026

## Current phase
Phase 0 — Offline simulation. Milestone 1 is ready for Hrishi to test.

## Completed steps and results
- Public repository: https://github.com/GM-Hrishi/wired-headphone-anc
- Added clone instructions, expected output and model assumptions to the README.
- Verified anc_sim.py in a fresh Windows environment with Python 3.11.1,
  NumPy 2.4.6 and Matplotlib 3.11.2. The plot reproduced byte for byte.
- At zero delay, the 100 Hz tone cancelled completely.
- At 1 ms, 100 Hz changed by -4.18 dB and 500 Hz by +6.02 dB.
- Synthetic rumble changed by -5.72 dB RMS over four seconds.
- Music matched within 1e-12 with a clean noise reference.
- The earlier sweep matched theory at 691 frequencies from 10 to 700 Hz.
- Physical attenuation, music quality and stability remain unverified.

## Decisions
- Aim for open-source wired ANC for bus travel with music playback.
- Start with software. Test one cheap 3.5 mm earbud before modifying EarPods.
- Defer purchases and the Lightning adapter until physical testing.
- Test all hardware changes out of ear. Verify output limiting, stability,
  passive bypass and protected, fused battery power before wearing.

## Parts and equipment
- No ANC parts selected. A multimeter is available. No external mic yet.

## Open questions
- Scope and signal generator access, hardware budget and actual bus spectrum.
- License choice.

## Next step
Hrishi runs the README checks and compares the plot. Confirm scope before
adding recorded bus audio analysis, hardware designs or parts lists.
