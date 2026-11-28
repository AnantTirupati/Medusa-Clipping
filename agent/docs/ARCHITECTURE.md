# Medusa Cut — ENGINE Architecture

> Clipping engine (`medusacut`). Runs **100% locally** — packaged as a binary inside
> the **Medusa Clip** desktop app (Electron). No SaaS, no cloud processing.
> Entrypoints: `cli.py` (CLI), `local.py` (called by Electron, JSON progress).

## Principle

The product is the **engine**; effort goes into **quality AND speed**. Local-first:
no video leaves the user's PC (only AI analysis, using their own key). On 2026-06-21
the pipeline was heavily simplified/accelerated (~25min -> ~3-5min on a 12min video).

## Flow

```
local file OR link
  → ingest (yt-dlp: downloads h264 <=1080p — avoids AV1 1440p, slow to decode)
  → preprocess (ffmpeg: audio, fps, dimensions)
  → transcribe (MLX/GPU on Mac · CUDA/GPU on Win · faster-whisper/CPU; base+greedy)
  → signals (audio_energy + motion) → fusion → candidates (+ script/LLM proposals)
  → 2-stage viral analysis IN PARALLEL: cheap triage (text) → strong judge (sees keyframes)
     → HOOK + virality score 0-100                         [defines Opus Clip level]
  → facecam detection (YuNet, top corners only) -> picks 1 of 2 layouts
  → 9:16 render IN PARALLEL + karaoke captions + HOOK (headline ~5s) in the SAME encode
  → <out>/clip_NN.mp4 + <out>/manifest.json
```

## Module responsibilities

| Module | Role |
|---|---|
| `ingest/youtube` | downloads the video (h264 <=1080p format) |
| `transcribe/whisper` | text + word-level timestamps; MLX/CUDA/CPU backend (auto+fallback) |
| `signals` | audio_energy + motion → score tracks over time |
| `signals/fusion` | combines weighted tracks → candidates |
| `hooks` | triage (text) + multimodal judge: hook + score 0-100 (parallel calls) |
| `frames` | extracts keyframes for the judge to SEE the scene |
| `reframe/compose` | **2 layouts**: facecam-top-third+blur · full-screen gameplay+blur |
| `reframe/facecam` | detects facecam (YuNet) only in the top corners |
| `caption/karaoke` | karaoke captions + hook → alpha track, merged into the render encode |
| `render/ffmpeg` | (legacy) dynamic crop plan — not used by the current 2 layouts |
| `pipeline` | orchestrates everything; parallel render; writes out/ + manifest |

## Why it can reach Opus Clip level

Short quality = hook (2s retention) + captions + framing. All three
are a matter of craft (prompt, template, composition), not infra. In personal use
you can use the best LLM without worrying about per-clip cost — a direct advantage on hooks.

## Transcription — backends (`transcribe/whisper.py`)

Auto, with safe fallback (if one fails, falls back to the next without crashing generation):
- **Apple Silicon Mac** → **MLX** (`mlx-whisper`, GPU/Neural Engine, ~3x). Mac-only.
- **Win/Linux** → **faster-whisper**: **NVIDIA/CUDA** GPU if libs exist (cuBLAS/cuDNN),
  otherwise **CPU** (int8).
- Override: `MEDUSA_WHISPER_BACKEND` (mlx|faster|auto), `MEDUSA_WHISPER_DEVICE` (cuda|cpu),
  `WHISPER_MODEL` (default base).

## Performance knobs

- `MEDUSA_LLM_WORKERS` (default 4): parallelism for AI calls (triage+judge).
- `MEDUSA_RENDER_WORKERS`: parallelism for clip rendering.
- Merged layout (captions+hook in the same encode) and h264<=1080p on download are the
  structural gains — see [[../../CLAUDE.md]] "Where quality lives".

## Optional future

- Out-of-the-box Windows GPU (shipping cuDNN) — pending NVIDIA hardware for testing.
- Per-channel style caption presets.
