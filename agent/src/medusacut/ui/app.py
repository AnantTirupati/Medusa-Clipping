"""Medusa Cut LOCAL panel (Streamlit).

Thin wrapper over `pipeline` — NOT a web app: runs only on 127.0.0.1, single user,
synchronous, no API/queue/db/auth/cloud. It is the CLI's "remote control" to paste
a link and tweak parameters. Run with `make ui`.

Reuses cached download + audio analysis (st.session_state), so tweaking parameters
only re-runs fusion + render — without re-downloading the video.
"""

from __future__ import annotations

import json
import os
import time

import streamlit as st

from medusacut import pipeline, preprocess
from medusacut.ingest import youtube
from medusacut.reframe.saliency import FACECAM_RECTS
from medusacut.signals import audio_energy, fusion

st.set_page_config(page_title="Medusa Cut", page_icon="✂️", layout="wide")
st.title("✂️ Medusa Cut — local panel")
st.caption(
    "Personal and local. Paste a link, adjust settings, generate 9:16 TikTok clips. "
    "Runs only on your machine (localhost) — no cloud, no account."
)

ss = st.session_state


def ensure_media(url: str, out_dir: str, report) -> None:
    """Download + analyze once per URL; reuse cache on subsequent runs."""
    if ss.get("media_url") == url and "media" in ss:
        report(0.65, "Using cached download…")
        return
    cache_dir = os.path.join(out_dir, ".cache")
    # download takes 0..0.55 of total progress
    media = youtube.download(
        url, cache_dir, on_progress=lambda f, label: report(0.55 * f, label)
    )
    report(0.58, "Extracting audio…")
    wav = preprocess.extract_audio(media, cache_dir)
    report(0.63, "Measuring energy…")
    track = audio_energy.analyze(wav)
    ss.media = media
    ss.track = track
    ss.wav = wav
    ss.media_url = url


with st.sidebar:
    st.header("Input")
    url = st.text_input("YouTube link", placeholder="https://youtube.com/watch?v=…")
    out_dir = st.text_input("Output folder", value="out")

    st.header("Settings")
    max_clips = st.slider("Max clips", 1, 10, 3)
    st.caption("**Each clip's duration is automatic** — the system decides based on content.")
    score_virality = st.checkbox(
        "Score virality (LLM)", value=True,
        help="Transcribes, generates a hook, 0-100 virality score, and re-ranks clips. Requires API key in .env.",
    )
    captions = st.checkbox(
        "Karaoke captions (burned-in)", value=True,
        help="Word-by-word captions, gamer style (active word in yellow).",
    )
    game_context = st.text_input(
        "Game/channel context (optional)", placeholder="e.g., Valorant, 1v3 clutch",
        help="Helps the LLM calibrate the hook and score.",
    )
    with st.expander("Advanced"):
        min_len = st.slider("Min duration (s)", 30, 150, int(fusion.MIN_LEN), 5)
        max_len = st.slider("Max duration (s)", 60, 180, int(fusion.MAX_LEN), 5)
        st.divider()
        # ONLY 2 real layouts (product decision): facecam in top third, or
        # fullscreen gameplay with blur. Legacy ones (dynamic_gameplay/gameplay_only)
        # were removed from the engine — don't offer them here.
        _LAYOUTS = {
            "Facecam on top + gameplay below": "facecam_top_gameplay_bottom",
            "Fullscreen + blurred background (action focus)": "gameplay_blur",
        }
        layout_label = st.selectbox("Layout", list(_LAYOUTS), index=0)
        layout_value = _LAYOUTS[layout_label]
        _FACECAM = {
            "Auto-detect (face)": "auto",
            "None / varies": None,
            "Top left": "tl",
            "Top right": "tr",
            "Bottom left": "bl",
            "Bottom right": "br",
        }
        facecam_label = st.selectbox(
            "Facecam (streamer webcam)", list(_FACECAM), index=0,
            help="'Auto-detect' finds the face automatically. Corners are for manual adjustment.",
        )
        choice = _FACECAM[facecam_label]
        facecam_auto = choice == "auto"
        facecam_corner = None if facecam_auto else choice
        if layout_value == "facecam_top_gameplay_bottom" and choice is None:
            st.warning("Choose 'Auto-detect' or a corner to use the 'facecam on top' layout.")

        caption_y = st.slider(
            "Caption height (0=top, 1=bottom)", 0.50, 0.92, 0.80, 0.02,
            help="Higher = lower on screen, away from the action.",
        )

        facecam_box = None
        facecam_h = 640
        if layout_value == "facecam_top_gameplay_bottom":
            facecam_h = st.slider("Facecam panel height (px)", 360, 900, 640, 20)
            if facecam_auto:
                st.caption("I'll auto-detect the face (falls back to top-right if not found).")
            elif facecam_corner is not None:
                preset = FACECAM_RECTS.get(facecam_corner, (0.62, 0.0, 1.0, 0.42))
                st.caption("Fine-tune facecam box (screen fraction):")
                fx = st.slider("Facecam X", 0.0, 0.95, float(preset[0]), 0.01)
                fy = st.slider("Facecam Y", 0.0, 0.95, float(preset[1]), 0.01)
                fw = st.slider("Facecam width", 0.05, 1.0, float(preset[2] - preset[0]), 0.01)
                fh = st.slider("Facecam height", 0.05, 1.0, float(preset[3] - preset[1]), 0.01)
                facecam_box = (fx, fy, min(1.0, fx + fw), min(1.0, fy + fh))

    gerar = st.button("Generate clips", type="primary", disabled=not url.strip())

