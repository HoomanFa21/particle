"""Original bed for the reel plus small sounds on the picture: python3 music.py music.wav effects.wav seconds
Same harmony and pads as the offshore wind film, with a warmer plucked string on top."""
import sys, wave
import numpy as np

SR, LENGTH = 48000, float(sys.argv[3])
BARS = 20
BAR = LENGTH / BARS  # about 79 bpm
rng = np.random.default_rng(11)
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
D, BM = [50, 57, 61, 64, 66], [47, 54, 57, 62, 66]
G, A = [43, 50, 54, 59, 62], [45, 52, 57, 59, 64]
EM, FSM = [40, 55, 59, 62, 66], [42, 54, 57, 61, 64]
# hook, inside the glass, the answer, Einstein and home
CHORDS = [D, G, BM] + [BM, G, EM, FSM] + [BM, G, EM, A] + [G, A, D] + [D, BM, G, A] + [D, D]
PLUCKS = [0.45, 0.6, 0.3] + [0.55] * 4 + [0.7] * 4 + [0.6, 0.6, 0.5] + [0.75] * 4 + [0.4, 0.0]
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
music = room(music, 0.32)

# --- effects: spoon on glass, air on the camera moves, a soft bell for the title and Einstein
fx = track()


def clink(at, gain, pan):
    u = np.arange(int(0.9 * SR)) / SR
    base = rng.uniform(2350, 2750)
    s = sum(np.sin(2 * np.pi * base * r * u + rng.uniform(0, 6)) * np.exp(-u * d) * g for r, d, g in [(1, 9, 1), (2.32, 14, 0.5), (3.87, 22, 0.3), (5.6, 34, 0.15)])
    add(fx, at, s * np.clip(u / 0.001, 0, 1), gain, pan)


def air(at, seconds, gain, low, high):
    """Filtered noise that swells and falls with a camera move."""
    m = int(seconds * SR)
    spectrum = np.fft.rfft(rng.standard_normal(m))
    f = np.fft.rfftfreq(m, 1 / SR)
    s = np.fft.irfft(spectrum * np.exp(-((np.log(np.maximum(f, 1) / np.sqrt(low * high)) / np.log(high / low)) ** 2) * 3), m)
    s *= np.sin(np.pi * np.linspace(0, 1, m)) ** 2 / np.abs(s).max()
    add(fx, at, s, gain, -0.15)
    add(fx, at, np.roll(s, 700), gain, 0.15)


for i, at in enumerate([0.12, 0.55, 0.98, 1.44, 1.86, 2.34, 2.78]):
    clink(at, 0.050 * rng.uniform(0.6, 1), (-0.4, 0.4)[i % 2])
clink(3.25, 0.075, 0.5)
CAMERA = [float(x) for x in sys.argv[4].split(",")] if len(sys.argv) > 4 else []
for at in CAMERA:
    air(at, 2.4, 0.10, 220, 1100)
for at, notes in [(float(sys.argv[5]), [74, 78, 81]), (float(sys.argv[6]), [71, 74, 78])] if len(sys.argv) > 6 else []:
    for k, note in enumerate(notes):
        add(fx, at + 0.11 * k, pluck(note + 12, 2.6), 0.05, (-0.3, 0, 0.3)[k])
fx = room(fx, 0.25, 1.6)

for path, mix, peak in [(sys.argv[1], music, 0.7), (sys.argv[2], fx, None)]:
    if peak:
        mix *= peak / np.abs(mix).max()
    w = wave.open(path, "wb")
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((np.clip(mix, -1, 1) * 32767).astype(np.int16).tobytes())
    w.close()
