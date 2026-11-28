# Target clip style — canonical reference

> This is **the primary template** that the engine must reproduce. Whenever a default,
> layout, or caption style is changed, it must continue to match this
> reference. This is not ML training (the engine is heuristics + prompt-driven LLM) — it is the
> **target visual specification** guiding defaults and prompts.

## Reference

![model 1](assets/target_style_model1.jpg)

`assets/target_style_model1.jpg` (1080×2037, owner's screenshot). Set as the primary
reference on 2026-06-19. Vertical 9:16, tactical FPS gameplay with facecam.

## Target clip anatomy

| Element | In reference (model 1) | Current engine default | Matches? |
|---|---|---|---|
| Canvas | vertical 9:16 | `1080×1920` (`compose.TARGET_W/H`, `karaoke.W/H`) | ✅ |
| Layout | facecam on top, gameplay below | `facecam_top_gameplay_bottom` (Layout A) | ✅ |
| Facecam height | top band ≈ 1/3 of height | `PANEL_H = 640` (top third) | ✅ |
| Facecam | centered face, blurred sides | FIT-centered in panel + side blur | ✅ |
| Gameplay | fills the rest, no bars | `scale=...:increase` + crop (cover) | ✅ |
| Caption position | lower third (~75–80% of height) | `caption_y = 0.80` / `Y_CENTER_FRAC = 0.80` | ✅ |
| Hook (headline) | large title at the start | `build_hook_track`: bold on divider below facecam, first ~5s | ✅ (new) |
| Caption style | sentence-case, white, in solid black box | ALL CAPS, Impact, black outline, active word in yellow (karaoke) | ➖ **intentional divergence** (see below) |

> **Only 2 layouts** (2026-06-21): besides A (above), when there is NO facecam it uses
> Layout B `gameplay_blur` (full-screen gameplay + blurred background). Removed the
> old layouts (scene-aware/dynamic/optical-flow).

## Reference scope: layout, NOT captions

**Decided (2026-06-19):** model 1 is the reference for **layout/framing** —
facecam on top, gameplay below, caption position. The caption **style** itself
does NOT follow model 1.

Model 1's captions are "clean" (sentence-case, white, in a solid black box). The engine
intentionally uses the **gamer karaoke** style the owner requested in another screenshot
(`caption/karaoke.py`): ALL CAPS, heavy Impact font, thick black outline, and the
**active word in yellow** (`COLOR_ACTIVE = (255,209,26)`), word by word. This
is intentional and **stays as-is** — do not treat it as a bug or "fix" it to match
model 1.

## Where this lives in code

- Layout / facecam: `src/medusacut/reframe/compose.py` (`render_facecam_layout`, `PANEL_H`,
  `render_blur_fit`). Render merges captions+hook in the same encode (`_finalize`).
- Layout resolution (only 2): `pipeline._resolve_layout` (A `facecam_top_gameplay_bottom` / B `gameplay_blur`).
- Captions + hook: `src/medusacut/caption/karaoke.py` (font, color, stroke, `Y_CENTER_FRAC`,
  `build_hook_track`/`render_hook_image`).
- Facecam detection (triggers Layout A): `reframe/facecam.py` — YuNet **only in the top
  corners** (`_in_top_corner`). VLM fallback was removed.
