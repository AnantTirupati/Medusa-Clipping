"""Clip proposal from the FULL TRANSCRIPT (the LLM reads the script and picks moments).

Complements ENERGY-based selection: strong moments that aren't LOUD (funny story,
RP plot twist, silent fail, tension buildup) are missed by audio energy — but the LLM
reading the timestamped transcript catches them. Proposed windows enter the pool alongside
energy-based ones, and the multimodal judge (which SEES frames) ranks everything at the end.

`parse_proposals` is pure (testable without an LLM).
"""

from __future__ import annotations

from medusacut.types import Candidate

_SYSTEM = (
    "You are an expert editor for TikTok GAMEPLAY clips (vertical, WITH CONTEXT; "
    "duration varies with the moment type: ~15-45s for a clutch/fail/reaction, up to ~3min for "
    "drama/RP/story). You receive the TIMESTAMPED transcript of an entire stream/gameplay video "
    "and pick the BEST moments to turn into clips. A good clip has a complete ARC (setup -> "
    "tension/buildup -> climax -> payoff/reaction) and makes sense on its own to someone who never saw the stream. "
    "Prioritize: plot twist, clutch, epic fail, drama/argument, funny story, strong reaction, "
    "tense moment. Be selective: few moments are truly great. "
    "NEVER pick an opening intro/bumper, SPONSOR/AD read, app/product/coupon promo, "
    "subscribe/like call-to-action, or recap — start on the REAL content "
    "(action/gameplay/drama). If a great moment happens right after an ad, start AFTER the ad. "
    "Respond with JSON ONLY."
)


def _user(transcript_ts: str, game_context: str, video_dur: float, count: int,
          min_len: float, max_len: float) -> str:
    return (
        f"Game/channel context: {game_context or 'unknown'}\n"
        f"Video duration: {video_dur:.0f}s.\n"
        f'TIMESTAMPED Transcript (absolute seconds):\n"""\n{transcript_ts or "(no speech)"}\n"""\n\n'
        f"Propose up to {count} moments to turn into clips. Duration varies with the moment "
        f"TYPE (short clutch/fail/reaction ~15-50s; drama/RP/story up to ~3min), at "
        f"most {max_len:.0f}s; start at the setup and end at the payoff, and "
        f"timestamps must stay within [0, {video_dur:.0f}]. Do NOT propose weak moments just to "
        f"fill the list. Respond with JSON:\n"
        '  {"clips": [ {"start_s": number, "end_s": number, "reason": "why it hooks (1 sentence)"}, ... ] }'
    )


def propose_candidates(
    transcript_ts: str,
    game_context: str,
    video_dur: float,
    *,
    count: int = 6,
    min_len: float = 60.0,
    max_len: float = 180.0,
    model: str | None = None,
):
    """Ask the LLM (text) for clip windows from the transcript. Returns
    (list[Candidate], Usage). LLM failure -> ([], None) (falls back to energy pool)."""
    import os

    from medusacut.llm import DEFAULT_JUDGE_MODEL, chat_json

    if not (transcript_ts or "").strip():
        return [], None
    model = model or os.environ.get("LLM_MODEL_JUDGE", DEFAULT_JUDGE_MODEL)
    user = _user(transcript_ts, game_context, video_dur, count, min_len, max_len)
    try:
        data, usage = chat_json(_SYSTEM, user, model=model, temperature=0.4)
    except Exception:
        return [], None
    return parse_proposals(data, video_dur, min_len=min_len, max_len=max_len, max_count=count), usage


def parse_proposals(
    data: dict,
    video_dur: float,
    *,
    min_len: float,
    max_len: float,
    max_count: int,
) -> list[Candidate]:
    """Parse LLM response into valid Candidates. Pure.

    - clamps [start, end] to [0, video_dur];
    - forces duration into [min_len, max_len] (grows around center);
    - drops degenerate windows and sorts by start; dedupes near-equals; caps at max_count.
    """
    items = data.get("clips") if isinstance(data, dict) else None
    if not isinstance(items, list):
        return []
    out: list[Candidate] = []
    for it in items:
        if not isinstance(it, dict):
            continue
        try:
            s = float(it.get("start_s"))
            e = float(it.get("end_s"))
        except (TypeError, ValueError):
            continue
        s, e = _fit_window(s, e, video_dur, min_len, max_len)
        if e - s < min(min_len, max_len) - 1.0:
            continue
        out.append(Candidate(start=round(s, 2), end=round(e, 2), score=0.0))
    out.sort(key=lambda c: c.start)
    return _dedupe(out)[:max_count]


def _fit_window(s: float, e: float, dur: float, min_len: float, max_len: float):
    """Clamp to [0, dur] and force duration into [min_len, max_len] growing around center."""
    s = max(0.0, min(s, dur))
    e = max(0.0, min(e, dur))
    if e < s:
        s, e = e, s
    length = e - s
    center = (s + e) / 2.0
    if length < min_len:
        s, e = center - min_len / 2.0, center + min_len / 2.0
    elif length > max_len:
        s, e = center - max_len / 2.0, center + max_len / 2.0
    if s < 0.0:
        s, e = 0.0, min(dur, e - s)
    if e > dur:
        e, s = dur, max(0.0, dur - (e - s))
    return s, e


def _dedupe(cands: list[Candidate], *, iou: float = 0.6) -> list[Candidate]:
    """Remove heavily overlapping proposals (keeps the first by start order)."""
    kept: list[Candidate] = []
    for c in cands:
        if any(_overlap_frac(c, k) >= iou for k in kept):
            continue
        kept.append(c)
    return kept


def _overlap_frac(a: Candidate, b: Candidate) -> float:
    inter = max(0.0, min(a.end, b.end) - max(a.start, b.start))
    union = (a.end - a.start) + (b.end - b.start) - inter
    return inter / union if union > 0 else 0.0
