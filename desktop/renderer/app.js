// Desktop app UI. All native integration goes through the secure preload bridge.
const $ = (id) => document.getElementById(id);

const VIEW_META = {
  inicio: { title: "HOME", code: "01" },
  biblioteca: { title: "LIBRARY", code: "02" },
  apis: { title: "API KEYS", code: "03" },
  conta: { title: "SETTINGS", code: "04" },
};

const LAYOUT_LABELS = {
  facecam_top_gameplay_bottom: "FACECAM + GAMEPLAY",
  gameplay_blur: "ACTION FOCUS",
};

const DURATION_LABELS = {
  "60,180": "BY TYPE · UP TO 3MIN",
  "120,300": "LONG · UP TO 5MIN",
  "30,90": "SHORT · UP TO 90S",
};

let mode = "file";
let filePath = null;
let isProcessing = false;
let lastWarning = "";
let libraryClips = [];
let linkPreviewData = null;
let linkPreviewTimer = null;
let linkPreviewRequest = 0;

function setView(view) {
  document.querySelectorAll(".nav").forEach((button) => {
    button.classList.toggle("active", button.dataset.view === view);
  });
  Object.keys(VIEW_META).forEach((id) => {
    $("view-" + id).classList.toggle("hidden", id !== view);
  });

  $("topSectionTitle").textContent = VIEW_META[view].title;
  $("topSectionCode").textContent = VIEW_META[view].code;

  if (view === "biblioteca") loadLibrary();
  if (view === "conta") loadLibraryPath();
  if (view === "apis") {
    loadStats();
    refreshProviderBadges();
    if ($("key").value.trim()) checkKey();
  }
}

document.querySelectorAll(".nav").forEach((button) => {
  button.addEventListener("click", () => setView(button.dataset.view));
});

function setMode(nextMode) {
  mode = nextMode;
  document.querySelectorAll(".tab").forEach((tab) => {
    const active = tab.dataset.mode === mode;
    tab.classList.toggle("active", active);
    tab.setAttribute("aria-selected", String(active));
  });
  $("srcFile").classList.toggle("hidden", mode !== "file");
  $("srcLinkGroup").classList.toggle("hidden", mode !== "link");
  updateSummary();
}

document.querySelectorAll(".tab").forEach((tab) => {
  tab.addEventListener("click", () => setMode(tab.dataset.mode));
});

$("srcFile").addEventListener("click", async () => {
  const path = await window.api.pickFile();
  if (!path) return;
  filePath = path;
  $("fileName").textContent = path.split(/[\\/]/).pop();
  $("fileName").classList.remove("placeholder");
  updateSummary();
});

$("linkInput").addEventListener("input", queueLinkPreview);
$("layout").addEventListener("change", updateSummary);
$("dur").addEventListener("change", updateSummary);
$("captions").addEventListener("change", updateSummary);
$("thumbnails").addEventListener("change", updateSummary);
$("thumbAi").addEventListener("change", updateSummary);
$("clips").addEventListener("input", updateSummary);

$("pasteLink").addEventListener("click", async () => {
  try {
    const clipboardText = await navigator.clipboard.readText();
    if (clipboardText.trim()) {
      $("linkInput").value = clipboardText.trim();
      $("linkInput").dispatchEvent(new Event("input", { bubbles: true }));
    }
  } catch {
    $("linkInput").focus();
  }
});

function validPublicUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function isYoutubeUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
    return ["youtu.be", "youtube.com", "m.youtube.com", "music.youtube.com"].includes(host);
  } catch {
    return false;
  }
}

function resetLinkPreview() {
  linkPreviewData = null;
  $("linkPreview").className = "link-preview hidden";
  $("linkPreviewImage").removeAttribute("src");
  $("linkPreviewImage").alt = "";
  $("linkPreviewTitle").textContent = "";
  $("linkPreviewAuthor").textContent = "";
  $("linkPreviewUrl").textContent = "";
}

