"""Original ambient bed for the reel, same sound as the 60 s film: python3 music.py out.wav seconds"""
import sys, wave
import numpy as np

SR, LENGTH = 48000, float(sys.argv[2])
BAR = LENGTH / 36  # the film is exactly 36 bars: 72 bpm at 120 s, 79 at 109 s
rng = np.random.default_rng(7)
# MIDI notes, bass first
D, BM = [50, 57, 61, 64, 66], [47, 54, 57, 62, 66]
G, A = [43, 50, 54, 59, 62], [45, 52, 57, 59, 64]
EM, FSM = [40, 55, 59, 62, 66], [42, 54, 57, 61, 64]
OPEN, INSIDE = [D, BM, G, A], [BM, G, EM, FSM]
# wind and blades, inside the nacelle (from 26.7 s), power path to shore (from 80 s), home
CHORDS = OPEN * 2 + INSIDE * 4 + OPEN * 2 + [G, A, D, D]
# share of the bell notes that play in each bar: open, build, thin out, settle
BELLS = [0.35] * 4 + [0.6] * 4 + [0.75] * 16 + [0.6] * 8 + [0.6, 0.5, 0.35, 0.0]
n = int(LENGTH * SR)
mix = np.zeros((n, 2))
hz = lambda m: 440 * 2 ** ((m - 69) / 12)


def add(start, signal, gain, pan=0.0):
    i = int(start * SR)
    signal = signal[: max(0, n - i)]
    mix[i : i + len(signal), 0] += signal * gain * (1 - pan) ** 0.5
    mix[i : i + len(signal), 1] += signal * gain * (1 + pan) ** 0.5


for bar in range(len(CHORDS)):
    start, chord = bar * BAR, CHORDS[bar]
    t = np.arange(int((BAR + 1.6) * SR)) / SR
    env = np.clip(t / 1.4, 0, 1) * np.clip((BAR + 1.6 - t) / 1.6, 0, 1)
    for k, note in enumerate(chord[1:]):  # pad: detuned pairs, soft upper harmonic
        f = hz(note)
        tone = sum(np.sin(2 * np.pi * f * d * t) + 0.18 * np.sin(4 * np.pi * f * d * t) for d in (0.997, 1.003))
        add(start, tone * env, 0.05, (-0.5, 0.5, -0.25, 0.25)[k])
    add(start, np.sin(2 * np.pi * hz(chord[0] - 12) * t) * env, 0.11)  # bass
    for step in range(8):  # sparse bell-like arpeggio
        if step and rng.random() > BELLS[bar]:
            continue
        note = chord[1 + [0, 2, 1, 3, 2, 3, 1, 2][step]] + 12
        u = np.arange(int(1.8 * SR)) / SR
        pluck = np.sin(2 * np.pi * hz(note) * u) * np.exp(-u * 3.2) * np.clip(u / 0.008, 0, 1)
        add(start + step * BAR / 8, pluck, 0.06, rng.uniform(-0.6, 0.6))

# reverb: convolve with decaying noise, one tail per channel
tail = int(2.2 * SR)
decay = np.exp(-np.arange(tail) / SR * 3.0)
size = 1 << int(np.ceil(np.log2(n + tail)))
for c in range(2):
    ir = rng.standard_normal(tail) * decay
    ir /= np.sqrt((ir ** 2).sum())
    wet = np.fft.irfft(np.fft.rfft(mix[:, c], size) * np.fft.rfft(ir, size), size)[:n]
    mix[:, c] = 0.75 * mix[:, c] + 0.35 * wet

mix *= 0.7 / np.abs(mix).max()
w = wave.open(sys.argv[1], "wb")
w.setnchannels(2)
w.setsampwidth(2)
w.setframerate(SR)
w.writeframes((mix * 32767).astype(np.int16).tobytes())
w.close()
