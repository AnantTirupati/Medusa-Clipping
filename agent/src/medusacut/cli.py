"""CLI for medusacut. `medusacut "<link>" --out out`.

Entry point: `medusacut = medusacut.cli:app` (see pyproject). Uses stdlib argparse —
no CLI framework, kept minimal.
"""

from __future__ import annotations

import argparse
import sys


def app(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        prog="medusacut",
        description="YouTube link -> 9:16 vertical gameplay clips.",
    )
    parser.add_argument("url", help="YouTube video link")
    parser.add_argument("--out", default="out", help="output directory (default: out)")
    parser.add_argument(
        "--clips",
        type=int,
        default=3,
        help="maximum number of clips (default: 3)",
    )
    parser.add_argument(
        "--min-len",
        type=float,
        default=None,
        help="minimum clip duration in s (default: range by moment type)",
    )
    parser.add_argument(
        "--max-len",
        type=float,
        default=None,
        help="maximum clip duration in s (default: range by type, up to ~180)",
    )
    args = parser.parse_args(argv)

    # Defer heavy import: keeps CLI startup fast.
    from medusacut.pipeline import generate_clips

    def progress(frac: float, label: str) -> None:
        end = "\n" if frac >= 1.0 else ""
        print(f"\r{int(frac * 100):3d}% — {label}        ", end=end, file=sys.stderr, flush=True)

    try:
        clips = generate_clips(
            args.url, out_dir=args.out, max_clips=args.clips,
            min_len=args.min_len, max_len=args.max_len, progress=progress
        )
    except RuntimeError as exc:
        print(f"\nerror: {exc}", file=sys.stderr)
        return 1

    if not clips:
        print("no clips generated.", file=sys.stderr)
        return 1

    print(f"{len(clips)} clip(s) in {args.out}/ (see {args.out}/manifest.json):")
    for c in clips:
        vir = f" viral={c.virality_score:.0f}" if c.virality_score is not None else ""
        print(f"  {c.file}  [{c.start:6.1f}-{c.end:6.1f}s]  score={c.score:+.2f}{vir}")

    _print_cost(args.out)
    return 0


def _print_cost(out_dir: str) -> None:
    import json
    import os

    try:
        with open(os.path.join(out_dir, "manifest.json"), encoding="utf-8") as fh:
            cost = json.load(fh).get("cost")
    except (OSError, ValueError):
        cost = None
    if not cost:
        return
    usd = cost.get("cost_usd")
    money = f" · ${usd:.4f} USD" if usd is not None else " · cost n/a"
    print(
        f"LLM: {cost.get('total_tokens', 0)} tokens ({cost.get('model')}){money}",
        file=sys.stderr,
    )


# Legacy alias — original implementation spec referenced cli:main.
main = app


if __name__ == "__main__":
    raise SystemExit(app())