function showLinkPreviewState(state, data = {}) {
  const preview = $("linkPreview");
  preview.className = `link-preview ${state}`.trim();

  if (state === "loading") {
    $("linkPreviewStatus").textContent = "YOUTUBE · ANALYZING LINK";
    $("linkPreviewTitle").textContent = "Fetching video info…";
    $("linkPreviewAuthor").textContent = "";
    $("linkPreviewUrl").textContent = "";
    return;
  }

  if (state === "error") {
    $("linkPreviewStatus").textContent = "PREVIEW UNAVAILABLE";
    $("linkPreviewTitle").textContent = data.error || "Could not identify this video.";
    $("linkPreviewAuthor").textContent = "Check the link and try again.";
    $("linkPreviewUrl").textContent = "";
    return;
  }

  const hasThumbnail = Boolean(data.thumbnail);
  preview.classList.toggle("no-image", !hasThumbnail);
  $("linkPreviewStatus").textContent = `${data.provider || "YOUTUBE"} · VIDEO FOUND`;
  $("linkPreviewTitle").textContent = data.title;
  $("linkPreviewAuthor").textContent = data.authorName;
  $("linkPreviewUrl").textContent = data.canonicalUrl;
  if (hasThumbnail) {
    $("linkPreviewImage").src = data.thumbnail;
    $("linkPreviewImage").alt = `Thumbnail for video ${data.title}`;
  }
}

function queueLinkPreview() {
  const rawUrl = $("linkInput").value.trim();
  clearTimeout(linkPreviewTimer);
  linkPreviewRequest += 1;
  resetLinkPreview();
  updateSummary();

  if (!rawUrl) return;
  if (!validPublicUrl(rawUrl)) {
    showLinkPreviewState("error", { error: "PASTE A FULL LINK STARTING WITH HTTPS://" });
    return;
  }
  if (!isYoutubeUrl(rawUrl)) return;

  const requestId = linkPreviewRequest;
  showLinkPreviewState("loading");
  linkPreviewTimer = setTimeout(async () => {
    let result;
    try {
      result = await window.api.getLinkPreview(rawUrl);
    } catch {
      result = { ok: false, error: "COULD NOT LOAD PREVIEW" };
    }
    if (requestId !== linkPreviewRequest || $("linkInput").value.trim() !== rawUrl) return;

    if (result.unsupported) {
      resetLinkPreview();
      updateSummary();
      return;
    }

    if (!result.ok) {
      showLinkPreviewState("error", result);
      updateSummary();
      return;
    }

    linkPreviewData = { ...result, sourceUrl: rawUrl };
    showLinkPreviewState("ready", result);
    updateSummary();
  }, 450);
}

function sourceReady() {
  if (mode === "file") return Boolean(filePath);
  const sourceUrl = $("linkInput").value.trim();
  if (!validPublicUrl(sourceUrl)) return false;
  if (!isYoutubeUrl(sourceUrl)) return true;
  return linkPreviewData?.sourceUrl === sourceUrl;
}

function updateSummary() {
  const clips = Number($("clips").value);
  const selectedLayout = $("layout").value;

  $("clipsN").textContent = `${clips} ${clips === 1 ? "CLIP" : "CLIPS"}`;
  $("summarySource").textContent = sourceReady()
    ? (mode === "file"
      ? $("fileName").textContent
      : (linkPreviewData?.sourceUrl === $("linkInput").value.trim() ? "YOUTUBE · CONFIRMED" : "PUBLIC LINK"))
    : "NOT SELECTED";
  $("summaryLayout").textContent = LAYOUT_LABELS[selectedLayout] || "CUSTOM";
  $("summaryDuration").textContent = DURATION_LABELS[$("dur").value] || "CUSTOM";
  $("summaryClips").textContent = `${clips} ${clips === 1 ? "CLIP" : "CLIPS"}`;
  $("summaryCaptions").textContent = $("captions").checked ? "ENABLED" : "DISABLED";
  // Cover: the "with AI" option only makes sense if thumbnail generation is enabled.
  const thumbsOn = $("thumbnails").checked;
  $("thumbAi").disabled = !thumbsOn;
  $("thumbAiField").classList.toggle("disabled", !thumbsOn);
  const thumbAiOn = thumbsOn && $("thumbAi").checked;
  $("summaryThumbs").textContent = !thumbsOn
    ? "DISABLED"
    : (thumbAiOn ? "AI (EXTRA COST)" : "LOCAL · FREE");
  $("gen").disabled = !sourceReady() || isProcessing;
}

// Metadata for each AI provider: friendly name, key placeholder, and base selector
// option label (the ✓ "connected" badge is added dynamically).
const PROVIDER_META = {
  openrouter: { label: "OpenRouter", placeholder: "sk-or-v1-...", option: "OPENROUTER · MULTI-MODEL" },
  openai: { label: "OpenAI", placeholder: "sk-...", option: "OPENAI · GPT" },
  anthropic: { label: "Anthropic", placeholder: "sk-ant-...", option: "ANTHROPIC · CLAUDE" },
};
let currentProvider = "openrouter";

