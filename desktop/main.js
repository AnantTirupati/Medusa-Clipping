// Electron main process: window, API key, spawns the engine BINARY
// (medusacut-engine), forwards progress (JSON), and serves the local library.

const { app, BrowserWindow, ipcMain, dialog, shell, protocol, net, safeStorage, clipboard } = require("electron");
const path = require("path");
const fs = require("fs");
const { spawn } = require("child_process");
const readline = require("readline");
const crypto = require("crypto");
const { pathToFileURL } = require("url");

// Clips served by ID (zclip://clip/<id>), not by URL path: the "standard"
// scheme lowercases the host and broke absolute paths (e.g. /Users).
// The registry is also an allowlist (only plays what listClips registered).
const clipRegistry = new Map();
function registerClip(absPath) {
  const id = crypto.createHash("sha1").update(absPath).digest("hex").slice(0, 16);
  clipRegistry.set(id, absPath);
  return id;
}

let win = null;
let child = null;

const configPath = () => path.join(app.getPath("userData"), "config.json");
function loadConfig() {
  try {
    return JSON.parse(fs.readFileSync(configPath(), "utf8"));
  } catch {
    return {};
  }
}
function saveConfig(c) {
  fs.writeFileSync(configPath(), JSON.stringify(c));
}

// --- On-disk secret encryption (OpenRouter key, session tokens).
// Uses the OS vault via safeStorage (Keychain on macOS, DPAPI on Windows,
// libsecret on Linux). Where no vault is available (Linux without keyring), falls
// back to tagged plaintext so the app doesn't crash — known limitation.
function secretsEncrypted() {
  try {
    return safeStorage.isEncryptionAvailable();
  } catch {
    return false;
  }
}

// Returns { v: "enc"|"plain", d: <base64|text> } so we know how to decrypt later.
function encryptSecret(plain) {
  if (plain == null) return null;
  if (secretsEncrypted()) {
    return { v: "enc", d: safeStorage.encryptString(String(plain)).toString("base64") };
  }
  return { v: "plain", d: String(plain) };
}

// Supported AI providers (BYO key). Each provider's key is encrypted on disk,
// stored per provider so the user can switch without reconnecting.
const PROVIDERS = ["openrouter", "openai", "anthropic"];
function normProvider(p) {
  return PROVIDERS.includes(p) ? p : "openrouter";
}

// Migrates legacy config (plaintext key/session) to the encrypted format. Idempotent.
function migrateConfig() {
  const c = loadConfig();
  let changed = false;

  if (typeof c.key === "string") {
    if (c.key) c.keyEnc = encryptSecret(c.key);
    delete c.key;
    changed = true;
  }
  // Legacy single key (OpenRouter only) -> per-provider map.
  if (c.keyEnc && !c.keysEnc) {
    c.keysEnc = { openrouter: c.keyEnc };
    delete c.keyEnc;
    changed = true;
  }
  if (!c.provider) {
    c.provider = "openrouter";
    changed = true;
  }
  // Legacy session/account (app used to have login): clean up any leftover config.
  if (c.session || c.sessionEnc) {
    delete c.session;
    delete c.sessionEnc;
    changed = true;
  }

  c.secretsPlaintext = !secretsEncrypted();
  if (changed) saveConfig(c);
}

// Account-free app: no login/account or backend. Legal acceptance is stored locally only
// (config.json in userData); no video/clip/account data is uploaded to the cloud.

function enginePath() {
  if (process.env.ENGINE_BIN) return process.env.ENGINE_BIN;
  // On Windows the PyInstaller binary is medusacut-engine.exe.
  const bin = process.platform === "win32" ? "medusacut-engine.exe" : "medusacut-engine";
  const base = app.isPackaged ? process.resourcesPath : __dirname; // dev: assembled engine/
  return path.join(base, "engine", bin);
}
// ffmpeg/ffprobe live in the same folder as the engine -> added to the subprocess PATH
function engineEnv() {
  const dir = path.dirname(enginePath());
  return { ...process.env, PATH: dir + path.delimiter + (process.env.PATH || "") };
}

