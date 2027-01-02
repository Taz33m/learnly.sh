import { chromium } from "playwright-core";

// Default to the same installed Chrome as CI. In limited environments an explicit
// Chromium executable and a local recording of third-party static assets are optional.
export function launch() {
  const executablePath = process.env.LEARNLY_BROWSER;
  return chromium.launch({ ...(executablePath ? { executablePath } : { channel: "chrome" }),
    headless: true, args: ["--mute-audio"] });
}

export async function useAssetCache(context) {
  if (process.env.LEARNLY_ASSET_HAR) {
    await context.routeFromHAR(process.env.LEARNLY_ASSET_HAR, {
      url: /^https:\/\/(esm\.sh|cdn\.jsdelivr\.net)\//, notFound: "fallback",
    });
  }
}
