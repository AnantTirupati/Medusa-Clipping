"""Hook + virality score per clip.

>>> THIS IS THE PART THAT DEFINES "OPUS CLIP LEVEL" QUALITY. <<<
The hook is the opening text/title and the biggest retention factor in the first 2
seconds. In personal/BYO-key usage, LLM cost is negligible — use a STRONG model.

Input: the candidate's transcribed segment + context (game, what happens).
Output: (hook, reason, virality_score 0..100) — and, in the rich path, tighter
in/out bounds to snap the cut onto the "punchline".
"""
from __future__ import annotations

from dataclasses import dataclass

from medusacut.types import Candidate

_SYSTEM = (
    "You are an expert editor for TikTok GAMEPLAY clips (vertical 9:16). "
    "DURATION varies with the moment TYPE: a clutch/fail/reaction is punchy and short (~15-45s), "
    "while drama/buildup/RP/story needs a longer arc (up to ~3min). Cut WITH CONTEXT, without "
    "stretching a quick play or cutting a story in half. A good clip "
    "has an ARC: setup (the play starting to build), buildup/tension, climax, and payoff/reaction "
    "— it must make sense on its own to someone who has never seen the stream. The start must hook, "
    "but the value is in the COMPLETE MOMENT. Score by real chance of retaining and going viral "
    "(tension, plot twist, clutch, fail, strong reaction). Be honest and calibrated: most moments "
    "do NOT go viral; reserve high scores (>75) for truly strong moments. Respond in "
    "English, with a gamer tone (not corporate). Respond with JSON ONLY."
)

_JUDGE_SYSTEM = (
    _SYSTEM
    + " You ALSO receive a few frames from the segment — use what HAPPENS on screen "
    "(action, danger, reaction, outcome), not just speech, to judge. Gameplay is visual."
)

_TRIAGE_SYSTEM = (
    "You triage gameplay segments for TikTok viral potential, fast and cheaply. "
    "Look at the transcript and estimate the chance of hooking/going viral. Calibrated: few are great. "
    'Respond with JSON ONLY: {"virality_score": integer 0-100}.'
)


@dataclass
class HookResult:
    hook: str
    reason: str
    virality_score: float
    description: str = ""  # ready-to-post TikTok caption with hashtags
    moment_type: str = ""  # moment type (clutch/fail/.../story) -> duration range
    refined_start: float | None = None
    refined_end: float | None = None
    usage: object | None = None  # llm.Usage from the call


def _judge_user(
    transcript_ts: str,
    game_context: str,
    *,
    win_start: float,
    win_end: float,
    anchor_s: float | None = None,
    scene_cuts: list[float] | None = None,
    min_len: float | None = None,
    max_len: float | None = None,
) -> str:
    from medusacut.hooks.moments import prompt_lines

    dur_rule = (
        "Classify the moment TYPE and pick the NATURAL duration for that type — do not "
        "stretch a quick play or cut a story short. Types and ranges (seconds):\n"
        f"{prompt_lines(ceil=max_len)}\n"
        'Return the type in "moment_type" and make best_start_s/best_end_s match the '
        "range of the chosen type (clutch/fail/reaction = punchy and short; drama/buildup/"
        "RP = long arc)."
    )
    # Only the CEILING is enforced externally: the floor comes from TYPE (a clutch can be short).
    # Never force a global minimum — otherwise every clip sticks to min_len and type ranges die.
    if max_len is not None:
        dur_rule += f"\nThe clip must NEVER exceed {max_len:.0f}s (maximum limit)."
    anchor_line = f"Action peak around ~{anchor_s:.1f}s.\n" if anchor_s is not None else ""
    cuts_line = ""
    if scene_cuts:
        shown = ", ".join(f"{c:.1f}" for c in scene_cuts[:30])
        cuts_line = f"Scene cuts (s), good points to start/end: {shown}\n"
    return (
        f"Game/channel context: {game_context or 'unknown'}\n"
        f"Analyzed window: {win_start:.1f}s to {win_end:.1f}s.\n"
        f"{anchor_line}{cuts_line}"
        f'TIMESTAMPED Transcript (absolute seconds):\n"""\n{transcript_ts or "(no speech)"}\n"""\n\n'
        "Pick the COMPLETE MOMENT to turn into a clip: start where the play begins to "
        "build up (setup) and end at the payoff/reaction. Do NOT cut mid-action; align to "
        "a scene cut when it makes sense. Timestamps must stay INSIDE the window.\n"
        "Do NOT start on an intro/bumper, SPONSOR/AD read, app/product/coupon promo, "
        "or subscribe call-to-action — if the window opens with that, move best_start_s AFTER it, "
        "to the start of the real content.\n"
        f"{dur_rule}\n"
        "Respond with a JSON object with keys:\n"
        '  "hook": short, punchy title/hook (max ~60 characters),\n'
        '  "reason": 1-2 sentences explaining WHY it hooks (cite the retention principle),\n'
        '  "virality_score": calibrated integer 0-100,\n'
        '  "description": READY-TO-POST TikTok caption (1-2 catchy sentences '
        "in English + 3-5 relevant gaming hashtags at the end),\n"
        '  "moment_type": one of the types listed above (clutch/fail/reaction/funny/'
        'highlight/drama/buildup/story),\n'
        '  "best_start_s": best start (absolute seconds, inside the window),\n'
        '  "best_end_s": best end (absolute seconds, inside the window).\n'
    )


