// Medusa Clip release notes.
// The top of the list is the LATEST version. `version` must match package.json.
// The app opens these notes automatically on the 1st boot after updating (see app.js).
window.CHANGELOG = [
  {
    version: "0.1.22",
    date: "2026-06-22",
    title: "More accurate cuts",
    items: [
      "Smart duration by clip type: clutches and fails come out short and punchy; drama and stories get the full arc.",
      "'Erase data from this device' no longer hides your previously generated clips.",
      "OpenAI keys hitting a rate limit are no longer rejected as invalid.",
      "Stability improvements (error messages, updates, and performance).",
    ],
  },
  {
    version: "0.1.21",
    date: "2026-06-21",
    title: "No sign-up: no more login",
    items: [
      "Login and account creation are gone: open the app and use it, no sign-up required.",
      "More privacy: no email/password, and no account data ever leaves your PC.",
      "Acceptance of terms is now stored only on your device.",
      "'Account' tab is now 'Settings' (invite friends, erase local data, and support).",
    ],
  },
  {
    version: "0.1.20",
    date: "2026-06-21",
    title: "Release notes, support, and invite friends",
    items: [
      "Release notes: open on the 1st boot after updating and also by clicking the version in the footer.",
      "Support & community in the Settings tab: support email, Discord, and GitHub.",
      "Invite friends: share the app in 1 click (copy link, Discord, WhatsApp, X, email).",
    ],
  },
  {
    version: "0.1.19",
    date: "2026-06-21",
    title: "Burned-in hook, viral score, and built-in player",
    items: [
      "Hook (headline) burned into the first ~5s of the clip, at the divider below the facecam.",
      "Color-coded virality score by tier on every card in the library.",
      "Built-in clip player INSIDE the app (modal) + hover preview on cards.",
      "Library sorting (newest, oldest, highest score).",
    ],
  },
  {
    version: "0.1.17",
    date: "2026-06-21",
    title: "Much faster (~25min -> ~3-5min)",
    items: [
      "Viral analysis and clip rendering running in PARALLEL.",
      "Karaoke captions merged into the main render (1 encode instead of 2).",
      "Download in h264 <=1080p to avoid AV1 1440p (was the biggest bottleneck).",
      "GPU transcription: MLX on Mac (Apple Silicon) and CUDA on Windows, with safe CPU fallback.",
    ],
  },
  {
    version: "0.1.14",
    date: "2026-06-20",
    title: "Simplified and sharper layout",
    items: [
      "Two layouts: facecam in the top third + blur, or full-screen action focus.",
      "Facecam detection only in the top corners (ignores NPC faces in the middle of the screen).",
    ],
  },
  {
    version: "0.1.10",
    date: "2026-06-19",
    title: "Multi-provider and security",
    items: [
      "Connect your own key: OpenRouter, OpenAI, or Anthropic (Claude).",
      "AI key and login session encrypted on disk.",
      "First-run onboarding with legal acceptances and clips folder selection.",
    ],
  },
];