function defaultLibraryDir() {
  return path.join(app.getPath("downloads"), "Medusa Clip");
}

// Folder where clips are saved: the one chosen during onboarding, or the default.
function libraryRoot() {
  const dir = loadConfig().libraryDir || defaultLibraryDir();
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function youtubeVideoId(rawUrl) {
  let parsed;
  try {
    parsed = new URL(String(rawUrl || "").trim());
  } catch {
    return null;
  }

  if (!['http:', 'https:'].includes(parsed.protocol)) return null;
  const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
  let videoId = null;

  if (host === "youtu.be") {
    videoId = parsed.pathname.split("/").filter(Boolean)[0];
  } else if (["youtube.com", "m.youtube.com", "music.youtube.com"].includes(host)) {
    if (parsed.pathname === "/watch") videoId = parsed.searchParams.get("v");
    else {
      const parts = parsed.pathname.split("/").filter(Boolean);
      if (["shorts", "live", "embed"].includes(parts[0])) videoId = parts[1];
    }
  }

  return /^[a-zA-Z0-9_-]{11}$/.test(videoId || "") ? videoId : null;
}

function isYoutubeUrl(rawUrl) {
  try {
    const parsed = new URL(String(rawUrl || "").trim());
    const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
    return ["youtu.be", "youtube.com", "m.youtube.com", "music.youtube.com"].includes(host);
  } catch {
    return false;
  }
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function thumbnailDataUrl(rawUrl) {
  if (!rawUrl) return null;
  const parsed = new URL(rawUrl);
  const host = parsed.hostname.toLowerCase();
  if (parsed.protocol !== "https:" || !(host === "ytimg.com" || host.endsWith(".ytimg.com"))) return null;

  const response = await fetchWithTimeout(parsed.toString());
  if (!response.ok) return null;
  const contentType = (response.headers.get("content-type") || "").split(";")[0];
  if (!contentType.startsWith("image/")) return null;
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length > 1_500_000) return null;
  return `data:${contentType};base64,${bytes.toString("base64")}`;
}

// privileged scheme to play local clips in <video> (CSP-safe)
protocol.registerSchemesAsPrivileged([
  { scheme: "zclip", privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } },
]);

// App icon (same as installer). In dev (npm start) Electron would use its
// default icon; here we force Medusa's icon on the window/taskbar (Win/Linux) and dock (Mac).
const APP_ICON = path.join(__dirname, "build", "icon.png");

function createWindow() {
  win = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 960,
    minHeight: 700,
    backgroundColor: "#060608",
    title: "Medusa Clip",
    icon: APP_ICON,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  win.loadFile(path.join(__dirname, "renderer", "index.html"));

  // Hardening: nothing navigates INSIDE the Electron window. External links open in the
  // system browser; window.open/target=_blank are denied.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    return { action: "deny" };
  });
  win.webContents.on("will-navigate", (e, url) => {
    if (url !== win.webContents.getURL()) {
      e.preventDefault();
      if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    }
  });
}

// --- Auto-update (electron-updater). "Notify before downloading" flow:
//   update-available  -> renderer shows "new version vX  [DOWNLOAD]"
//   user accepts      -> update-download -> progress -> update-ready
//   renderer shows "[RESTART TO INSTALL]" -> update-install -> quitAndInstall()
// Unsigned macOS cannot replace its own binary (Squirrel.Mac requires
// signing/notarization): in that case we only check the latest release and send the
// user to download from the website (update-site event). Switch to native flow when signed.
const GITHUB_REPO = "Edualnog/medusa-clip"; // same public repo (open source, AGPL-3.0); releases live here
const DOWNLOAD_PAGE = process.env.MEDUSA_DOWNLOAD_PAGE || "https://medusaclip.com/#download";

function sendToWin(channel, payload) {
  if (win && !win.isDestroyed()) win.webContents.send(channel, payload);
}

