<div align="center">

<img src="desktop/build/icon.png" alt="Medusa Clip" width="120" />

# Medusa Clip

**Opus Clip-level 9:16 vertical clips, built for gameplay — free, open source, and 100% on your PC.**

[![Release](https://img.shields.io/github/v/release/Edualnog/medusa-clip?label=release&color=ffd11a)](https://github.com/Edualnog/medusa-clip/releases/latest)
[![License: AGPL-3.0](https://img.shields.io/github/license/Edualnog/medusa-clip?color=orange)](LICENSE)
[![Downloads](https://img.shields.io/github/downloads/Edualnog/medusa-clip/total?color=brightgreen)](https://github.com/Edualnog/medusa-clip/releases)
![Platforms](https://img.shields.io/badge/macOS%20%C2%B7%20Windows%20%C2%B7%20Linux-grey)
![No sign-up](https://img.shields.io/badge/no%20sign--up-100%25%20local-success)
[![Discord](https://img.shields.io/badge/Discord-join-5865F2?logo=discord&logoColor=white)](https://discord.gg/jqUDqRt8)

[**🌐 medusaclip.com**](https://medusaclip.com) · [**⬇️ Download**](#download) · [**💬 Discord**](https://discord.gg/jqUDqRt8) · [**💛 Sponsor**](https://github.com/sponsors/Edualnog)

<br />

<img src="web/public/desktop-app-preview.png" alt="Medusa Clip — desktop app" width="880" />

</div>

---

**Medusa Clip** turns long gameplay videos into 9:16 vertical clips ready for
TikTok, Reels, and YouTube Shorts. The engine is **specialized in gameplay**: it combines audio,
motion, and vision to find clutches, fails, climaxes, and reactions — complete with hooks,
karaoke captions, and automatic framing.

Everything runs **on your computer**: your gameplay **never gets uploaded to the cloud**, **there is no sign-up
or login**, and the AI uses **your own API key**. It's **free** and **open source**.

## ✨ Features

- **🎮 Built for gameplay** — doesn't treat it like a generic talking-head video; reads audio, motion, and frames to spot what matters.
- **🔒 No sign-up, 100% local** — no login, email, or password; the video is processed and stays on your PC, with no servers on our end.
- **🆓 Free and open source** — licensed under AGPL-3.0, with no subscription and no paywall.
- **🔑 Bring your own AI key (BYO key)** — OpenRouter, OpenAI, or Anthropic; you pay pennies directly to the provider.
- **✂️ Automatic post-production** — hook (headline), word-by-word karaoke captions, and reframing in 2 layouts (facecam + gameplay, or full-screen focus on the action).
- **🖥️ Self-contained** — macOS, Windows, and Linux; the installer bundles the engine, `ffmpeg`, and `ffprobe`. No Python or dependency setup required.

## ⬇️ Download

Free. The links below always point to the **latest release** — download via the link or paste the command.

**macOS (Apple Silicon / ARM64)** — [download `.dmg`](https://github.com/Edualnog/medusa-clip/releases/latest/download/MedusaClip-mac-arm64.dmg)

```bash
curl -L -o MedusaClip.dmg https://github.com/Edualnog/medusa-clip/releases/latest/download/MedusaClip-mac-arm64.dmg && open MedusaClip.dmg
```

**Windows 10/11 (x64)** — [download `.exe`](https://github.com/Edualnog/medusa-clip/releases/latest/download/MedusaClip-win-x64.exe)

```powershell
iwr https://github.com/Edualnog/medusa-clip/releases/latest/download/MedusaClip-win-x64.exe -OutFile MedusaClip.exe; .\MedusaClip.exe
```

**Linux (x64)** — [download `.AppImage`](https://github.com/Edualnog/medusa-clip/releases/latest/download/MedusaClip-linux-x86_64.AppImage)

```bash
curl -L https://github.com/Edualnog/medusa-clip/releases/latest/download/MedusaClip-linux-x86_64.AppImage -o MedusaClip.AppImage && chmod +x MedusaClip.AppImage && ./MedusaClip.AppImage
```

All versions are available in [Releases](https://github.com/Edualnog/medusa-clip/releases). Builds
are **not yet code-signed** — on first launch, right-click the app → **Open** on macOS;
on Windows, click **More info → Run anyway**.

## ⚙️ How it works

```text
local video or public link
  → ingest (h264 ≤1080p download) and metadata extraction
  → audio extraction
  → timestamped transcription (GPU on Mac/Windows when available; CPU otherwise)
  → energy and motion signals → best-moment candidate selection
  → triage + multimodal judge (OpenRouter / OpenAI / Anthropic), in parallel
  → 2 layouts: facecam on top + blur · or full-screen gameplay + blur
  → karaoke captions + hook (headline), in the same encode (local FFmpeg)
  → local clip library + manifest.json
```

## 🔐 Privacy and costs

- Video is processed and saved **locally** on your computer.
- **No sign-up, no account, no servers on our end** — no gameplay ever has to leave your PC.
- Your AI key is **encrypted on your device** and talks directly to your chosen provider.
- You pay AI usage **directly to the provider** (OpenRouter / OpenAI / Anthropic).

**Real-world cost:** pennies per clip. In a test with default models, a
~10-minute video generated 4 clips for **a few cents total**. The exact amount varies by
provider/model and video length, billed directly by the provider on your key.

## 💛 Support the project

Medusa Clip is free and open source, in the spirit of projects like Blender. If it helps
you, consider supporting it (always optional, never a paywall) via **[GitHub Sponsors](https://github.com/sponsors/Edualnog)**
— monthly or one-time, you choose the amount. Sharing it with fellow gamers and contributing on GitHub also helps a lot.

## 🛠️ Development

### Python Engine (`agent/`)

Requirements: Python 3.11+, FFmpeg, and FFprobe.

```bash
cd agent && make setup && make test
# CLI:
.venv/bin/medusacut "https://youtube.com/watch?v=..." --out out --clips 3
```

### Desktop App (`desktop/`)

Run **from source** on your machine (matching production). Prerequisites: **Node.js 18+**
and **Python 3.11** (the engine is bundled Python; `ffmpeg`/`ffprobe` come from `npm`).

```bash
cd desktop
npm install        # Electron + ffmpeg/ffprobe
npm run engine     # builds the engine (Python -> binary) into desktop/engine/ — only needed the 1st time (takes a few min)
npm start          # launches the app
```

> The `desktop/engine/` directory is not tracked in git, so **`npm run engine` is required on a
> fresh clone** — without it, the app opens but cannot generate clips. Modified the engine (`agent/`)? Run
> `npm run engine` again. Only changed the UI? Just relaunch with `npm start`.

```bash
# installer for your current OS (.dmg/.exe/.AppImage):
bash scripts/build_app.sh
```

Detailed step-by-step guide (prerequisites, dev loop, running the engine standalone): **[docs/SETUP.md](docs/SETUP.md)**.

### Website (`web/`)

```bash
cd web && npm install && npm run dev
```

## 🤝 Contributing

All help is welcome — code, bug reports, ideas, translations, or spreading the word. 💛

- **Where to start:** check the [open issues](https://github.com/Edualnog/medusa-clip/issues), especially those labeled [`good first issue`](https://github.com/Edualnog/medusa-clip/labels/good%20first%20issue).
- **Chat:** join our [**Discord**](https://discord.gg/jqUDqRt8) to talk with the community and ask questions.
- **Bug or idea:** open an [issue](https://github.com/Edualnog/medusa-clip/issues/new/choose) (templates are available). Questions and general discussions go to [Discord](https://discord.gg/jqUDqRt8) or [Discussions](https://github.com/Edualnog/medusa-clip/discussions).
- **Code:** **fork** the repo → create a **branch** → sign off your commits with `git commit -s` (**DCO**, enforced by CI — see [DCO.md](DCO.md)) → open a **Pull Request**.
- **Before opening a PR:** run the engine tests (`cd agent && make test`) and uphold the project principles — **local-first**, **no sign-up**, **BYO key**.

See the full guide in **[CONTRIBUTING.md](CONTRIBUTING.md)**. Contributions are licensed under **AGPL-3.0** (no CLA; we use DCO).

## 📁 Structure

```text
agent/      Python engine — video pipeline and tests (packaged as a binary)
desktop/    Electron app (the product) + cross-platform packaging
web/        static landing page (Next.js) — overview, downloads, and sponsor page
docs/       architecture, setup, and legal texts
```

## 📄 License

Open source under **[GNU AGPL-3.0](LICENSE)**. You may use, study, modify, and
redistribute it — provided that derivative works (including those served over a network) remain open under
the same license. Third-party components in builds (e.g., `ffmpeg`) follow their own
licenses. The "Medusa Clip"/"medusaclip.com" trademarks and logos are not covered by the code license.

<div align="center">
<sub>Built for gameplay creators · no sign-up · on your PC.</sub>
</div>
