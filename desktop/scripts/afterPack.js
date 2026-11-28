// Ad-hoc signing of the macOS app (without an Apple Developer account).
//
// Why: on Apple Silicon, an app WITHOUT any signature shows up as
// "is damaged and can't be opened" (hard Gatekeeper block). An ad-hoc signature
// (identity "-") lets the app run; Gatekeeper then only shows
// "unidentified developer", which the user resolves with right-click -> Open.
// (The permanent solution with no warnings is Developer ID + notarization, which
// requires an Apple account — deferred by owner's decision.)
//
// Runs as an electron-builder afterPack hook. Only acts on macOS; on other
// platforms it returns without doing anything.

const { execFileSync } = require("child_process");
const path = require("path");

exports.default = async function afterPack(context) {
  if (context.electronPlatformName !== "darwin") return;

  const appName = context.packager.appInfo.productFilename; // "Medusa Clip"
  const appPath = path.join(context.appOutDir, `${appName}.app`);

  // --force: re-sign anything already signed by the toolchain.
  // --deep: sign embedded frameworks/helpers. --sign -: ad-hoc identity.
  execFileSync("codesign", ["--force", "--deep", "--sign", "-", appPath], {
    stdio: "inherit",
  });
  console.log(`[afterPack] ad-hoc signed: ${appPath}`);
};
