# CLAUDE.md — Medusa Clip

Context for Claude Code. Read before coding.

> ⚠️ CURRENT DIRECTION (2026-06-21): **local-first, NO SIGN-UP desktop app** ("Medusa
> Clip", medusaclip.com). Processing runs **on the user's PC** (Electron app with
> bundled engine + ffmpeg) — NOT on a VPS, NOT on a cloud worker. The VPS/worker was
> abandoned. **Login/account removed** (used to be Supabase auth) — the app no longer has
> sign-up or a backend. The Python clipping engine was reused in full, now
> packaged as a binary.

## What it is

**Desktop app for gaming creators**: the user installs Medusa Clip, **opens it (no
sign-up, no login)**, connects their **own** AI key (OpenRouter, OpenAI, or
Anthropic), chooses a local video (or pastes a public link), and gets Opus Clip-level
**9:16 vertical clips** (hooks, karaoke captions, reframing) — all
processed **on their own machine**. **Free** app (no subscription), **no credits** —
AI (LLM) cost is borne by the user via their own key. Strategy: huge user base
first (zero friction, **no sign-up**), **monetize differently in the future** (model
not yet defined). Privacy by default: **gameplay never gets uploaded to the cloud** and
**we have no user accounts**.

## Architecture: Electron app (local), no backend

Video processing (yt-dlp, ffmpeg, whisper, render) is **heavy** and runs **100%
on the user's computer**, inside the Electron app. **We have no server**: no
account, no auth, no Supabase. Everything (config, legal acceptance, clips) lives on the
user's disk.

```
DESKTOP (Electron @ user's PC)
  renderer/  8-bit UI (4 views: Home / Library / API Keys / Settings)
  main.js    spawns the engine (binary)
  engine/    medusacut-engine + ffmpeg + ffprobe (bundled)
  config.json (userData): provider + local AI key (per provider) +
              onboarding (legal acceptance saved ONLY locally: version/date/items)
  ~/Downloads/Medusa Clip/: clip library

WEB (Next.js @ Vercel)
  8-bit landing page + downloads  (that's it — NO login, NO api, NO Supabase)
```

- **Desktop**: does all the heavy lifting; the engine is a **binary** (`medusacut-engine`)
  called by `main.js` via `spawn`, which streams progress as line-delimited JSON.
  `ffmpeg`/`ffprobe` live in `desktop/engine/` and are added to the subprocess PATH —
  self-contained, no system dependencies or Python installation required. **No auth**: on launch, the
  app goes straight to onboarding (1st launch) or the main app.
- **Web (Vercel)**: just the landing page + downloads. No login, no worker, no queue, **no
  `api/*` routes**. 100% static site.
- **Compute cost is on the USER** (their CPU/bandwidth/disk). The owner only pays for the website.

## Non-negotiable rules (security + business model)

- **BYO key**: each user uses their OWN AI key — **OpenRouter**, **OpenAI**, or
  **Anthropic** (chosen in the app). **NEVER** publish the owner's key or run
  AI "on the house". The key is saved **on the user's device** (`config.json`
  in userData, encrypted, one per provider) and goes directly to the provider — never passes through
  any server of ours. In the engine: `LLM_PROVIDER` + `LLM_API_KEY`; OpenRouter/OpenAI via the
  OpenAI SDK (base_url), Anthropic via the native `anthropic` SDK (API != OpenAI).
- **Local-first**: raw video and clips **never** leave the user's PC. No
  uploading gameplay to the cloud.
- **No sign-up**: the app **has no login or account**. Do not reintroduce
  auth/Supabase/backend without an explicit decision. Legal acceptance (Terms, Privacy,
  18+, content responsibility) is stored **locally only** (`config.json`,
  `onboarding`: version/date/items) — no proof of acceptance is uploaded to any server.
- **Free app**: no subscription, no credits. AI cost is on the user (BYO key).
  Future monetization is not yet defined — do not assume or implement billing.
- If a server secret is ever needed again (for billing): **server-only**
  (Vercel env), never `NEXT_PUBLIC`, never in git.

## Where quality lives ("Opus Clip level")

In the engine (`agent/src/medusacut/`). **Priority: fast AND good** — on 2026-06-21 the
pipeline was heavily simplified/accelerated (from ~25min down to ~3-5min on a 12min video).

1. **Transcription** (`transcribe/whisper.py`): default `base` + greedy (`beam_size=1`,
   `condition_on_previous_text=False`). **TWO backends, auto:** **MLX** (GPU/Neural
   Engine on Apple Silicon Mac, ~3x — via `mlx-whisper`) and **faster-whisper** (CPU, or
   **NVIDIA/CUDA GPU** on Win/Linux when libs are present). Safe fallback: if MLX/CUDA
   fails, falls back to CPU without crashing. Override: `MEDUSA_WHISPER_BACKEND`, `MEDUSA_WHISPER_DEVICE`.
