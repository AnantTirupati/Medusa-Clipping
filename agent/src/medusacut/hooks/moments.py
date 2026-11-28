"""MOMENT TYPE taxonomy -> natural clip duration range.

A clutch/fail is punchy: it doesn't need 1 minute. Meanwhile, RP/story/drama needs
a long ARC. Forcing everything to the same `min_len` (previously 60s) ruined both sides —
a stretched clutch gets boring, a cut story loses its meaning. Here each type has ITS
OWN range; the judge classifies the moment (seeing frames + speech) and picks the duration
within it, and the pipeline clamps the final duration to the type's range.

All pure (no LLM/ffmpeg): directly testable.
"""

from __future__ import annotations

# type -> (min_s, max_s, short description). ORDER = short -> long (goes into prompt).
MOMENTS: dict[str, tuple[float, float, str]] = {
    "clutch": (15.0, 50.0, "decisive play / comeback / quick outplay"),
    "fail": (12.0, 45.0, "mistake / silly death / blunder"),
    "reaction": (12.0, 45.0, "strong reaction / jumpscare / freakout"),
    "funny": (15.0, 60.0, "funny moment / joke"),
    "highlight": (15.0, 60.0, "general play / highlight"),
    "drama": (30.0, 120.0, "drama / argument / controversy"),
    "buildup": (30.0, 150.0, "tension / slow buildup"),
    "story": (40.0, 180.0, "RP / narrative / complete story"),
}

DEFAULT_MOMENT = "highlight"  # fallback type when LLM doesn't classify / sends garbage

# common synonyms (en/pt) the LLM might return -> canonical type.
_ALIASES: dict[str, str] = {
    "play": "clutch", "jogada": "highlight", "virada": "clutch", "ace": "clutch",
    "morte": "fail", "death": "fail", "erro": "fail", "vacilo": "fail",
    "reacao": "reaction", "react": "reaction", "susto": "reaction", "surto": "reaction",
    "engracado": "funny", "comedia": "funny", "comedy": "funny", "piada": "funny",
    "treta": "drama", "discussao": "drama", "polemica": "drama", "beef": "drama",
    "tensao": "buildup", "tension": "buildup", "build-up": "buildup", "buildup ": "buildup",
    "rp": "story", "historia": "story", "narrativa": "story", "story_rp": "story",
    "lore": "story", "destaque": "highlight",
}


def normalize_moment(value: object) -> str:
    """Free-form LLM text -> canonical type (or DEFAULT_MOMENT)."""
    if not isinstance(value, str):
        return DEFAULT_MOMENT
    v = value.strip().lower()
    if v in MOMENTS:
        return v
    return _ALIASES.get(v, DEFAULT_MOMENT)


def moment_bounds(
    moment_type: str, *, floor: float | None = None, ceil: float | None = None
) -> tuple[float, float]:
    """Type (min, max) range, optionally tightened by a global envelope.

    `floor` raises the minimum (e.g., min_len requested on CLI); `ceil` lowers the maximum
    (e.g., max_len/MAX_LEN). Keeps min <= max even with a narrow envelope.
    """
    lo, hi, _ = MOMENTS.get(moment_type, MOMENTS[DEFAULT_MOMENT])
    if floor is not None:
        lo, hi = max(lo, floor), max(hi, floor)
    if ceil is not None:
        hi = min(hi, ceil)
        lo = min(lo, hi)
    return lo, hi


def prompt_lines(ceil: float | None = None) -> str:
    """List 'type: description (min-max s)' to inject into the judge prompt.

    `ceil` (= envelope max_len) lowers the CEILING of each range, keeping the prompt
    consistent with what the pipeline enforces afterward (the envelope only caps the ceiling;
    each clip's floor is per TYPE, not the requested min_len).
    """
    lines = []
    for k, (lo, hi, desc) in MOMENTS.items():
        if ceil is not None:
            hi = min(hi, ceil)
            lo = min(lo, hi)
        lines.append(f"  - {k}: {desc} ({lo:.0f}-{hi:.0f}s)")
    return "\n".join(lines)