// Splits "v1.2.3-rc1+build" into { nums:[1,2,3], pre:"rc1" }. parseInt (not Number)
// tolerates component suffixes; build metadata (+...) is discarded. Invalid/missing
// components become 0 — so a prerelease tag is no longer read as 0.
function parseVersion(v) {
  const s = String(v || "").trim().replace(/^v/i, "").split("+")[0];
  const dash = s.indexOf("-");
  const core = dash === -1 ? s : s.slice(0, dash);
  const pre = dash === -1 ? "" : s.slice(dash + 1);
  const nums = core.split(".").map((x) => {
    const n = parseInt(x, 10);
    return Number.isFinite(n) ? n : 0;
  });
  return { nums, pre };
}

// Compares versions; true if `a` is newer than `b`. Compares core numerically and,
// on the same core, applies semver rules: a stable version is newer than a
// prerelease of the same core (1.2.0 > 1.2.0-rc1); between two prereleases, lexicographical order.
function isNewerVersion(a, b) {
  const va = parseVersion(a);
  const vb = parseVersion(b);
  const len = Math.max(va.nums.length, vb.nums.length);
  for (let i = 0; i < len; i++) {
    const d = (va.nums[i] || 0) - (vb.nums[i] || 0);
    if (d !== 0) return d > 0;
  }
  if (va.pre === vb.pre) return false;
  if (!va.pre) return true; // stable a vs prerelease b -> a is newer
  if (!vb.pre) return false; // prerelease a vs stable b -> a is NOT newer
  return va.pre > vb.pre; // both prerelease: lexicographical heuristic
}

// Mac update (UNSIGNED app): Squirrel.Mac's native swap requires signing,
// so instead of auto-installing we DOWNLOAD the release .dmg and OPEN the installer
// (the user drags it to Applications). We keep the found asset here so the download
// doesn't depend on a URL from the renderer (defense against a compromised renderer).
let pendingMacUpdate = null; // { version, dmgUrl, dmgName }

async function checkMacUpdate() {
  if (GITHUB_REPO.includes("PLACEHOLDER")) return;
  try {
    const r = await fetchWithTimeout(
      `https://api.github.com/repos/${GITHUB_REPO}/releases/latest`,
      { headers: { Accept: "application/vnd.github+json" } }
    );
    if (!r.ok) return;
    const data = await r.json();
    const latest = String(data.tag_name || "").replace(/^v/, "");
    if (!latest || !isNewerVersion(latest, app.getVersion())) return;

    // Find the Mac installer (.dmg) in the release. We only build arm64 (Apple Silicon).
    const asset = (data.assets || []).find(
      (a) => /mac/i.test(a.name || "") && String(a.name).endsWith(".dmg")
    );
    if (asset && asset.browser_download_url) {
      pendingMacUpdate = { version: latest, dmgUrl: asset.browser_download_url, dmgName: asset.name };
    }
    sendToWin("update-site", { version: latest, url: DOWNLOAD_PAGE, canAutoDownload: Boolean(pendingMacUpdate) });
  } catch {
    /* update never crashes the app */
  }
}

// Downloads a file via fetch (follows redirects), reporting progress (%), with backpressure.
async function downloadFile(url, destPath, onProgress) {
  const { Readable, Transform } = require("stream");
  const { pipeline } = require("stream/promises");
  const res = await fetch(url, { redirect: "follow" });
  if (!res.ok || !res.body) throw new Error("download responded " + res.status);
  const total = Number(res.headers.get("content-length") || 0);
  let received = 0;
  const counter = new Transform({
    transform(chunk, _enc, cb) {
      received += chunk.length;
      if (total && onProgress) onProgress(Math.round((received / total) * 100));
      cb(null, chunk);
    },
  });
  await pipeline(Readable.fromWeb(res.body), counter, fs.createWriteStream(destPath));
}

