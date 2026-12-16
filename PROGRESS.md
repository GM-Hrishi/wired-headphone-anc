# DIY ANC for wired headphones

Updated 16 December 2026

## Current phase
Milestone 3 — Live microphone analysis in Safari.

## Completed steps and results
- Live Lab at https://gm-hrishi.github.io/wired-headphone-anc/#live
- Edge detected a synthetic 440 Hz tone at -15.1 dBFS and cleared on silence.
- Verified mic shutdown, permission handling and WebKit layouts.
- Hrishi tried the zero-delay simulation with Lightning EarPods.
- Python and browser results at 1 ms agree. Bus rumble changed by -5.72 dB,
  100 Hz by -4.18 dB and 500 Hz by +6.02 dB.
- Python matched theory at 691 frequencies and preserved music within 1e-12.
- The iPhone showed a flat graph below −80 dBFS. Added mic retry and scaling.
- Edge displayed a synthetic 440 Hz signal at −93.5 dBFS after the fix.
- iPhone mic routing and physical attenuation remain unverified.

## Decisions
- Aim for open-source wired ANC for bus travel with music playback.
- Keep microphone analysis local and separate from simulated playback.
- Start with software. Test one cheap 3.5 mm earbud before modifying EarPods.
- Defer purchases and the Lightning adapter until physical testing.
- Test all hardware changes out of ear. Verify output limiting, stability,
  passive bypass and protected, fused battery power before wearing.

## Parts and equipment
- Lightning EarPods, iPhone 14 Pro and multimeter. No ANC parts selected.

## Open questions
- Scope and signal generator access, hardware budget and actual bus spectrum.
- License choice.

## Next step
Speak near the EarPods mic in Live Lab. If it stays silent, retry with
default settings and compare with the EarPods unplugged.