def _hook_from_data(data: dict, lo: float, hi: float, usage) -> HookResult:
    from medusacut.hooks.moments import normalize_moment

    score = _clamp(_to_float(data.get("virality_score"), 0.0), 0.0, 100.0)
    rs = _refined(data.get("best_start_s"), lo, hi)
    re_ = _refined(data.get("best_end_s"), lo, hi)
    if rs is not None and re_ is not None and re_ - rs < 1.0:
        rs = re_ = None  # ignore degenerate refinement
    return HookResult(
        hook=str(data.get("hook", "")).strip(),
        reason=str(data.get("reason", "")).strip(),
        virality_score=score,
        description=str(data.get("description", "")).strip(),
        moment_type=normalize_moment(data.get("moment_type")),
        refined_start=rs,
        refined_end=re_,
        usage=usage,
    )


def triage_score(candidate: Candidate, transcript_slice: str, game_context: str = ""):
    """Stage 1 (cheap, text-only): quick 0-100 score. Returns (score, Usage)."""
    import os

    from medusacut.llm import DEFAULT_TRIAGE_MODEL, chat_json

    user = (
        f"Context: {game_context or 'unknown'}. "
        f'Segment ({candidate.duration:.0f}s). Transcript:\n"""\n{transcript_slice or "(no speech)"}\n"""'
    )
    model = os.environ.get("LLM_MODEL_TRIAGE", DEFAULT_TRIAGE_MODEL)
    data, usage = chat_json(_TRIAGE_SYSTEM, user, model=model, temperature=0.2)
    return _clamp(_to_float(data.get("virality_score"), 0.0), 0.0, 100.0), usage


def judge_candidate(
    transcript_ts: str,
    frame_paths: list[str],
    game_context: str = "",
    *,
    win_start: float,
    win_end: float,
    anchor_s: float | None = None,
    scene_cuts: list[float] | None = None,
    min_len: float | None = None,
    max_len: float | None = None,
) -> HookResult:
    """Stage 2 (strong, MULTIMODAL): sees frames + TIMESTAMPED transcript of the wide
    window -> hook/score and PICKS the complete moment boundaries inside the window.
    """
    from medusacut.llm import chat_json_multimodal

    user = _judge_user(
        transcript_ts, game_context, win_start=win_start, win_end=win_end,
        anchor_s=anchor_s, scene_cuts=scene_cuts, min_len=min_len, max_len=max_len,
    )
    data, usage = chat_json_multimodal(_JUDGE_SYSTEM, user, frame_paths)
    return _hook_from_data(data, win_start, win_end, usage)


def score_candidate(
    candidate: Candidate,
    transcript_slice: str,
    game_context: str = "",
) -> HookResult:
    """Single-stage path (text-only, no frames) — used as fallback/legacy."""
    from medusacut.llm import chat_json

    user = _judge_user(
        transcript_slice, game_context, win_start=candidate.start, win_end=candidate.end,
    )
    data, usage = chat_json(_SYSTEM, user)
    return _hook_from_data(data, candidate.start, candidate.end, usage)


def generate_hook(
    candidate: Candidate,
    transcript_slice: str,
    game_context: str = "",
) -> tuple[str, str, float]:
    """Legacy interface: (hook, reason, virality_score)."""
    r = score_candidate(candidate, transcript_slice, game_context)
    return r.hook, r.reason, r.virality_score


def _clamp(v: float, lo: float, hi: float) -> float:
    return max(lo, min(hi, v))


def _to_float(value, default: float) -> float:
    try:
        return float(value)
    except (TypeError, ValueError):
        return default


def _refined(value, lo: float, hi: float) -> float | None:
    """Refined timestamp clamped to [lo, hi]; None if not a number."""
    if value is None:
        return None
    try:
        return _clamp(float(value), lo, hi)
    except (TypeError, ValueError):
        return None