function providerLabel() {
  return (PROVIDER_META[currentProvider] || PROVIDER_META.openrouter).label;
}

// Marks in the selector which providers already have a saved key (✓ CONNECTED).
async function refreshProviderBadges() {
  let connected = [];
  try {
    connected = (await window.api.getConnectedProviders()) || [];
  } catch {
    connected = [];
  }
  for (const opt of $("provider").options) {
    const base = (PROVIDER_META[opt.value] || {}).option || opt.value.toUpperCase();
    opt.textContent = connected.includes(opt.value) ? `✓ ${base} · CONNECTED` : base;
  }
}

// Loads the active provider's saved key into the input + updates text/placeholder.
async function loadKeyForProvider() {
  const meta = PROVIDER_META[currentProvider] || PROVIDER_META.openrouter;
  $("key").placeholder = meta.placeholder;
  setKeyStatus("NO KEY VERIFIED");
  const res = (await window.api.getKey(currentProvider)) || {};
  if (res.status === "ok" && res.key) {
    $("key").value = res.key;
    $("keyHelper").textContent = `${meta.label} key saved on this computer.`;
    $("keyHelper").classList.add("ready");
  } else if (res.status === "locked") {
    // A key is saved, but the OS vault (Keychain) didn't unlock — likely "Deny".
    $("key").value = "";
    $("keyHelper").textContent =
      "Could not open the system vault (Keychain). Reconnect your key.";
    $("keyHelper").classList.remove("ready");
    setKeyStatus(`RECONNECT YOUR ${meta.label.toUpperCase()} KEY`, "invalid");
  } else {
    $("key").value = "";
    $("keyHelper").textContent = "Connect your AI key in the API Keys tab.";
    $("keyHelper").classList.remove("ready");
  }
}

window.api.getProvider().then((p) => {
  currentProvider = p || "openrouter";
  $("provider").value = currentProvider;
  loadKeyForProvider();
  refreshProviderBadges();
});

$("provider").addEventListener("change", async () => {
  currentProvider = $("provider").value;
  await window.api.setProvider(currentProvider);
  await loadKeyForProvider();
});

$("toggleKey").addEventListener("click", () => {
  const showing = $("key").type === "text";
  $("key").type = showing ? "password" : "text";
  $("toggleKey").textContent = showing ? "SHOW" : "HIDE";
});

function setKeyStatus(text, state = "") {
  $("keyStatus").textContent = text;
  $("keyStatus").className = `key-status${state ? " " + state : ""}`;
}

async function checkKey() {
  const key = $("key").value.trim();
  if (!key) {
    setKeyStatus("PASTE YOUR KEY TO CONTINUE", "invalid");
    return false;
  }

  setKeyStatus(`VERIFYING WITH ${providerLabel().toUpperCase()}…`, "loading");
  const result = await window.api.validateKey(currentProvider, key);
  if (!result.valid) {
    setKeyStatus(result.error || "INVALID KEY", "invalid");
    return false;
  }

  // Credit info only exists on OpenRouter; OpenAI/Anthropic only confirm validity.
  let extra = "";
  if (result.limitRemaining != null) extra = ` · REMAINING $${Number(result.limitRemaining).toFixed(2)}`;
  else if (result.usage != null) extra = ` · USED $${Number(result.usage).toFixed(4)}`;
  setKeyStatus(`VALID KEY${result.freeTier ? " · FREE TIER" : ""}${extra}`, "valid");
  // Non-blocking warning (e.g. transient OpenAI rate limit): the key is valid.
  $("keyHelper").textContent = result.warning || `${providerLabel()} key verified and ready.`;
  $("keyHelper").classList.add("ready");
  return true;
}

$("saveKey").addEventListener("click", async () => {
  const key = $("key").value.trim();
  $("saveKey").disabled = true;
  $("saveKey").textContent = "VERIFYING…";
  const valid = await checkKey();
  if (valid) {
    await window.api.setKey(currentProvider, key);
    refreshProviderBadges();
  }
  $("saveKey").disabled = false;
  $("saveKey").textContent = "SAVE AND VERIFY";
});

async function loadStats() {
  const stats = await window.api.getStats();
  $("costTotal").textContent = "$" + Number(stats.totalCost || 0).toFixed(4);
  $("costTokens").textContent = Number(stats.totalTokens || 0).toLocaleString("en-US");
}