// Mac: downloads the release .dmg to ~/Downloads and opens the installer. Only accepts
// GitHub URLs (info comes from our checkMacUpdate, not from the renderer).
ipcMain.handle("download-mac-update", async () => {
  const info = pendingMacUpdate;
  if (!info || !info.dmgUrl) {
    shell.openExternal(DOWNLOAD_PAGE);
    return { ok: false, error: "No installer available to download." };
  }
  let host = "";
  try {
    host = new URL(info.dmgUrl).hostname.toLowerCase();
  } catch {
    host = "";
  }
  const allowed = host === "github.com" || host.endsWith(".github.com") || host.endsWith(".githubusercontent.com");
  if (!allowed) {
    shell.openExternal(DOWNLOAD_PAGE);
    return { ok: false, error: "Untrusted download source." };
  }
  const dest = path.join(app.getPath("downloads"), info.dmgName || "MedusaClip-mac-arm64.dmg");
  try {
    sendToWin("update-progress", { percent: 0 });
    await downloadFile(info.dmgUrl, dest, (pct) => sendToWin("update-progress", { percent: pct }));
    await shell.openPath(dest); // opens the .dmg (Finder shows drag -> Applications)
    sendToWin("mac-update-opened", { version: info.version, path: dest });
    return { ok: true, path: dest };
  } catch (e) {
    sendToWin("mac-update-error", { message: (e && e.message) || "Download failed." });
    return { ok: false, error: (e && e.message) || "Download failed." };
  }
});

function setupUpdates() {
  if (!app.isPackaged) return; // dev (npm start): don't check for updates
  if (process.platform === "darwin") {
    checkMacUpdate();
    return;
  }
  if (GITHUB_REPO.includes("PLACEHOLDER")) return; // repo not configured yet

  let autoUpdater;
  try {
    ({ autoUpdater } = require("electron-updater"));
  } catch {
    return; // missing dep -> continue without updates
  }
  autoUpdater.autoDownload = false; // "notify before downloading"
  autoUpdater.autoInstallOnAppQuit = true;

  autoUpdater.on("update-available", (info) => sendToWin("update-available", { version: info.version }));
  autoUpdater.on("download-progress", (p) => sendToWin("update-progress", { percent: Math.round(p.percent || 0) }));
  autoUpdater.on("update-downloaded", (info) => sendToWin("update-ready", { version: info.version }));
  autoUpdater.on("error", (err) => console.error("[update]", err && err.message));

  ipcMain.handle("update-download", () =>
    autoUpdater.downloadUpdate().catch((e) => console.error("[update]", e && e.message))
  );
  ipcMain.handle("update-install", () => autoUpdater.quitAndInstall());

  autoUpdater.checkForUpdates().catch((e) => console.error("[update]", e && e.message));
}

app.setName("Medusa Clip"); // without this, menu/dock in dev shows "Electron"

app.whenReady().then(() => {
  migrateConfig(); // safeStorage is only available after ready
  // macOS dock in dev: the bundle icon only exists in the packaged build; here
  // we force Medusa's icon so Electron's doesn't show up when running npm start.
  if (process.platform === "darwin" && app.dock) {
    try {
      app.dock.setIcon(APP_ICON);
    } catch {
      /* missing icon: keep default */
    }
  }
  // zclip://clip/<id> -> serves the corresponding local video (id registered in listClips).
  protocol.handle("zclip", (request) => {
    let id = "";
    try {
      id = new URL(request.url).pathname.replace(/^\/+/, "");
    } catch {
      id = "";
    }
    const p = clipRegistry.get(id);
    // Only serves registered IDs AND inside the clips folder (defense in depth).
    const root = path.normalize(libraryRoot());
    if (!p || (p !== root && !p.startsWith(root + path.sep))) {
      return new Response("forbidden", { status: 403 });
    }
    return net.fetch(pathToFileURL(p).toString());
  });
  createWindow();
  setupUpdates(); // check for updates on open (only in packaged build)
});
app.on("window-all-closed", () => app.quit());
app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});