2. **Multimodal + multi-model viral analysis** (`hooks/`, `frames.py`, `llm.py`):
   cheap triage (text) -> strong judge that SEES keyframes -> re-rank. AI calls
   run in **parallel** (`MEDUSA_LLM_WORKERS`, default 4).
3. **Karaoke captions + hook** (`caption/karaoke.py`): burned-in, gamer style (local ffmpeg
   without libass/drawtext -> Pillow draws PNGs). Composited as an **alpha track
   (qtrle) + single overlay, MERGED in the same render encode** (1 pass — NOT 2).
   - Captions: word-by-word (karaoke). Hook: headline in the **first ~5s**, on the
     divider below the facecam (`build_hook_track`).
   - The old version passed 1 ffmpeg input per word and **blew up** on long clips
     (clips came out WITHOUT captions) — do not go back to that model.
4. **Reframe/layout** (`reframe/compose.py`): **ONLY 2 LAYOUTS** (product decision;
   no optical-flow, no scene-aware, no VLM — removed for speed/simplicity):
   - **A `facecam_top_gameplay_bottom`**: facecam FIT-centered in the **top third**
     (`PANEL_H`) with blurred sides, gameplay filling the bottom (cover). Same as "model 1".
   - **B `gameplay_blur`**: full-screen gameplay + blurred background (100% focus on the action).
   - **Facecam**: YuNet auto-detection **only in the top corners** (`facecam._in_top_corner`
     — 95% of cases; ignores NPC faces in the middle). Found -> A; not found -> B.
   - Clip rendering in **parallel** (filtergraph has low saturation; `MEDUSA_RENDER_WORKERS`).
5. **Ingest** (`ingest/youtube.py`): downloads **h264 <=1080p** (avoids AV1 1440p, which the
   bundled ffmpeg decodes VERY slowly — that was the ~25min bottleneck).

## Monorepo

```
agent/    # Python: clipping engine (`medusacut`). Packaged as a binary for desktop.
  src/medusacut/  cli.py · pipeline.py · types.py · llm.py · frames.py
                  ingest/ transcribe/ signals/ hooks/ reframe/ caption/ render/ ui/
  tests/  pyproject.toml  Makefile  docs/ARCHITECTURE.md
desktop/  # Electron app (the product). main.js · preload.js · renderer/ (8-bit UI)
          # engine/ (medusacut-engine + ffmpeg + ffprobe bundled) · scripts/build_app.sh
web/      # Next.js (App Router) @ Vercel: 8-bit landing page + downloads (that's it)
docs/     # SETUP.md
```

> **No backend, no Supabase.** The app no longer has accounts/login: removed Supabase
> auth (desktop), the `legal_acceptances` table, the `web/app/api/account/delete` route,
> and `SUPABASE_SERVICE_ROLE_KEY`. **Legal acceptance** is stored **locally only** in
> `config.json` (`onboarding`: version/date/items) — no proof goes to any server.
> Old Supabase project **deleted** (2026-06-21) — this invalidated the anon key +
> service_role that were in the repo. Do not reintroduce auth without an explicit decision.

## Web deploy (Vercel)

- **Monorepo**: on Vercel, **Root Directory = `web`** (Next.js is not at the repo root).
- **No env vars**: the web app is 100% static (landing page + downloads), no login, no
  `api/*` routes, no Supabase. Nothing to add in Environment Variables.
- **No middleware** and **no dynamic routes**: do not reintroduce Supabase auth/SSR.
- Vercel auto-deploy requires the **commit author's email** to exist on the
  GitHub account (`git config user.email`). Wrong email -> deploy rejected.

## Conventions