$("gen").addEventListener("click", async () => {
  const key = $("key").value.trim();
  if (!key) {
    setView("apis");
    setKeyStatus("CONNECT YOUR KEY BEFORE GENERATING", "invalid");
    $("key").focus();
    return;
  }

  const [minLen, maxLen] = $("dur").value.split(",").map(Number);
  const source = mode === "file" ? filePath : $("linkInput").value.trim();
  await window.api.setKey(currentProvider, key);
  startUI();
  window.api.generate({
    source,
    provider: currentProvider,
    key,
    clips: Number($("clips").value),
    minLen,
    maxLen,
    layout: $("layout").value,
    facecam: "auto", // always auto: detection in top corners (no manual choice)
    captions: $("captions").checked,
    thumbnails: $("thumbnails").checked,
    thumbAi: $("thumbnails").checked && $("thumbAi").checked,
  });
});

function startUI() {
  lastWarning = "";
  isProcessing = true;
  $("appStatus").textContent = "PROCESSING";
  $("prog").classList.add("show", "processing");
  $("prog").classList.remove("error");
  $("pstate").textContent = "PROCESSING";
  $("result").replaceChildren();
  setProg(2, "Starting local engine…");
  updateSummary();
}

function finishProcessing(status = "READY") {
  isProcessing = false;
  $("prog").classList.remove("processing"); // stop "loading" animation
  $("appStatus").textContent = status;
  updateSummary();
}

function setProg(percent, stage) {
  $("pfill").style.width = Math.min(100, Math.max(0, percent)) + "%";
  $("ppct").textContent = Math.round(percent) + "%";
  if (stage) $("pstage").textContent = stage;
}

function resultMessage(text, type = "") {
  const message = document.createElement("div");
  message.className = `result-message${type ? " " + type : ""}`;
  message.textContent = text;
  $("result").append(message);
  return message;
}

function showError(text) {
  $("prog").classList.add("show", "error");
  $("pstate").textContent = "ERROR";
  $("result").replaceChildren();
  resultMessage(text, "error");
  finishProcessing("ERROR");
}

window.api.onProgress((message) => setProg(Math.max(2, message.frac * 100), message.stage));
window.api.onWarning((message) => { lastWarning = message.message; });
window.api.onError((message) => showError(message.message + (message.detail ? " — " + message.detail : "")));
window.api.onDone((message) => {
  setProg(100, "Clips ready and saved on your computer.");
  $("pstate").textContent = "DONE";
  $("result").replaceChildren();
  if (lastWarning) resultMessage(lastWarning, "warning");

  const cost = message.cost || {};
  const clipCount = (message.clips || []).length;
  resultMessage(
    `${clipCount} ${clipCount === 1 ? "clip saved" : "clips saved"} · $${Number(cost.cost_usd || 0).toFixed(4)} · ${Number(cost.total_tokens || 0).toLocaleString("en-US")} tokens.`,
  );

  const actions = document.createElement("div");
  actions.className = "result-actions";
  const libraryButton = document.createElement("button");
  libraryButton.className = "primary-button";
  libraryButton.textContent = "VIEW LIBRARY";
  libraryButton.addEventListener("click", () => setView("biblioteca"));
  const folderButton = document.createElement("button");
  folderButton.className = "secondary-button";
  folderButton.textContent = "OPEN FOLDER";
  folderButton.addEventListener("click", () => window.api.openFolder(message.out));
  actions.append(libraryButton, folderButton);
  $("result").append(actions);

  if (message.totals) {
    $("costTotal").textContent = "$" + Number(message.totals.totalCost || 0).toFixed(4);
    $("costTokens").textContent = Number(message.totals.totalTokens || 0).toLocaleString("en-US");
  }
  finishProcessing("READY");
});

async function loadLibrary() {
  libraryClips = await window.api.listClips();
  renderLibrary();
}

function sortLibrary(clips, mode) {
  const by = {
    date_desc: (a, b) => (b.mtime || 0) - (a.mtime || 0),
    date_asc: (a, b) => (a.mtime || 0) - (b.mtime || 0),
    score_desc: (a, b) => (b.virality_score ?? -1) - (a.virality_score ?? -1),
  };
  clips.sort(by[mode] || by.date_desc);
}

