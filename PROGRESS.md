# DIY ANC for wired headphones

Updated 17 December 2026

## Current phase
Milestone 7 — Check out-of-ear round-trip timing in Live Lab.

## Completed steps and results
- Added a three-chirp test with an out-of-ear guard. Verified the detector
  with synthetic signals and the interface in Edge. No real mic playback.
- Live Lab at https://gm-hrishi.github.io/wired-headphone-anc/#live
- Hrishi confirmed the live graph is visible on the iPhone.
- Verified two local WAV clips and a 30-second stop with synthetic input.
- Verified private send, note retrieval, WAV integrity and deletion.
- Verified retry after a failed upload and support for multiline notes.
- Edge detected a synthetic 440 Hz tone at -15.1 dBFS and cleared on silence.
- Verified mic shutdown, permission handling and WebKit layouts.
- Hrishi tried the zero-delay simulation with Lightning EarPods.
- Python and browser results at 1 ms agree. Bus rumble changed by -5.72 dB,
  100 Hz by -4.18 dB and 500 Hz by +6.02 dB.
- Python matched theory at 691 frequencies and preserved music within 1e-12.
- The iPhone showed a flat graph below −80 dBFS. Added mic retry and scaling.
- Edge displayed a synthetic 440 Hz signal at −93.5 dBFS after the fix.
- Verified that user-supplied Live Lab WAVs contain usable audio and notes.
- Compared recorded spectra over time and simulated full-band and
  low-frequency inversion. The ideal filter adds no processing delay.
- Added Rumble focus in Simulator and a full-clip Node.js check. The
  filter includes its own phase shift in addition to the selected delay.
- Checked the filter against an independent calculation on private WAVs.
  Verified the synthetic loop in WebKit and Edge, plus WAV import in Edge.
- Mic routing, round-trip latency and physical attenuation remain unverified.

## Decisions
- Aim for open-source wired ANC for bus travel with music playback.
- Keep microphone analysis local and separate from simulated playback.
- GitHub Pages saves WAVs locally. Only Send on the private Site uploads.
- Start with software. Test one cheap 3.5 mm earbud before modifying EarPods.
- Defer purchases and the Lightning adapter until physical testing.
- Test all hardware changes out of ear. Verify output limiting, stability,
  passive bypass and protected, fused battery power before wearing.

## Parts and equipment
- Lightning EarPods, iPhone 14 Pro and multimeter. No ANC parts selected.

## Open questions
- Scope and signal generator access, hardware budget and active iPhone mic.
- License choice.

## Next step
Verify publication, then test Round-trip delay in iPhone Safari with both
earbuds out, volume low and one earbud near the active mic. Check the input
name and repeatability. Keep mic playback disabled.