ipcMain.handle("get-version", () => app.getVersion());
ipcMain.handle("open-download-page", () => shell.openExternal(DOWNLOAD_PAGE));
ipcMain.handle("open-github", () => shell.openExternal(`https://github.com/${GITHUB_REPO}/releases`));
// Opens support/community links in the browser (https) or email client (mailto).
// Restricted to https/mailto to avoid opening arbitrary schemes from the renderer.
ipcMain.handle("open-external", (_e, url) => {
  if (typeof url !== "string") return;
  if (/^https:\/\//i.test(url) || /^mailto:/i.test(url)) shell.openExternal(url);
});
// Copies text to clipboard (used by "invite friends").
ipcMain.handle("copy-text", (_e, text) => {
  if (typeof text === "string") clipboard.writeText(text);
});
ipcMain.handle("pick-file", async () => {
  const r = await dialog.showOpenDialog(win, {
    properties: ["openFile"],
    filters: [{ name: "Video", extensions: ["mp4", "mov", "mkv", "webm"] }],
  });
  return r.canceled ? null : r.filePaths[0];
});
// Erases local data (AI key, provider, acceptance/onboarding, stats) and returns
// the app to first-run state. PRESERVES only the clips folder: files stay on disk AND
// the Library keeps finding them (otherwise the pointer would be lost and old clips
// would "disappear" from the UI, contradicting the "clips are not deleted" notice).
ipcMain.handle("wipe-local-data", () => {
  const c = loadConfig();
  saveConfig(c.libraryDir ? { libraryDir: c.libraryDir } : {});
  return { ok: true };
});

// --- Active AI provider (OpenRouter / OpenAI / Anthropic) ---
ipcMain.handle("get-provider", () => normProvider(loadConfig().provider));

// Which providers already have a saved key (presence only, WITHOUT decrypting — so we
// don't trigger the OS vault/Keychain just to build the selector badges).
ipcMain.handle("get-connected-providers", () => {
  const keys = loadConfig().keysEnc || {};
  return PROVIDERS.filter((p) => {
    const box = keys[p];
    return Boolean(box && box.d);
  });
});
ipcMain.handle("set-provider", (_e, p) => {
  const c = loadConfig();
  c.provider = normProvider(p);
  saveConfig(c);
  return c.provider;
});

// Returns { key, status }: "empty" (none saved), "locked" (key saved but the
// OS vault didn't unlock — e.g. user clicked "Deny" on Keychain) or "ok".
// "locked" lets the UI warn "reconnect your key" instead of returning empty silently.
// Optional `provider`: default = active provider in config.
ipcMain.handle("get-key", (_e, provider) => {
  const c = loadConfig();
  const prov = normProvider(provider || c.provider);
  const box = (c.keysEnc || {})[prov];
  if (!box) return { key: "", status: "empty" };
  if (box.v === "enc") {
    try {
      const key = safeStorage.decryptString(Buffer.from(box.d, "base64"));
      return key ? { key, status: "ok" } : { key: "", status: "locked" };
    } catch {
      return { key: "", status: "locked" };
    }
  }
  return box.d ? { key: box.d, status: "ok" } : { key: "", status: "empty" };
});
ipcMain.handle("set-key", (_e, provider, k) => {
  const c = loadConfig();
  const prov = normProvider(provider || c.provider);
  c.keysEnc = c.keysEnc || {};
  c.keysEnc[prov] = k ? encryptSecret(k) : null;
  saveConfig(c);
  return true;
});

// --- Clips folder (chosen during onboarding) ---
ipcMain.handle("get-library-dir", () => ({
  dir: loadConfig().libraryDir || null,
  defaultDir: defaultLibraryDir(),
}));
ipcMain.handle("pick-library-dir", async () => {
  const c = loadConfig();
  const r = await dialog.showOpenDialog(win, {
    title: "Choose the clips folder",
    defaultPath: c.libraryDir || defaultLibraryDir(),
    properties: ["openDirectory", "createDirectory"],
  });
  return r.canceled ? null : r.filePaths[0];
});
ipcMain.handle("set-library-dir", (_e, dir) => {
  if (!dir || typeof dir !== "string") return { ok: false };
  const c = loadConfig();
  c.libraryDir = dir;
  saveConfig(c);
  try {
    fs.mkdirSync(dir, { recursive: true });
  } catch {
    /* folder may already exist or be created on 1st generation */
  }
  return { ok: true, dir };
});

// --- First-run onboarding (acceptances + folder) ---
const LEGAL_VERSION = "2026-06-21";
ipcMain.handle("get-onboarding", () => {
  const c = loadConfig();
  const ob = c.onboarding;
  const accepted = Boolean(ob && ob.version === LEGAL_VERSION);
  return {
    done: accepted && Boolean(c.libraryDir),
    libraryDir: c.libraryDir || null,
    defaultDir: defaultLibraryDir(),
    legalVersion: LEGAL_VERSION,
  };
});
ipcMain.handle("complete-onboarding", (_e, payload = {}) => {
  const a = payload.accepts || {};
  const allAccepted = ["terms", "privacy", "content", "age"].every((k) => a[k] === true);
  const dir = payload.libraryDir;
  if (!allAccepted) return { ok: false, error: "Accept all items to continue." };
  if (!dir || typeof dir !== "string") return { ok: false, error: "Choose a folder for your clips." };

  const c = loadConfig();
  c.libraryDir = dir;
  // Proof of acceptance stored ONLY locally (no server): version + date + items.
  c.onboarding = {
    version: LEGAL_VERSION,
    acceptedAt: new Date().toISOString(),
    accepts: a,
    appVersion: app.getVersion(),
  };
  saveConfig(c);
  try {
    fs.mkdirSync(dir, { recursive: true });
  } catch {
    /* same */
  }
  return { ok: true };
});

ipcMain.handle("open-folder", (_e, p) => shell.openPath(p || libraryRoot()));

// Fetches only public YouTube metadata to confirm the link in the UI.
ipcMain.handle("get-link-preview", async (_e, rawUrl) => {
  if (!isYoutubeUrl(rawUrl)) {
    return { ok: false, unsupported: true };
  }

  const videoId = youtubeVideoId(rawUrl);
  if (!videoId) {
    return { ok: false, error: "PASTE A VALID YOUTUBE LINK" };
  }

  const canonicalUrl = `https://www.youtube.com/watch?v=${videoId}`;
  const endpoint = `https://www.youtube.com/oembed?url=${encodeURIComponent(canonicalUrl)}&format=json`;

  try {
    const response = await fetchWithTimeout(endpoint, {
      headers: { Accept: "application/json" },
    });
    if (!response.ok) {
      return { ok: false, error: "VIDEO UNAVAILABLE OR PRIVATE" };
    }

    const data = await response.json();
    let thumbnail = null;
    try {
      thumbnail = await thumbnailDataUrl(data.thumbnail_url);
    } catch {
      // Text confirmation remains useful when the thumbnail doesn't respond.
    }

    return {
      ok: true,
      provider: "YOUTUBE",
      title: String(data.title || "YouTube Video"),
      authorName: String(data.author_name || "Channel not provided"),
      canonicalUrl,
      thumbnail,
    };
  } catch {
    return { ok: false, error: "COULD NOT LOAD PREVIEW" };
  }
});

// Validates the key with the chosen provider. Does NOT incur cost (metadata endpoints).
ipcMain.handle("validate-key", async (_e, provider, key) => {
  const prov = normProvider(provider);
  key = (key || "").trim();
  if (key.length < 8) return { valid: false, error: "Paste your key." };
  if (prov === "openrouter") return validateOpenRouter(key);
  if (prov === "openai") return validateOpenAI(key);
  return validateAnthropic(key);
});

async function validateOpenRouter(key) {
  try {
    const r = await fetch("https://openrouter.ai/api/v1/auth/key", {
      headers: { Authorization: "Bearer " + key },
    });
    if (r.status === 200) {
      const d = ((await r.json()) || {}).data || {};
      return {
        valid: true,
        label: d.label || null,
        usage: d.usage ?? null,
        limit: d.limit ?? null,
        limitRemaining: d.limit_remaining ?? null,
        freeTier: d.is_free_tier ?? null,
      };
    }
    if (r.status === 401) return { valid: false, error: "Invalid or expired key." };
    return { valid: false, error: "OpenRouter returned " + r.status + "." };
  } catch {
    return { valid: false, error: "No internet / OpenRouter unreachable." };
  }
}

// Reads code/type from OpenAI JSON error (e.g. "insufficient_quota", "rate_limit_exceeded").
async function openaiErrorCode(r) {
  try {
    const body = await r.json();
    return (body && body.error && (body.error.code || body.error.type)) || "";
  } catch {
    return "";
  }
}

// OpenAI: model list authenticates the key without consuming tokens.
async function validateOpenAI(key) {
  try {
    const r = await fetch("https://api.openai.com/v1/models", {
      headers: { Authorization: "Bearer " + key },
    });
    if (r.status === 200) return { valid: true };
    if (r.status === 401) return { valid: false, error: "Invalid or expired key." };
    if (r.status === 429) {
      // 429 on this metadata endpoint (uses no tokens) is almost always rate limiting,
      // NOT out of credit: the key already authenticated. We only treat it as "no credit"
      // when OpenAI sends insufficient_quota in the body; otherwise the key is OK,
      // just being rate-limited right now — don't block, just warn.
      const code = await openaiErrorCode(r);
      if (code === "insufficient_quota") {
        return { valid: false, error: "OpenAI account out of credit/quota — add balance at platform.openai.com." };
      }
      return {
        valid: true,
        warning: "Key is valid, but OpenAI is currently rate-limiting requests. You can save and try generating in a moment.",
      };
    }
    return { valid: false, error: "OpenAI returned " + r.status + "." };
  } catch {
    return { valid: false, error: "No internet / OpenAI unreachable." };
  }
}

// Anthropic: GET /v1/models authenticates without consuming tokens (x-api-key + version).
async function validateAnthropic(key) {
  try {
    const r = await fetch("https://api.anthropic.com/v1/models", {
      headers: { "x-api-key": key, "anthropic-version": "2023-06-01" },
    });
    if (r.status === 200) return { valid: true };
    if (r.status === 401) return { valid: false, error: "Invalid or expired key." };
    return { valid: false, error: "Anthropic returned " + r.status + "." };
  } catch {
    return { valid: false, error: "No internet / Anthropic unreachable." };
  }
}

ipcMain.handle("get-stats", () => {
  const c = loadConfig();
  return { totalCost: c.totalCost || 0, totalTokens: c.totalTokens || 0 };
});

// Lists already generated clips (scans run subfolders + reads manifests).
ipcMain.handle("list-clips", () => {
  const root = libraryRoot();
  // Rebuilds the allowlist from scratch on each listing: the registry now contains ONLY
  // currently listed clips/thumbnails (no unbounded growth in a long session, and
  // dropping IDs of deleted clips). list-clips is synchronous and re-registers everything
  // before returning, and IDs are deterministic (path sha1) — so modals/previews
  // of clips that still exist keep the SAME ID without breaking.
  clipRegistry.clear();
  const out = [];
  let runs;
  try {
    runs = fs.readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory());
  } catch {
    return [];
  }
  // newest first (subfolder = timestamp)
  runs.sort((a, b) => b.name.localeCompare(a.name));
  for (const r of runs) {
    const dir = path.join(root, r.name);
    let manifest = {};
    try {
      manifest = JSON.parse(fs.readFileSync(path.join(dir, "manifest.json"), "utf8"));
    } catch {
      /* no manifest */
    }
    const byFile = {};
    (manifest.clips || []).forEach((c) => (byFile[c.file] = c));
    let files;
    try {
      files = fs.readdirSync(dir).filter((f) => f.endsWith(".mp4") && !f.endsWith(".cap.mp4"));
    } catch {
      files = [];
    }
    files.sort();
    for (const f of files) {
      const meta = byFile[f] || {};
      const full = path.join(dir, f);
      let mtime = 0;
      try {
        mtime = fs.statSync(full).mtimeMs;
      } catch {
        /* file disappeared between readdir and stat */
      }
      // Clip thumbnail, if generated: served via the same protocol (allowlist).
      let thumbUrl = null;
      let thumbPath = null;
      const thumbName = meta.thumb || `${f.replace(/\.mp4$/, "")}.jpg`;
      if (thumbName) {
        const tp = path.join(dir, thumbName);
        if (fs.existsSync(tp)) {
          thumbPath = tp;
          thumbUrl = "zclip://clip/" + registerClip(tp);
        }
      }
      out.push({
        file: f,
        url: "zclip://clip/" + registerClip(full),
        path: full,
        thumbUrl,
        thumbPath,
        run: r.name,
        mtime,
        hook: meta.hook || "",
        description: meta.description || "",
        virality_score: meta.virality_score ?? null,
        start: meta.start ?? null,
        end: meta.end ?? null,
        duration_s: meta.start != null && meta.end != null ? meta.end - meta.start : null,
      });
    }
  }
  return out;
});

