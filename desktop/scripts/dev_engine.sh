#!/usr/bin/env bash
# Prepares the ENGINE to run in DEV (npm start): builds the standalone engine binary
# and copies it + ffmpeg/ffprobe to desktop/engine/ (this folder is NOT tracked in git).
# Then just run `npm start`. The installer build (build_app.sh) reuses this step.
#
#   cd desktop && npm install && npm run engine && npm start
#
# Prereq: `npm install` already run in desktop/ (gets ffmpeg/ffprobe from node_modules) and
# python3.11 available (the engine's ML stack doesn't always have wheels for newer versions).
# Var: PYTHON (engine interpreter, default python3.11).
set -euo pipefail
cd "$(dirname "$0")/.."   # desktop/

EXE=""
[ "${OS:-}" = "Windows_NT" ] && EXE=".exe"   # git-bash on Windows

# 1. standalone engine (PyInstaller) -> agent/dist/medusacut-engine
( cd ../agent && VENV="${VENV:-.buildvenv}" PYTHON="${PYTHON:-python3.11}" bash scripts/build_engine.sh )

# 2. assemble engine/ = engine + ffmpeg + ffprobe (static, from node_modules)
rm -rf engine && mkdir -p engine
cp -R "../agent/dist/medusacut-engine/." engine/
cp node_modules/@ffmpeg-installer/*/ffmpeg${EXE} "engine/ffmpeg${EXE}"
cp node_modules/@ffprobe-installer/*/ffprobe${EXE} "engine/ffprobe${EXE}"
chmod +x "engine/medusacut-engine${EXE}" "engine/ffmpeg${EXE}" "engine/ffprobe${EXE}" || true

echo "OK -> desktop/engine/ ready. Now run: npm start"