function renderLibrary() {
  $("libCount").textContent = `${libraryClips.length} ${libraryClips.length === 1 ? "FILE" : "FILES"}`;

  if (!libraryClips.length) {
    $("lib").innerHTML = `
      <div class="empty-state">
        <div>
          <span>EMPTY LIBRARY</span>
          <h3>YOUR CLIPS WILL APPEAR HERE.</h3>
          <p>Go back to Home, select a gameplay video, and generate your first local project.</p>
        </div>
      </div>`;
    return;
  }

  // sort IN-PLACE (card data-index attributes point to this array)
  sortLibrary(libraryClips, $("libSort") ? $("libSort").value : "date_desc");
  $("lib").innerHTML = `<div class="clip-grid">${libraryClips.map(clipCard).join("")}</div>`;
  $("lib").querySelectorAll("video").forEach((video) => {
    const wrap = video.closest(".clip-wrap");
    wrap.addEventListener("mouseenter", () => {
      try { video.currentTime = 0; } catch { /* still loading */ }
      video.play().catch(() => {});
    });
    wrap.addEventListener("mouseleave", () => {
      video.pause();
      try { video.currentTime = 0.1; } catch { /* still loading */ }
    });
  });
}

if (document.getElementById("libSort")) {
  $("libSort").addEventListener("change", renderLibrary);
}

function clipCard(clip, index) {
  const sv = clip.virality_score;
  const tier = sv == null ? "" : sv >= 75 ? "high" : sv >= 50 ? "mid" : "low";
  const score = sv != null
    ? `<span class="clip-viral clip-viral--${tier}">VIRAL ${Math.round(sv)}</span>`
    : "";
  const duration = clip.duration_s != null
    ? `<span class="clip-duration">${Math.round(clip.duration_s)}S</span>`
    : "";
  const title = (clip.hook || "").trim() || clip.file;
  const description = (clip.description || "").trim();
  // Segment of the original video where the clip came from (from–to), to show its origin.
  const from = fmtTime(clip.start);
  const to = fmtTime(clip.end);
  const range = from && to
    ? `<div class="clip-range">SEGMENT ${from} – ${to}${clip.duration_s != null ? ` · ${Math.round(clip.duration_s)}S` : ""}</div>`
    : "";
  // Generated cover becomes the card poster (hides on hover/play); fallback: 1st video frame.
  const poster = clip.thumbUrl ? ` poster="${escapeAttr(clip.thumbUrl)}"` : "";
  const thumbBtn = clip.thumbUrl
    ? `<button type="button" data-action="thumb" data-index="${index}">COVER</button>`
    : "";

  return `
    <article class="clip-card">
      <div class="clip-wrap">
        <video src="${escapeAttr(clip.url)}#t=0.4"${poster} muted loop playsinline controls preload="metadata"></video>
        <div class="clip-badges">${score}${duration}</div>
      </div>
      <div class="clip-body">
        <div class="clip-hook">${escapeHtml(title)}</div>
        ${range}
        ${description ? `<p class="clip-description">${escapeHtml(description)}</p>` : ""}
        <div class="clip-actions">
          <button type="button" data-action="play" data-index="${index}">▶ OPEN</button>
          ${thumbBtn}
          <button type="button" data-action="folder" data-index="${index}">FOLDER</button>
          <button type="button" data-action="copy" data-index="${index}" ${description ? "" : "disabled"}>COPY TEXT</button>
        </div>
      </div>
    </article>`;
}

$("lib").addEventListener("click", async (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const clip = libraryClips[Number(button.dataset.index)];
  if (!clip) return;

  if (button.dataset.action === "play") {
    openClipModal(clip);
  } else if (button.dataset.action === "thumb" && clip.thumbPath) {
    await window.api.openFolder(clip.thumbPath); // openPath on a file opens it in the system viewer
  } else if (button.dataset.action === "folder") {
    await window.api.openFolder(clip.path);
  } else if (button.dataset.action === "copy" && clip.description) {
    await navigator.clipboard.writeText(clip.description);
    button.textContent = "COPIED";
    setTimeout(() => { button.textContent = "COPY TEXT"; }, 1400);
  }
});

