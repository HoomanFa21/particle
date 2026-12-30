"""Original music bed for the reel: python3 music.py music.wav seconds
The same pads and plucked string as the earlier films, with its own harmony and a slow
running figure in the low strings that follows the machine."""
import sys, wave
import numpy as np

SR, LENGTH = 48000, float(sys.argv[2])
BARS = 40
BAR = LENGTH / BARS  # about 82 bpm
rng = np.random.default_rng(41)
n = int(LENGTH * SR)
hz = lambda m: 440 * 2 ** ((m - 69) / 12)


def track():
    return np.zeros((n, 2))


def add(mix, start, signal, gain, pan=0.0):
    i = int(start * SR)
    signal = signal[: max(0, n - i)]
    mix[i : i + len(signal), 0] += signal * gain * (1 - pan) ** 0.5
    mix[i : i + len(signal), 1] += signal * gain * (1 + pan) ** 0.5


def room(mix, wet, seconds=2.2):
    tail = int(seconds * SR)
    decay = np.exp(-np.arange(tail) / SR * 3.0)
    size = 1 << int(np.ceil(np.log2(n + tail)))
    out = mix.copy()
    for c in range(2):
        ir = rng.standard_normal(tail) * decay
        ir /= np.sqrt((ir**2).sum())
        out[:, c] = (1 - wet) * mix[:, c] + wet * np.fft.irfft(np.fft.rfft(mix[:, c], size) * np.fft.rfft(ir, size), size)[:n]
    return out


def pluck(note, seconds=2.2):
    """Santur-like string: a few harmonics, the high ones dying first, two strings slightly apart."""
    u = np.arange(int(seconds * SR)) / SR
    f = hz(note)
    tone = sum(np.sin(2 * np.pi * f * k * d * u) * np.exp(-u * (2.2 + 1.5 * k)) / k**1.25 for k in range(1, 7) for d in (0.9985, 1.0015))
    return tone * np.clip(u / 0.003, 0, 1) * np.clip((seconds - u) / 0.1, 0, 1)


# MIDI notes, bass first
DM, BB, F, CC = [38, 53, 57, 62, 65], [46, 53, 58, 62, 65], [41, 53, 57, 60, 65], [48, 55, 60, 64, 67]
GM, AM = [43, 50, 55, 58, 62], [45, 52, 57, 60, 64]
# the question, the shaft, inside the machine, the ring and the jacks, the station, the train
CHORDS = [DM, BB, F, CC, DM] + [BB, F, GM, CC, F] + [DM, BB, F, CC, GM, BB, CC] + [DM, F, BB, CC, DM, F, BB, CC, F] + [GM, DM, BB, F, CC, CC] + [DM, BB, F, CC, BB, CC, F, F]
PLUCKS = [0.35, 0.45, 0.45, 0.4, 0.3] + [0.55] * 5 + [0.65] * 7 + [0.6] * 9 + [0.7] * 6 + [0.6, 0.7, 0.75, 0.7, 0.75, 0.6, 0.4, 0.0]
RUN = [0.0, 0.0, 0.2, 0.3, 0.2] + [0.3, 0.5, 0.6, 0.6, 0.7] + [0.8] * 7 + [0.6, 0.7, 0.8, 0.8, 0.5, 0.8, 1, 1, 0.8] + [0.8, 0.9, 1, 1, 1, 0.8] + [0.5, 0.7, 0.8, 0.9, 0.9, 0.7, 0.4, 0.0]
assert len(CHORDS) == len(PLUCKS) == len(RUN) == BARS
music = track()
for bar, chord in enumerate(CHORDS):
    start = bar * BAR
    t = np.arange(int((BAR + 1.6) * SR)) / SR
    env = np.clip(t / 1.2, 0, 1) * np.clip((BAR + 1.6 - t) / 1.6, 0, 1)
    for k, note in enumerate(chord[1:]):
        f = hz(note)
        add(music, start, sum(np.sin(2 * np.pi * f * d * t) + 0.18 * np.sin(4 * np.pi * f * d * t) for d in (0.997, 1.003)) * env, 0.045, (-0.5, 0.5, -0.25, 0.25)[k])
    add(music, start, np.sin(2 * np.pi * hz(chord[0] - 12) * t) * env, 0.09)
    for step in range(8):
        if step and rng.random() > PLUCKS[bar]:
            continue
        note = chord[1 + [0, 2, 1, 3, 2, 3, 1, 2][step]] + 12
        add(music, start + step * BAR / 8 + rng.uniform(0, 0.012), pluck(note), 0.055 * rng.uniform(0.75, 1), rng.uniform(-0.5, 0.5))
    for step in range(8):  # the running figure
        if RUN[bar]:
            add(music, start + step * BAR / 8, pluck(chord[1 + [0, 1, 2, 1, 3, 1, 2, 1][step]], 1.1), 0.030 * RUN[bar], 0.35 * (-1) ** step)
music = room(music, 0.32)

music *= 0.7 / np.abs(music).max()
w = wave.open(sys.argv[1], "wb")
w.setnchannels(2)
w.setsampwidth(2)
w.setframerate(SR)
w.writeframes((np.clip(music, -1, 1) * 32767).astype(np.int16).tobytes())
w.close()
