# Technical Roadmap — Local-first Medusa Clip

> **Free** app (no subscription, no credits), **local-first**, and **BYO key**: the
> user uses their own AI key (**OpenRouter, OpenAI, or Anthropic**) and all
> video processing runs on their machine. Future monetization is still **undefined**
> — there is no billing. **Open-source code (AGPL-3.0)** in a single public repo
> (`Edualnog/medusa-clip`). Blender-style model: free + open + donations (future).

## Target architecture

```text
NEXT.JS SITE (Vercel)  — static
  public 8-bit landing page + app download
  (NO login, NO api, NO backend)
             │
             ▼
ELECTRON APP (User's PC)  — NO SIGN-UP
  opens directly (1st launch → onboarding: acceptance + folder), no login
  legal acceptance saved ONLY locally (config.json: version/date/items)
  AI key protected locally (safeStorage, per provider) → goes straight to provider
  bundled Python engine + FFmpeg/FFprobe (binary)
  100% local processing and library
```

There is no backend: no account, no auth, no Supabase. No user data or gameplay
files leave the device. Installers and the auto-update feed are published
as GitHub Releases **in this same public repo**, with no token in the app.

## Status as of 2026-06-20

### Implemented

- complete Python engine: ingest, audio/motion signals, candidate selection,
  timestamped transcription, multimodal/multi-model analysis via OpenRouter, dynamic
  reframe + layouts + facecam, karaoke captions, H.264/AAC render with FFmpeg;
- engine packaged as a **binary** + bundled FFmpeg/FFprobe (self-contained, no
  system Python required);
- Electron app: 8-bit UI (Home/Library/Keys/Settings), generation, progress,
  local library, accumulated cost;
- **no sign-up**: Supabase login/account **removed** from app and web
  (on 06/21); the app opens directly to onboarding/app;
- first-run onboarding: legal acceptances (Terms/Privacy/content/18+) + clips
  folder selection; proof of acceptance saved **locally only** (`config.json`);
- security: AI key (per provider) **encrypted** on disk via `safeStorage`
  (migrates old plaintext config; Linux fallback without keyring);
- 8-bit landing page in Next.js (static) refocused on the desktop app + download links;
- **single-repo release CI**: GitHub Actions matrix builds macOS arm64 + Windows x64
  + Linux x86_64 natively and publishes the Release to this repo via `GITHUB_TOKEN`;
- auto-update via `electron-updater` reading the public feed (no token in the app);
- engine unit tests passing.

### Partial or pending

- **code signing/notarization**: unsigned builds (mac `identity:null`,
  Windows without cert) → Gatekeeper/SmartScreen warnings; on unsigned macOS,
  auto-update does not swap the binary (only notifies and directs to website download);
- **Supabase decommission: DONE (2026-06-21)** — project deleted (database +
  `legal_acceptances` table + auth), invalidating the anon key + service_role that were in the repo;
- rotation of old cloud secrets (R2) and legal review of legal texts (pending);
- missing end-to-end tests of the packaged app and real rendering.

## Clipping engine — quality & speed (2026-06-20 round)

Focus: make clips "Opus Clip level" and the process faster (LLM where it matters
most, without sacrificing quality). Validated on real footage (GTA RP gameplay).

### Done
- ~~**Scene-aware reframe** (`reframe/composition.py`, `scene_layout.py`)~~ →
  **SUPERSEDED/REMOVED on 06-21**: was slow (per-scene AI call + optical-flow) and
  left black bars. Replaced by the 2 simple layouts (see 06-21 round). The modules
  `composition.py`/`scene_layout.py`/`facecam_vlm.py` were deleted.
- **Multimodal judge fixed** (`pipeline.py`): was called with wrong signature →
  swallowed `TypeError` → the judge (heart of selection) NEVER ran; fell back to cheap
  triage. Restored re-ranking/refining/hook generation with narrative arc.
- **Script-based selection** (`hooks/propose.py`): transcribes the video 1× and the LLM reads the
  entire transcript and PROPOSES windows (narrative arc) that energy signals miss; merges with
  energy windows (`_merge_pool`). `WHISPER_MODEL=base` in `local.py` (transcribing everything
  with `small` would be too slow on a PC).
- **Skip intro/sponsor**: proposer and judge start on real content (not on
  intro/ad/promo).
- **Facecam headroom** (`compose._squarify_cam_box`): box no longer clips chin/top.
- **Performance ~32% (quality-neutral)**: reduced bg gblur, scene-detect with
  downscale+frame_skip, per-scene VLM in parallel, **facecam in 1 ffmpeg pass**.
  Result: 21min video / 3 clips ~19min → ~8.5min. ~94 engine tests.

### Next steps
1. Letterboxed facecam (blurred sidebars) — evaluate filling better or
   adjusting facecam vs gameplay band ratio.
2. Duration by moment type (fast clutch vs long RP) — currently single 60–180s track.
3. Extra speed ONLY if accepting quality trade-off: HW-encode (videotoolbox on Mac) and
   parallel clip rendering; 30fps (~14%, not recommended).
