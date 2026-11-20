"""Map the soundtrack: beat grid -> src/data/beats.json, plus a section/energy report and spectrogram.

Usage: python scripts/map-song.py public/audio/soundtrack.mp3 [out_dir]
Needs librosa (pip install librosa matplotlib).
"""
import json
import sys

import librosa
import librosa.display
import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np

path = sys.argv[1]
out_dir = sys.argv[2] if len(sys.argv) > 2 else "out"
y, sr = librosa.load(path, sr=22050, mono=True)
tempo, frames = librosa.beat.beat_track(y=y, sr=sr, units="frames")
beats = librosa.frames_to_time(frames, sr=sr)
tempo = float(np.atleast_1d(tempo)[0])
# The tracker finds nothing in a drumless intro; extend the grid back to 0:00 at the tempo.
period = 60 / tempo
intro = []
t = beats[0] - period
while t > -period / 2:
    intro.insert(0, max(0.0, t))
    t -= period
grid = intro + list(beats)
json.dump(
    {"tempo": round(tempo, 3), "introBeats": len(intro), "beats": [round(float(b), 3) for b in grid]},
    open("src/data/beats.json", "w"),
)

# Downbeats: of the 4 phases, the one whose beats carry the most low-end onset energy.
onset = librosa.onset.onset_strength(y=y, sr=sr, fmax=300)
strength = onset[np.minimum(frames, len(onset) - 1)]
phase = int(np.argmax([strength[p::4].sum() for p in range(4)]))

# Per-bar loudness and brightness, to find sections.
rms = librosa.feature.rms(y=y)[0]
cent = librosa.feature.spectral_centroid(y=y, sr=sr)[0]
print(f"tempo {tempo:.2f} bpm, {len(beats)} beats, downbeat phase {phase}, first beat {beats[0]:.2f}s")
print("bar  beat  time   rms   bright")
bar_starts = list(range(phase, len(beats) - 4, 4))
for i, b in enumerate(bar_starts):
    a, z = frames[b], frames[b + 4]
    print(f"{i:3d} {b:5d} {beats[b]:6.2f}  {rms[a:z].mean():.3f}  {cent[a:z].mean():6.0f}")

S = librosa.amplitude_to_db(np.abs(librosa.stft(y, n_fft=2048, hop_length=512)), ref=np.max)
fig, ax = plt.subplots(2, 1, figsize=(26, 9), sharex=True)
librosa.display.specshow(S, sr=sr, hop_length=512, x_axis="time", y_axis="log", ax=ax[0])
for b in bar_starts:
    ax[0].axvline(beats[b], color="w", alpha=0.25, lw=0.6)
t = librosa.times_like(rms, sr=sr)
ax[1].plot(t, rms)
ax[1].set_xticks(np.arange(0, t[-1], 5))
ax[1].grid(alpha=0.3)
plt.tight_layout()
plt.savefig(f"{out_dir}/spectrogram.png", dpi=60)
