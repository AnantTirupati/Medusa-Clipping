"""DESKTOP APP entry-point (runs locally on the user's PC).

Unlike the personal CLI: accepts a LOCAL file or link, receives the AI provider key
via --key (or env LLM_API_KEY; provider via LLM_PROVIDER), and emits progress as
**line-delimited JSON on stdout** — the shell (Electron/Tauri) just reads it and
updates the progress bar. Final output: {"type":"done",...} or {"type":"error",...}.
"""

from __future__ import annotations

import argparse
import json
import os
import sys


def _emit(obj: dict) -> None:
    sys.stdout.write(json.dumps(obj, ensure_ascii=False) + "\n")
    sys.stdout.flush()


def _read_cost(out_dir: str) -> dict:
    """Read cost (USD/tokens) from the engine manifest to display in the app."""
    try:
        with open(os.path.join(out_dir, "manifest.json"), encoding="utf-8") as fh:
            cost = (json.load(fh) or {}).get("cost") or {}
        return {
            "cost_usd": cost.get("cost_usd") or 0.0,
            "total_tokens": cost.get("total_tokens") or 0,
            "model": cost.get("judge_model") or cost.get("model"),
        }
    except Exception:
        return {"cost_usd": 0.0, "total_tokens": 0}


def run(argv: list[str] | None = None) -> int:
    # Packaged (PyInstaller): prevent child processes (whisper/ctranslate2) from
    # re-executing the whole app with python flags.
    import multiprocessing  # noqa: PLC0415

    multiprocessing.freeze_support()

    p = argparse.ArgumentParser(prog="medusacut-local")
    p.add_argument("source", help="local video file OR link (Drive/YouTube/.mp4)")
    p.add_argument("--out", default="out", help="output directory for clips")
    p.add_argument("--clips", type=int, default=3)
    # Gameplay clips need CONTEXT (setup -> climax -> payoff). The engine is designed
    # for 60-300s; short defaults made clips collapse "without context".
    p.add_argument("--min-len", type=float, default=60.0)
    p.add_argument("--max-len", type=float, default=180.0)
    p.add_argument("--layout", default="facecam_top_gameplay_bottom")
    p.add_argument("--facecam", default="auto", help="auto|tl|tr|bl|br")
    p.add_argument("--no-captions", action="store_true")
    p.add_argument("--no-thumbs", action="store_true", help="skip generating clip thumbnails")
    p.add_argument("--thumb-ai", action="store_true", help="generate cover with AI (gpt-image, OpenAI only; extra cost)")
    p.add_argument("--key", default=None, help="AI provider key (or env LLM_API_KEY); provider via LLM_PROVIDER")
    a = p.parse_args(argv)

    if a.key:
        os.environ["LLM_API_KEY"] = a.key
    # The engine transcribes the ENTIRE VIDEO (so the LLM can propose clips from the script).
    # 'base' is ~3-4x faster than 'small' on CPU and quality is enough (the judge also
    # sees frames). Override via env WHISPER_MODEL.
    os.environ.setdefault("WHISPER_MODEL", "base")

    # AI cover: only OpenAI has the image endpoint. For other providers, warn and
    # fall back to local cover (without breaking generation).
    thumb_ai = a.thumb_ai
    if thumb_ai:
        from medusacut import llm
        if llm.provider() != "openai":
            _emit({
                "type": "warning",
                "message": "AI cover only works with the OpenAI provider — generated a local cover instead (free).",
            })
            thumb_ai = False

    from medusacut.pipeline import generate_clips

    def progress(frac: float, label: str) -> None:
        _emit({"type": "progress", "frac": round(float(frac), 4), "stage": label})

    is_file = os.path.exists(a.source)
    try:
        clips = generate_clips(
            a.source,
            out_dir=a.out,
            max_clips=a.clips,
            min_len=a.min_len,
            max_len=a.max_len,
            layout=a.layout,
            facecam_auto=(a.facecam == "auto"),
            facecam_corner=None if a.facecam == "auto" else a.facecam,
            captions=not a.no_captions,
            thumbnails=not a.no_thumbs,
            thumb_ai=thumb_ai,
            score_virality=True,
            local_source=a.source if is_file else None,
            progress=progress,
        )
    except Exception as exc:  # noqa: BLE001 — report cleanly to app, no traceback
        _emit({"type": "error", "message": str(exc)})
        return 1

    # Warn if AI didn't run (empty hook/score) — likely invalid key / out of credits.
    # Without this, the user wouldn't know why clips came out without titles.
    if clips and all(not (c.hook or "").strip() for c in clips):
        _emit({
            "type": "warning",
            "message": "AI did not generate hooks/scores — check your AI provider key (validity/credits). Clips were saved, but without titles.",
        })

    _emit({
        "type": "done",
        "out": os.path.abspath(a.out),
        "cost": _read_cost(a.out),
        "clips": [
            {
                "file": c.file,
                "thumb": c.thumb,
                "idx": c.index,
                "start": c.start,
                "end": c.end,
                "duration_s": c.end - c.start,
                "hook": c.hook,
                "description": c.description,
                "virality_score": c.virality_score,
            }
            for c in clips
        ],
    })
    return 0


if __name__ == "__main__":
    raise SystemExit(run())