ipcMain.on("generate", (_e, opts) => {
  if (child) return;

  // Validates source BEFORE calling the engine: accepts only an existing local file OR
  // YouTube link. Blocks file://, internal/random URLs, and other schemes that
  // yt-dlp would try to open (prevents SSRF / unexpected path reads).
  const src = String((opts && opts.source) || "").trim();
  let validSource = false;
  try {
    validSource = fs.existsSync(src) || isYoutubeUrl(src);
  } catch {
    validSource = false;
  }
  if (!validSource) {
    win.webContents.send("job-error", {
      message: "Invalid source: choose a local video file or paste a public YouTube link.",
    });
    return;
  }

  const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const out = path.join(libraryRoot(), stamp);
  fs.mkdirSync(out, { recursive: true });

  const args = [
    opts.source,
    "--out", out,
    "--clips", String(opts.clips),
    "--min-len", String(opts.minLen),
    "--max-len", String(opts.maxLen),
    "--layout", opts.layout,
    "--facecam", opts.facecam,
  ];
  if (!opts.captions) args.push("--no-captions");
  if (opts.thumbnails === false) args.push("--no-thumbs");
  if (opts.thumbAi === true) args.push("--thumb-ai");

  // The key is passed via ENVIRONMENT VARIABLE (LLM_API_KEY), never via argv: process
  // arguments are visible to other local processes/users (ps -ef). The engine reads
  // LLM_PROVIDER + LLM_API_KEY from the environment; --key is only for manual binary use.
  const env = engineEnv();
  env.LLM_PROVIDER = normProvider(opts.provider);
  if (opts.key) env.LLM_API_KEY = opts.key;

  try {
    child = spawn(enginePath(), args, { env });
  } catch (e) {
    win.webContents.send("job-error", { message: "Could not start the engine: " + e.message });
    return;
  }

  // Guarantees a SINGLE job-error per run: the engine may emit {type:"error"} and
  // then exit !=0, and spawn can fire 'error' AND 'close' together — without this the
  // renderer would show two error messages for the same failure.
  let reported = false;

  const rl = readline.createInterface({ input: child.stdout });
  rl.on("line", (line) => {
    line = line.trim();
    if (!line) return;
    try {
      const msg = JSON.parse(line);
      if (msg.type === "progress") win.webContents.send("job-progress", msg);
      else if (msg.type === "done") {
        const c = loadConfig();
        const cost = msg.cost || {};
        c.totalCost = (c.totalCost || 0) + (cost.cost_usd || 0);
        c.totalTokens = (c.totalTokens || 0) + (cost.total_tokens || 0);
        saveConfig(c);
        win.webContents.send("job-done", {
          ...msg, out,
          totals: { totalCost: c.totalCost, totalTokens: c.totalTokens },
        });
      } else if (msg.type === "warning") win.webContents.send("job-warning", msg);
      else if (msg.type === "error") {
        reported = true;
        win.webContents.send("job-error", msg);
      }
    } catch {
      /* ffmpeg/whisper log — ignore */
    }
  });

  let err = "";
  child.stderr.on("data", (d) => (err += d.toString()));
  child.on("error", (e2) => {
    child = null;
    if (reported) return;
    reported = true;
    win.webContents.send("job-error", { message: "Could not start the engine: " + e2.message });
  });
  child.on("close", (code) => {
    child = null;
    // Success (0) or error already reported (engine emitted {type:"error"} / 'error' event):
    // nothing to do. Only here for failures that exited !=0 without a clean message.
    if (reported || code === 0) return;
    reported = true;
    win.webContents.send("job-error", {
      message: "The engine exited with an error (code " + code + ").",
      detail: err.slice(-400),
    });
  });
});