**Engine (Python)**: Python 3.11+, type hints, `from __future__ import annotations`.
Heavy deps (yt_dlp, faster_whisper, cv2, openai, anthropic, mlx_whisper, PIL)
imported INSIDE functions. `mlx-whisper` is a **Mac arm64-only** dep (marker in
pyproject); `build_engine.sh` only bundles MLX if present and EXCLUDES `torch` (mlx declares
it but doesn't use it at runtime — otherwise +688MB). Test per new capability in `agent/tests/`.

**Desktop (Electron)**: `main.js` (nodejs, main process) talks to the engine via
`spawn` + JSON; `renderer/` is vanilla UI (HTML/CSS/JS, no framework). Strict CSP;
**bundled** pixel fonts (`renderer/fonts/`, no Google Fonts) to work offline.
Built via `electron-builder` (`scripts/build_app.sh`): `.dmg` (mac, unsigned
for now), `.exe`/nsis (win).

**Web (Next.js)**: TypeScript, App Router. **8-bit gamer** style: pixel font
(Press Start 2P / VT323), black background, pixelated borders. Black/warm-white/yellow
palette. **Static site** (landing page + downloads only): no `app/api/*` routes, no auth,
no Supabase.

**General**: `out/`, `dist/`, `.env`, `.env*.local`, videos, and `node_modules` NEVER in git.
The owner connects the accounts (Vercel); Claude writes the code and **guides the owner step by
step** through deployment (see `docs/SETUP.md`).

**License**: **open source under AGPL-3.0** (decided 2026-06-21, Blender-style model:
free + open + future donations). Used to be source-available "all rights reserved" — changed.
`LICENSE` = verbatim AGPL-3.0 text. Communicating "open source" on the
landing page/docs is now accurate. "Medusa Clip" trademarks/logos are NOT covered by the code license.

## Status / roadmap

- [x] Complete clipping engine (multimodal viral analysis, captions, reframe, cost).
- [x] Engine packaged as a binary + ffmpeg/ffprobe bundled in the app.
- [x] Electron desktop app: 8-bit UI (Home / Library / API Keys / Settings),
      YouTube link preview, progress, local library.
- [x] `.dmg` installer build (electron-builder, unsigned).
- [x] 8-bit landing page refocused on the desktop app ("coming soon" downloads per platform).
- [x] **No sign-up:** Supabase login/account removed from app and web
      (was `authGate` + `auth-*` in `main.js`/`preload.js`, `/login` and
      `/redefinir-senha` pages, `api/account/delete` route, `service_role`). App opens straight
      to onboarding/app; web became a static site.
- [x] First-run onboarding: legal acceptances (Terms, Privacy, content
      responsibility, 18+) + clips folder selection. Acceptance stored **locally only** in
      `config.json` (`onboarding`). Legal texts in `desktop/renderer/legal.js`
      (mirrored in `docs/legal/`). `LEGAL_VERSION` in `main.js`.
- [x] Multi-provider AI (BYO key): OpenRouter, OpenAI, and Anthropic. Provider selector
      in the API Keys tab; key saved per provider; per-provider validation (free);
      engine (`llm.py`) dispatches by `LLM_PROVIDER` (OpenAI-compat vs native Anthropic SDK).
- [x] **Performance (v0.1.15-0.1.17, ~25min -> ~3-5min on a 12min video):** download
      h264 <=1080p (kills AV1 1440p); MLX (Mac GPU, ~3x) / CUDA (Win GPU) /
      CPU fallback transcription; captions merged into render (1 encode); viral AI and render in PARALLEL.
- [x] **Layout v0.1.14: 2 models** (facecam top third + blur / full-screen action
      focus); facecam only in top corners; removed scene-aware/VLM/optical-flow.
- [x] **Burned-in hook** on the clip (headline, first ~5s) + **color-coded virality score
      by range** on the card (v0.1.19).
- [x] App: **in-app clip player** (modal) + hover preview (URL by id,
      `zclip://clip/<id>`) + library sorting + animated progress + GitHub icon +
      "download and install" on Mac (downloads+opens the .dmg).
- [x] Security: AI key (per provider) and session tokens **encrypted** on disk via
      `safeStorage` (migrates old plaintext config). Plaintext fallback on
      Linux without keyring (`secretsPlaintext` flag).
- [x] **Supabase decommission (2026-06-21)**: project **deleted** (database +
      `legal_acceptances` table + auth), invalidating the anon key + service_role that were
      hardcoded in the repo. App no longer uses anything from Supabase.
- [ ] **Pending security**: code signing/notarization (mac `identity:null`,
      win unsigned -> Gatekeeper/SmartScreen warnings); secure auto-update;
      legal review of legal texts; rotation of old cloud secrets (R2).
- [ ] Release signed installers per platform (mac/win/linux — Linux AppImage
      target already configured in electron-builder).
- [ ] **Out-of-the-box Windows GPU (NVIDIA):** code already uses CUDA if the libs
      (cuBLAS/cuDNN) exist, but to work without the user installing anything we need to
      ship cuDNN — no clean Windows wheel + NVIDIA license + **needs a
      Windows+NVIDIA machine to validate** (CI has no GPU). Pending test hardware.
- [ ] Future monetization (model TBD) — there is **NO** subscription/billing; free app.
- [ ] Full deployment (Vercel + build distribution) and onboarding.

## Commands

```bash
cd agent && make setup && make test           # clipping engine
cd desktop && npm install && npm start         # Electron app (dev)
cd desktop && npm run dist                      # build installer (electron-builder)
cd web && npm install && npm run dev            # landing page -> http://localhost:3000
```
