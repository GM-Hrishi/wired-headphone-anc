# From a steady tone to commuter ANC

## What the phone can test

The present experiment asks whether the earbud can reduce a steady external
tone **where the microphone sits**. A pass establishes a local change on that
input. It cannot establish the sound level at either eardrum. Fit, distance
and the route from the driver to each ear matter. Even a perfect minimum at
one point can leave other points unchanged or louder.

Apple describes the [Lightning EarPods](https://www.apple.com/shop/product/mwty3am/a/earpods-lightning-connector)
and their inline remote. Its [ANC description](https://support.apple.com/en-us/108918)
explains how headphones with an external reference and an inward-facing
microphone sense different parts of the sound field. The cable mic in this
experiment occupies just one position. See also the research on
[local zones of quiet](https://www.sciencedirect.com/science/article/pii/S096706611100178X).

```text
Laptop tone or steady appliance hum ──────┐
                                         v
                                      cable mic ──> tone amplitude and phase
                                         ^                      |
                                         |                      v
              earbud <── bounded oscillator <── calibrated correction
```

No raw microphone samples go to the speaker. All processing in this test
is local. Use the [bench instructions](README.md#try-physical-cancellation-on-a-table).
An audio sample cap limits digital values. It does not bound acoustic SPL
on an unknown volume setting or transducer. Keep both earbuds out. For
exposure background see [WHO safe listening guidance](https://www.who.int/news-room/questions-and-answers/item/deafness-and-hearing-loss-safe-listening).

## Why one frequency can survive a long delay

For a sinusoid of frequency f, a delayed inverted copy of equal amplitude
leaves a relative amplitude of `2 |sin(π f τ)|` with τ in seconds. At
100 Hz a delay of 1 ms gives about −4.18 dB. At 500 Hz it gives +6.02 dB.
Timing errors matter even when the reference is perfect.

For a steady tone, the next cycle is predictable. The controller estimates
the entire output-to-mic response at that tone, including its phase. This
works only as long as the path and source remain stable. The approach
uses the narrowband principle in [TI's ANC application report](https://www.ti.com/lit/an/spra042/spra042.pdf)
and the distinction between the disturbance path and actuator path in
[this review of filtered-x algorithms](https://link.springer.com/article/10.1186/s13634-023-01088-x).
The code uses a short two-probe calibration and fixed trials. It does not
run a continuously adapting feedback loop.

## How Tone bench decides

1. Laptop mode assumes a separate device emitting 200 Hz. Room mode scans
   two seconds of audio for a stable 50–220 Hz component. A coarse Goertzel
   scan locates the strongest bin. Four half-second estimates check its
   amplitude and refine frequency from phase drift.
2. The audio worklet runs eight 750 ms slots. It measures near the end
   of each slot after 500 ms of settling. Two approximately 100 ms windows
   estimate the sine and cosine components. Slots use the sequence below.

   | Slot | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 |
   | --- | --- | --- | --- | --- | --- | --- | --- | --- |
   | Earbud | Off | +Probe | −Probe | Off | On | Off | On | Off |

3. The two probes have opposite phases and peak amplitude 0.005. The
   controller subtracts an estimate of the external tone at each probe
   time, using the drift between the first two off slots. Both estimates
   of the response must agree. If P is the measured response to one probe
   and D the predicted external tone, the requested complex command is
   `−0.8 × 0.005 × D / P`. Its peak magnitude is capped at 0.015.
4. The 80% target would leave 20% of the tone under ideal conditions,
   about −14 dB. That figure is a design target. Hardware results are
   unknown. Each trial uses the RMS of its adjacent off amplitudes as the
   reference. Both trials must decrease at least 3 dB and agree within
   3 dB. These are project acceptance criteria.
5. Each trial checks that the tone fell and the response was plausible.
   The test rejects clipping, missing signals, inconsistent probes and
   changes in the off measurements. A probe itself can increase the sound.
   No check can guarantee that a short transient will be caught in time.
   A reported level compares only the target component.

If the browser reports echo cancellation, gain control or noise suppression
enabled, the bench stops. Missing settings appear as unverified. Electrical
leakage, audio routing, unreported processing or a synchronized source change
can still bias the result. Repeat after moving the earbud farther from the
mic as a control. A response insensitive to distance deserves investigation.
An independent measurement mic at the same position would strengthen the test.

## What to learn from the bus experiment

Feedforward ANC needs a useful reference before the disturbance reaches
the target. The time available varies with source direction and microphone
placement. See the [headset causality study](https://www.sciencedirect.com/science/article/abs/pii/S0003682X1400005X)
and [prediction filter design for headphones](https://ietresearch.onlinelibrary.wiley.com/doi/10.1049/iet-spr.2012.0161).
Speech, changing engine speed and road impacts make the future hard to
predict. A large share of energy below 200 Hz can coexist with little energy
in a single stable tone. Test stability separately from frequency content.

The prediction comparison uses 24 recent averages, each about 0.25 ms
wide, spaced about 0.5 ms apart. Ridge regression learns to predict a
future sample at each requested delay. The last training target precedes
the split. Coefficients then freeze. The first scored target arrives one
delay after the split. Compare both models on those exact samples. A
positive number means an increase. There is no circular sample history.

Both models assume the reference is the same signal as the disturbance
at the ear, the driver has unit gain and its only effect is delay.
Neither assumption has been verified for these EarPods. The simulator's
music signal is separate. A real mic would also hear leakage from music,
which could cause the controller to attenuate wanted sound.

## Software and hardware decisions

| Route | What it offers | Evidence needed before moving on |
| --- | --- | --- |
| Safari | Accessible calibration, out-of-ear testing, offline prediction | Repeatable measurements with the expected mic. The [Web Audio latency hint](https://www.w3.org/TR/webaudio/#dom-audiocontextoptions-latencyhint) is a request. Inspect the [capture settings](https://www.w3.org/TR/mediacapture-streams/#dom-mediastreamtrack-getsettings) and measure the full path. |
| Native iOS | More control over route, buffer requests and processing | Apple's [session preferences](https://developer.apple.com/library/archive/qa/qa1631/_index.html) require checking actual values after activation. [Measurement mode](https://developer.apple.com/documentation/avfaudio/avaudiosession/mode-swift.struct/measurement) minimizes system processing. Benchmark the actual route before assuming a useful advantage. |
| Local earbud hardware | A short, fixed path and a microphone near the target | First build an out-of-ear fixture with a cheap sacrificial earbud. Measure the transfer function and residual sound at the target. Keep the Lightning pair intact. |

The often quoted 5 µs number for the Analog Devices ADAU1787 is for
768 kHz **with FastDSP bypassed**. Check the [manufacturer's datasheet](https://www.analog.com/media/en/technical-documentation/data-sheets/adau1787.pdf)
before considering that device. This is neither a measured loop delay nor
a purchase recommendation. Local availability and cost are unverified.

For a later broadband prototype, the next control experiment is filtered-x
LMS with separate reference and error mic data. Fit the driver-to-error-mic
path first, then use that model to update the controller in the correct
phase. One cable-mic recording cannot identify both paths. Compare on/off
at a fixed ear simulator across placements, with and without music. Check
for amplification outside the target band, clipping and instability.
Keep the prototype out of ear pending independent output limiting,
verified stability, passive bypass and power protection. No wiring change
or hardware purchase is required to run the current software.
