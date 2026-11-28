"""Preprocess: extract audio from video via ffmpeg (mono 16 kHz WAV).

16 kHz mono is enough for the loudness signal and is already the format whisper
expects — we extract it once.
"""

from __future__ import annotations

import os
import subprocess

from medusacut.types import Media


def extract_audio(media: Media, dest_dir: str) -> str:
    """Extract audio from `media` to `dest_dir/audio.wav` and return the path."""
    os.makedirs(dest_dir, exist_ok=True)
    out_path = os.path.join(dest_dir, "audio.wav")
    cmd = [
        "ffmpeg", "-y",
        "-i", media.path,
        "-vn",            # no video
        "-ac", "1",       # mono
        "-ar", "16000",   # 16 kHz
        "-f", "wav",
        out_path,
    ]
    proc = subprocess.run(cmd, capture_output=True, text=True)
    if proc.returncode != 0:
        raise RuntimeError(
            f"ffmpeg failed to extract audio from {media.path!r}:\n{proc.stderr.strip()}"
        )
    return out_path
