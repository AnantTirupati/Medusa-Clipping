# Setup Guide — Medusa Clip

Map to get everything up and running. **Local-first, no sign-up** architecture: the desktop app does all
the work on the user's PC and **there is no backend**. The only cloud piece is **Vercel**,
which hosts the static website (landing page + downloads). No Supabase, no login, no VPS,
no worker.

## The pieces (and what each does)

| Piece | Role | Cost |
|---|---|---|
| **Desktop app** (Electron) | downloads/clips/renders video **on the user's PC**; stores config + legal acceptance locally. | free (compute is on the user) |
| **Vercel** | hosts the **static website** (landing page + downloads). Deployed via `git push`. | free |
| **GitHub Releases** | distributes installers + auto-update feeds. | free |

There are no server secrets: the AI key is **encrypted on the user's DEVICE**
(`safeStorage` — Keychain/DPAPI/libsecret), **never** leaves for any server of ours, and goes
straight to the chosen provider.

---

## 1) Website (Next.js @ Vercel)

**Local:** `cd web && npm install && npm run dev` → http://localhost:3000. No
`.env` required (static site, no environment variables).

**Deploy on Vercel:**
1. Connect the repository on vercel.com, **Root Directory = `web/`**.
2. **No Environment Variables** to configure (no login/api/Supabase).
3. Deploy. (Automatic HTTPS and CDN.)
4. **Domain `medusaclip.com`**: Vercel → Settings → Domains → add the domain; Vercel
   provides the DNS records (`A`/`CNAME`) to paste into your registrar's dashboard.

## 2) Desktop App

No sign-up: on first launch, the user goes through onboarding (accepting terms
+ choosing the clips folder) and connects their AI key (OpenRouter/OpenAI/Anthropic) in the
**API Keys** tab. None of this leaves the device.

### Running locally from source (dev)

Runs the app exactly like in production, on your machine (no cloud setup required).

**Prerequisites:**
- **Git**
- **Node.js 18+** (LTS) — includes `npm`
- **Python 3.11** — the clipping engine is Python packaged into a binary; the ML stack
  (faster-whisper/ctranslate2) doesn't always have wheels for newer versions, hence 3.11
- macOS/Windows/Linux: `ffmpeg`/`ffprobe` come via `npm` (no separate install needed)

**Step by step:**
```bash
# 1. clone the code
git clone https://github.com/Edualnog/medusa-clip.git
cd medusa-clip/desktop

# 2. app dependencies (Electron + ffmpeg/ffprobe)
npm install

# 3. build the ENGINE (Python -> binary) inside desktop/engine/
#    takes a few minutes the 1st time (downloads the ML stack and packages with PyInstaller)
npm run engine
#    note: uses python3.11 by default; for another interpreter: PYTHON=python3.12 npm run engine

# 4. launch the app
npm start
```

The app opens on the onboarding screen (no sign-up). Connect your AI key in the
**API Keys** tab, choose a video/link, and generate clips — all locally.

**Development loop (what to rebuild when editing):**
- Edited `desktop/renderer/` or `desktop/main.js` (UI/app) → **close and run `npm start`** again.
- Edited the `agent/` engine (Python) → run **`npm run engine`** again (repackages the binary) and then `npm start`.

> The `desktop/engine/` folder (the binary + ffmpeg) **is not tracked in git** — that's why step 3
> is mandatory on a fresh clone; without it, `npm start` opens the app, but cannot generate clips.

### (Optional) Running only the engine via CLI
```bash
cd agent && make setup && make test
.venv/bin/medusacut "https://youtube.com/watch?v=..." --out out --clips 3
```

---

## Distribution + auto-update (desktop app)

> **Unsigned** builds for now (current decision): install via right-click →
> Open (Mac) / "More info → Run anyway" (Windows). Code signing/notarization
> will be added once there is an Apple Developer account — then Mac auto-update
> works 100%.

### Architecture: single PUBLIC open-source repo (code + releases)
- Source code **and** releases: `Edualnog/medusa-clip` (**public, open source AGPL-3.0**;
  see `LICENSE`).
- All 3 places point here: `desktop/package.json` (`build.publish`),
  `desktop/main.js` (`GITHUB_REPO`), `web/app/page.tsx` (`RELEASE_REPO`).

### 1. No token prerequisite
- Releases are published **in this same repo** via the native `GITHUB_TOKEN` (the `release` job has
  `permissions: contents: write`). **No** PAT or `RELEASES_TOKEN` secret needed.

### 2. Publishing a release
- Bump `desktop/package.json` `version` (e.g., `0.1.8`) — it is the **source of truth** for the updater.
- `git tag v0.1.8 && git push --tags` → the `.github/workflows/release.yml` workflow builds
  **macOS Apple Silicon (arm64)**, **Windows (x64)**, and **Linux (x86_64)** natively and
  publishes the installers + update feeds (`latest*.yml`) to this repo's Release.
  (macOS Intel was discontinued at the owner's request — Apple Silicon only.)

### 3. How users update
- **Windows/Linux**: on launch, the app checks the Release; if a newer version exists, it shows
  "NEW VERSION vX — DOWNLOAD" → downloads → "RESTART TO INSTALL" → restarts updated.
- **macOS (unsigned)**: the app **notifies** the user and directs them to **download from the website** (it doesn't swap
  the binary itself — a macOS limitation for unsigned apps). Becomes an in-app swap once signed.
- The website download buttons point to `releases/latest/download/MedusaClip-<os>-<arch>.<ext>`
  (fixed filenames via `artifactName` in electron-builder) — always the latest version.

### Local build (without CI), on your own OS
```bash
cd desktop && PYTHON=python3.11 bash scripts/build_app.sh   # -> desktop/dist/
```