// --- Built-in clip player INSIDE the app (modal) ---
function openClipModal(clip) {
  const player = $("clipPlayer");
  $("clipModalTitle").textContent = ((clip.hook || "").trim() || clip.file).toUpperCase();
  player.src = clip.url;          // zclip:// (allowed by CSP media-src)
  player.muted = false;           // play with sound in modal; card preview stays muted
  $("clipModal").classList.remove("hidden");
  try { player.currentTime = 0; } catch { /* still loading */ }
  player.play().catch(() => {});
}
function closeClipModal() {
  const player = $("clipPlayer");
  player.pause();
  player.removeAttribute("src");
  player.load();                  // release file handle
  $("clipModal").classList.add("hidden");
}
$("clipModalClose").addEventListener("click", closeClipModal);
$("clipModal").addEventListener("click", (e) => {
  if (e.target === $("clipModal")) closeClipModal(); // click outside to close
});

function escapeHtml(value) {
  return String(value || "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;",
  })[char]);
}

function escapeAttr(value) {
  return escapeHtml(value);
}

// Seconds -> "m:ss" (or "h:mm:ss" if over 1h). Used in the card segment label.
function fmtTime(s) {
  if (s == null || !isFinite(s)) return null;
  s = Math.max(0, Math.round(s));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(sec)}` : `${m}:${pad(sec)}`;
}

$("refresh").addEventListener("click", loadLibrary);
$("openLib").addEventListener("click", () => window.api.openFolder(null));

updateSummary();
loadStats();

// ---- Boot (no login) ----
// Account-free app: on launch, goes directly to either onboarding (1st run) or the app.
function revealApp() {
  $("onboarding").classList.add("hidden");
  $("appShell").classList.remove("hidden");
  loadLibraryPath();
  maybeShowWhatsNew();
}

// Show/hide password eye toggle (any field inside .pass-row, e.g. AI key)
document.querySelectorAll(".pass-eye").forEach((btn) => {
  btn.addEventListener("click", () => {
    const input = btn.parentElement.querySelector("input");
    if (!input) return;
    const reveal = input.type === "password";
    input.type = reveal ? "text" : "password";
    btn.classList.toggle("showing", reveal);
    btn.setAttribute("aria-label", reveal ? "Hide password" : "Show password");
  });
});

(async function initApp() {
  const ob = await window.api.getOnboarding();
  if (ob && ob.done) revealApp();
  else showOnboarding(ob);
})();

// ---- Legal documents modal ----
function openLegal(kind) {
  const legal = window.LEGAL || {};
  $("legalModalTitle").textContent = kind === "privacy" ? "PRIVACY POLICY" : "TERMS OF USE";
  $("legalModalBody").innerHTML = (kind === "privacy" ? legal.privacy : legal.terms) || "<p>Document unavailable.</p>";
  $("legalModalBody").scrollTop = 0;
  $("legalModal").classList.remove("hidden");
}
function closeLegal() {
  $("legalModal").classList.add("hidden");
}
$("legalClose").addEventListener("click", closeLegal);
$("legalModal").addEventListener("click", (e) => {
  if (e.target === $("legalModal")) closeLegal();
});
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  if (!$("legalModal").classList.contains("hidden")) closeLegal();
  if (!$("whatsNewModal").classList.contains("hidden")) closeWhatsNew();
  if (!$("clipModal").classList.contains("hidden")) closeClipModal();
});
// any button with data-legal opens the document (onboarding + settings view)
document.querySelectorAll("[data-legal]").forEach((btn) => {
  btn.addEventListener("click", () => openLegal(btn.dataset.legal));
});

// ---- Onboarding (3-step wizard) ----
let obLibraryDir = null;
let obDefaultDir = null;

function showOnboarding(ob) {
  obDefaultDir = (ob && ob.defaultDir) || null;
  obLibraryDir = (ob && ob.libraryDir) || null;
  $("onboarding").classList.remove("hidden");
  setObFolder(obLibraryDir);
  obGoToStep(1);
}

function obGoToStep(n) {
  [1, 2, 3].forEach((i) => {
    $("obStep" + i).classList.toggle("hidden", i !== n);
  });
  document.querySelectorAll(".ob-steps li").forEach((li) => {
    li.classList.toggle("active", Number(li.dataset.dot) <= n);
  });
}

function obAllAccepted() {
  return ["acTerms", "acPrivacy", "acContent", "acAge"].every((id) => $(id).checked);
}

function setObFolder(dir) {
  obLibraryDir = dir || null;
  $("obLibraryPath").textContent = obLibraryDir || (obDefaultDir ? `${obDefaultDir} (default)` : "No folder chosen");
  $("obLibraryPath").classList.toggle("placeholder", !obLibraryDir);
  $("obFinish").disabled = !obLibraryDir;
}

document.querySelectorAll("[data-ob-next]").forEach((btn) => {
  btn.addEventListener("click", () => obGoToStep(Number(btn.dataset.obNext)));
});
document.querySelectorAll("[data-ob-back]").forEach((btn) => {
  btn.addEventListener("click", () => obGoToStep(Number(btn.dataset.obBack)));
});
document.querySelectorAll("[data-accept]").forEach((cb) => {
  cb.addEventListener("change", () => { $("obToStep3").disabled = !obAllAccepted(); });
});

$("obUseDefault").addEventListener("click", () => setObFolder(obDefaultDir));
$("obPickFolder").addEventListener("click", async () => {
  const dir = await window.api.pickLibraryDir();
  if (dir) setObFolder(dir);
});

$("obFinish").addEventListener("click", async () => {
  if (!obAllAccepted() || !obLibraryDir) return;
  $("obFinish").disabled = true;
  const res = await window.api.completeOnboarding({
    accepts: { terms: true, privacy: true, content: true, age: true },
    libraryDir: obLibraryDir,
  });
  if (res && res.ok) revealApp();
  else {
    $("obFinish").disabled = false;
    $("obFolderNote").textContent = (res && res.error) || "Could not complete setup.";
  }
});

// ---- Clips folder in settings view ----
async function loadLibraryPath() {
  const info = await window.api.getLibraryDir();
  const path = (info && (info.dir || info.defaultDir)) || "—";
  const isDefault = info && !info.dir;
  $("cfgLibraryPath").textContent = isDefault ? `${path} (default)` : path;
}

$("cfgOpenFolder").addEventListener("click", () => window.api.openFolder(null));
$("cfgChangeFolder").addEventListener("click", async () => {
  const dir = await window.api.pickLibraryDir();
  if (!dir) return;
  const res = await window.api.setLibraryDir(dir);
  if (res && res.ok) loadLibraryPath();
});

// ---- SETTINGS tab: erase local data ----
// Returns the app to first-run state (onboarding) after clearing local config.
async function resetAfterWipe() {
  if ($("key")) $("key").value = "";
  $("appShell").classList.add("hidden");
  const ob = await window.api.getOnboarding();
  showOnboarding(ob);
}

$("wipeData").addEventListener("click", async () => {
  const ok = window.confirm(
    "Erase your AI key and preferences from this device?\n\nPreviously generated clips will NOT be deleted. You will need to reconfigure (agreements and folder) when reopening."
  );
  if (!ok) return;
  await window.api.wipeLocalData();
  resetAfterWipe();
});

// ---- Release notes (What's New) ----
function renderWhatsNew() {
  const log = window.CHANGELOG || [];
  if (!log.length) return "<p>No release notes available.</p>";
  return log
    .map((rel) => {
      const items = (rel.items || []).map((i) => `<li>${i}</li>`).join("");
      const head = rel.title ? `<h3>V${rel.version} — ${rel.title}</h3>` : `<h3>V${rel.version}</h3>`;
      const date = rel.date ? `<p class="wn-date">${rel.date}</p>` : "";
      return `${head}${date}<ul>${items}</ul>`;
    })
    .join("");
}
function openWhatsNew() {
  $("whatsNewBody").innerHTML = renderWhatsNew();
  $("whatsNewBody").scrollTop = 0;
  $("whatsNewModal").classList.remove("hidden");
}
function closeWhatsNew() {
  $("whatsNewModal").classList.add("hidden");
}
$("whatsNewClose").addEventListener("click", closeWhatsNew);
$("whatsNewModal").addEventListener("click", (e) => {
  if (e.target === $("whatsNewModal")) closeWhatsNew();
});
$("openWhatsNew").addEventListener("click", openWhatsNew);

// 1st boot after updating: opens release notes automatically — but only after the
// main shell appears (not on top of login/onboarding). Called in revealApp().
let currentVersion = null;
function maybeShowWhatsNew() {
  if (!currentVersion) return;
  try {
    if (localStorage.getItem("mc_seen_version") === currentVersion) return;
    localStorage.setItem("mc_seen_version", currentVersion);
    openWhatsNew();
  } catch {}
}

// --- Real version (never hardcoded) + auto-update banner.
window.api.getVersion().then((v) => {
  if (!v) return;
  currentVersion = v;
  $("appVersion").textContent = "V" + v;
  // If the shell is already visible (session restored before version arrived), try now.
  if (!$("appShell").classList.contains("hidden")) maybeShowWhatsNew();
}).catch(() => {});

// Clicking the version in the footer -> opens What's New.
$("appVersion").addEventListener("click", openWhatsNew);

// GitHub icon in the footer -> opens releases in the system browser.
$("ghLink").addEventListener("click", () => window.api.openGithub());

// Support/community links (email, Discord, GitHub) open in the system browser/app.
document.querySelectorAll("[data-ext]").forEach((btn) => {
  btn.addEventListener("click", () => window.api.openExternal(btn.dataset.ext));
});

// ---- Invite friends (organic sharing, no tracking) ----
const INVITE_SITE = "https://medusaclip.com";
const INVITE_TEXT =
  "I'm using Medusa Clip to clip gameplay on my PC, for free. Download: " + INVITE_SITE;
if ($("inviteMessage")) $("inviteMessage").textContent = "“" + INVITE_TEXT + "”";

function inviteFeedback(text) {
  const note = $("inviteNote");
  if (!note) return;
  note.textContent = text;
  clearTimeout(inviteFeedback._t);
  inviteFeedback._t = setTimeout(() => {
    note.textContent = "";
  }, 4000);
}

$("inviteCopyLink").addEventListener("click", async () => {
  await window.api.copyText(INVITE_SITE);
  inviteFeedback("LINK COPIED ✓");
});

document.querySelectorAll("[data-invite]").forEach((btn) => {
  btn.addEventListener("click", async () => {
    const msg = encodeURIComponent(INVITE_TEXT);
    switch (btn.dataset.invite) {
      case "whatsapp":
        window.api.openExternal("https://wa.me/?text=" + msg);
        break;
      case "x":
        window.api.openExternal("https://twitter.com/intent/tweet?text=" + msg);
        break;
      case "email":
        window.api.openExternal(
          "mailto:?subject=" + encodeURIComponent("Know Medusa Clip?") + "&body=" + msg
        );
        break;
      case "discord":
        // Discord has no share URL: copy the message to paste in your server/DM.
        await window.api.copyText(INVITE_TEXT);
        inviteFeedback("MESSAGE COPIED — PASTE IN YOUR DISCORD ✓");
        break;
    }
  });
});

function showUpdateBanner(text, btnLabel, onClick) {
  const btn = $("updateBannerBtn");
  $("updateBannerText").textContent = text;
  if (btnLabel) {
    btn.textContent = btnLabel;
    btn.onclick = onClick;
    btn.classList.remove("hidden");
  } else {
    btn.classList.add("hidden");
  }
  $("updateBanner").classList.remove("hidden");
}

// Win/Linux: notify -> download -> restart ("notify before downloading" flow).
window.api.onUpdateAvailable((m) => {
  showUpdateBanner(`NEW VERSION V${m.version} AVAILABLE`, "DOWNLOAD", () => {
    showUpdateBanner("DOWNLOADING UPDATE… 0%", null);
    window.api.downloadUpdate();
  });
});
window.api.onUpdateProgress((m) => showUpdateBanner(`DOWNLOADING UPDATE… ${m.percent}%`, null));
window.api.onUpdateReady((m) =>
  showUpdateBanner(`V${m.version} READY — RESTART TO INSTALL`, "RESTART", () => window.api.installUpdate())
);
// Unsigned macOS: the app cannot replace its own binary (Squirrel.Mac requires
// signing). So it DOWNLOADS the release .dmg and OPENS the installer automatically —
// the user just drags it to Applications. If there's no installer, fall back to the site.
window.api.onUpdateSite((m) => {
  if (m.canAutoDownload) {
    showUpdateBanner(`NEW VERSION V${m.version} AVAILABLE`, "DOWNLOAD AND INSTALL", () => {
      showUpdateBanner("DOWNLOADING UPDATE…", null);
      window.api.downloadMacUpdate();
    });
  } else {
    showUpdateBanner(`NEW VERSION V${m.version} AVAILABLE`, "DOWNLOAD ON WEBSITE", () => window.api.openDownloadPage());
  }
});
window.api.onMacUpdateOpened(() =>
  showUpdateBanner("INSTALLER OPENED — DRAG THE APP TO THE APPLICATIONS FOLDER", null)
);
window.api.onMacUpdateError(() =>
  showUpdateBanner("DOWNLOAD FAILED", "DOWNLOAD ON WEBSITE", () => window.api.openDownloadPage())
);