if gerar:
    clean_url = url.strip()
    bar = st.progress(0.0, text="Starting…")
    t0 = time.time()

    def report(frac: float, label: str) -> None:
        frac = min(1.0, max(0.0, frac))
        eta = ""
        elapsed = time.time() - t0
        if 0.03 < frac < 1.0:
            remain = int(elapsed * (1.0 - frac) / frac)
            eta = f" · ~{remain}s remaining"
        bar.progress(frac, text=f"{int(frac * 100)}% — {label}{eta}")

    try:
        ensure_media(clean_url, out_dir, report)
        report(0.66, "Selecting best moments…")
        pool = max_clips * pipeline.OVERSELECT_FACTOR if score_virality else max_clips
        candidates = fusion.select_candidates(
            [ss.track],
            max_clips=pool,
            duration=ss.media.duration,
            min_len=float(min_len),
            max_len=float(max_len),
        )
        clips = pipeline.render_candidates(
            ss.media,
            candidates,
            out_dir=out_dir,
            layout=layout_value,
            url=clean_url,
            facecam_corner=facecam_corner,
            facecam_box=facecam_box,
            facecam_auto=facecam_auto,
            facecam_h=facecam_h,
            caption_y=caption_y,
            audio_path=ss.wav,
            game_context=game_context.strip(),
            score_virality=score_virality,
            captions=captions,
            final_count=max_clips,
            progress=lambda f, label: report(0.66 + 0.34 * f, label),
        )
        report(1.0, "Done")
        ss.clips = clips
        ss.out_dir = out_dir
        try:
            with open(os.path.join(out_dir, "manifest.json"), encoding="utf-8") as fh:
                manifest = json.load(fh)
            ss.cost = manifest.get("cost")
            ss.facecam = manifest.get("facecam")
        except (OSError, ValueError):
            ss.cost = None
            ss.facecam = None
        if not clips:
            st.warning(
                "No moments above average energy. "
                "Try increasing the number of clips or choosing another video."
            )
    except RuntimeError as exc:
        # yt-dlp/ffmpeg error is surfaced as-is (without bypassing blocks).
        st.error(f"Failed: {exc}")

# Loaded video context: where the energy peaks are.
if "track" in ss:
    media = ss.media
    with st.expander("Audio energy (z-score per window)", expanded=False):
        st.line_chart({"energy": ss.track.scores})
        st.caption(
            f"Video: {media.width}×{media.height} · "
            f"{media.duration:.0f}s · {media.fps:.0f} fps"
        )

# Facecam auto-detection result. Manifest records {"auto", "method": "yunet",
# "box": [...]} when found, or {"auto", "method": "none", "fallback": "gameplay_blur"}
# when not found — so we detect by presence of "box".
fc = ss.get("facecam")
if fc and fc.get("auto"):
    if fc.get("box"):
        b = fc["box"]
        st.success(
            f"🎯 Facecam auto-detected: "
            f"x {b[0]:.2f}–{b[2]:.2f} · y {b[1]:.2f}–{b[3]:.2f}"
        )
    else:
        st.info(
            "Facecam not detected (no stable face in upper corners) — "
            "used fullscreen blurred layout (100% action focus)."
        )

# Generation cost (virality LLM).
cost = ss.get("cost")
if cost:
    st.subheader("💸 Generation cost (LLM)")
    c1, c2, c3 = st.columns(3)
    models = " · ".join(
        m for m in (cost.get("triage_model"), cost.get("judge_model")) if m
    ) or cost.get("model") or "—"
    c1.metric("Models (triage · judge)", models)
    c2.metric("Total tokens", f"{cost.get('total_tokens', 0):,}")
    usd = cost.get("cost_usd")
    c3.metric("Cost (USD)", f"${usd:.4f}" if usd is not None else "n/a")
    st.caption(
        f"{cost.get('calls', 0)} call(s) · "
        f"input {cost.get('prompt_tokens', 0):,} + output {cost.get('completion_tokens', 0):,} tokens"
        + ("" if usd is not None else " · cost not returned by API")
    )

# Results.
clips = ss.get("clips")
if clips:
    st.subheader(f"{len(clips)} clip(s) in {ss.out_dir}/ — sorted by virality")
    cols = st.columns(min(3, len(clips)))
    for i, clip in enumerate(clips):
        with cols[i % len(cols)]:
            path = os.path.join(ss.out_dir, clip.file)
            if os.path.exists(path):
                st.video(path)
            if clip.hook:
                st.markdown(f"### {clip.hook}")
            if clip.virality_score is not None:
                st.progress(
                    clip.virality_score / 100.0,
                    text=f"🔥 Virality: {clip.virality_score:.0f}/100",
                )
            if clip.reason:
                st.caption(f"_Why it hooks:_ {clip.reason}")
            st.markdown(
                f"`{clip.file}` · ⏱ {clip.start:.1f}–{clip.end:.1f}s "
                f"({clip.end - clip.start:.0f}s) · energy {clip.score:+.2f}"
            )
    manifest_path = os.path.join(ss.out_dir, "manifest.json")
    if os.path.exists(manifest_path):
        with open(manifest_path, encoding="utf-8") as fh:
            st.download_button(
                "Download manifest.json", fh.read(), file_name="manifest.json"
            )
elif not gerar:
    st.info("Paste a link in the sidebar and click **Generate clips**.")
