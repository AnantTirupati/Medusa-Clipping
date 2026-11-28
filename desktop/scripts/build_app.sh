#!/usr/bin/env bash
# Build the DESKTOP APP (Medusa Clip). Runs on the target OS: Mac -> .dmg; Windows -> .exe;
# Linux -> .AppImage. NO cross-compile (native PyInstaller/ML + ffmpeg stack).
#
#   cd desktop && bash scripts/build_app.sh
#
# Prereq: npm install (electron + electron-builder + @ffmpeg/@ffprobe-installer).
# Signing disabled (CSC_IDENTITY_AUTO_DISCOVERY=false / mac.identity=null) until
# we have an Apple Developer account; the installer opens with right-click -> Open.
#
# Vars: PYTHON (engine interpreter, default python3.11) · PUBLISH (electron-builder
# --publish: never|always; default never — CI uses always to upload to the Release).
set -euo pipefail
cd "$(dirname "$0")/.."   # desktop/

# 1+2. engine (PyInstaller) + ffmpeg/ffprobe inside desktop/engine/ — same step as
# dev (`npm run engine`), reused here to avoid duplication.
bash scripts/dev_engine.sh

# 3. installer (+ optional publish in CI)
export CSC_IDENTITY_AUTO_DISCOVERY=false
npm run dist -- --publish "${PUBLISH:-never}"
echo "OK -> dist/"