4. `fusion.MAX_LEN 300→180` (CLI only; desktop already passes 180).
5. Validate end-to-end in the Electron app on typical hardware.
6. Tune selection thresholds (`TRIAGE_TEXT_W`/`SIGNAL_W`, proposer count, virality
   calibration) with more videos.

## Engine & app — simplification + performance (2026-06-21 round)

> This round **replaced** much of the reframe work from the 06-20 round (scene-aware/per-scene VLM
> + optical-flow were **removed** — they were slow and complex). Focus: genuinely fast
> + 2 clean layouts. Result: **~25min → ~3-5min** on a 12min video.

### Done
- **Multi-provider AI (BYO key)**: OpenRouter, OpenAI, and Anthropic. Selector in the
  Keys tab; key encrypted per provider; `LLM_PROVIDER`+`LLM_API_KEY` in engine (OpenAI-compat
  vs native Anthropic SDK).
- **h264 ≤1080p download** (`ingest/youtube.py`): YouTube served AV1 1440p, which the
  bundled ffmpeg decodes very slowly — it was the ~25min bottleneck.
- **GPU transcription**: MLX (Apple Silicon Mac, ~3×) / CUDA (Win/Linux NVIDIA when
  libs exist) / faster-whisper CPU — auto + safe fallback. `base`+greedy.
- **Only 2 layouts** (`reframe/compose.py`): A facecam-top-third+blur (model 1) / B
  full-screen gameplay+blur. Facecam detected by YuNet **only in top corners**.
  Removed `scene_layout`/`composition`/`facecam_vlm` (dead code).
- **Captions + hook in a single encode**: alpha track (qtrle) + single overlay, merged into
  render (was 2 encodes). **Hook** (headline) burned into the first ~5s. Fixed the
  bug where captions disappeared on long clips (exceeded ffmpeg input limit).
- **Parallelism**: viral AI (`MEDUSA_LLM_WORKERS`) and clip rendering (`MEDUSA_RENDER_WORKERS`).
- **App**: IN-APP clip player + hover preview (URL by id `zclip://clip/<id>`,
  fixed playback) + library sorting + color-coded score by range + animated
  progress + GitHub icon + "download and install" on Mac (downloads+opens the .dmg).

### Pending
- **Out-of-the-box Windows GPU (NVIDIA)**: code uses CUDA if libs exist, but
  shipping cuDNN without the user installing anything hits NVIDIA licensing + lack of a
  Windows wheel + **needs a Windows+NVIDIA machine to validate** (CI has no GPU).
- Code signing/notarization (unlocks silent Mac auto-update + removes Gatekeeper/SmartScreen).

## Phase A — Stabilize local processing

Goal: make the flow reliable before wide distribution.

- review layout with facecam auto-detection (fall back to `gameplay_blur` when there is no
  face, never an empty band);
- generation cancellation and recovery after failure;
- validate disk space, memory, architecture, and codecs before the job;
- improve error messages and exportable diagnostic logs;
- test MP4, MOV, MKV, and WebM across varied codecs and durations;
- integration tests with small video fixtures.

Criteria: reproducible end-to-end generation with no manually installed dependencies and no
loss of results after restarting the app.

## Phase B — Signed cross-platform builds

Goal: installers without OS security warnings.

### macOS Apple Silicon (`arm64`)
- PyInstaller `arm64` engine, Electron and FFmpeg `arm64`, `.dmg`;
- **code signing + notarization** (Apple Developer, US$99/year) → unlocks native
  auto-update and removes Gatekeeper. (Intel macOS was discontinued — Apple Silicon only.)

### Windows (`x64`)
- PyInstaller `x64` engine (`.exe`), Windows FFmpeg/FFprobe, NSIS installer;
- code signing → removes SmartScreen.

### Linux (`x64`)
- PyInstaller `x64` engine, compatible FFmpeg/FFprobe, `.AppImage` (primary) and optional
  `.deb`; test on clean Ubuntu LTS.

Builds happen **natively** on each OS/architecture — it is not safe to rely on
cross-compilation for the Python/ML stack.

## Phase C — CI, distribution, and updates ✅

Goal: publish releases without a fragile manual process.

- [x] GitHub Actions build matrix (3 native OSes);
- [x] single release per `v*` tag, published in this repo via `GITHUB_TOKEN`
      (no cross-repo PAT, no secret);
- [x] `version` in `desktop/package.json` as the updater's source of truth;
- [x] `latest*.yml` feeds + installers as Release assets;
- [ ] run tests/checks before building installers;
- [ ] SHA-256 checksums and automated release notes;
- [ ] stable and beta channels + version rollback.

## Phase D — Operations and monetization (future, undefined)

The app is **free** and monetization has not been decided yet — do **not** implement
billing/subscriptions. When a model is chosen, it must not introduce cloud video
processing or break local-first privacy.

- strategy: build a large user base first, monetize later;
- **optional** technical telemetry, without video content, with explicit consent;
- consent-based diagnostics support;
- published privacy policy and terms (legal review pending).

## Immediate recommended order

1. Phase A: stabilize the local app (facecam, cancellation, codecs).
2. Phase B: sign/notarize builds once an Apple Developer account is available.
3. Phase C (remaining): CI tests, checksums, beta/rollback channels.
4. Phase D: only when/if the monetization model is defined.
