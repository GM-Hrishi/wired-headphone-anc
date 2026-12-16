# DIY ANC for wired headphones

Updated 16 December 2026

## Current phase
Phase 0 — Simulation. Milestone 2 is ready for a listening test in Safari.

## Completed steps and results
- Added https://gm-hrishi.github.io/wired-headphone-anc/ to the public project.
- Python and browser results at 1 ms agree. Bus rumble changed by -5.72 dB,
  100 Hz by -4.18 dB and 500 Hz by +6.02 dB.
- Python matched theory at 691 frequencies and preserved music within 1e-12.
- Checked the phone layout in WebKit. Edge passed audio, music and WAV tests.
- iPhone playback and physical attenuation remain unverified.

## Decisions
- Aim for open-source wired ANC for bus travel with music playback.
- Simulate playback locally using a clean noise reference and no microphone.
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
In Safari, compare ANC off and on with bus rumble. Enable music, then set
delay to zero at 100% strength. Only the melody should remain.
