// Exercise the published static player with no tutor or server API.
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../_site/", import.meta.url));
const origin = process.env.LEARNLY_SITE || "http://127.0.0.1/learnly.sh/";
let browser;
try {
  if (!process.env.LEARNLY_SITE) await import("../site/build.mjs");
  browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--mute-audio"] });
  await Promise.all([play(false), play(true), retry(), homepage()]);
} finally {
  await browser?.close();
}

async function visit(mobile) {
  const page = await browser.newPage({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
    isMobile: mobile, hasTouch: mobile,
  });
  page.setDefaultTimeout(45000);
  if (!process.env.LEARNLY_SITE) await page.route(origin + "**", route => {
    const file = route.request().url().slice(origin.length).split("#")[0];
    return route.fulfill({ path: join(root, !file || file.endsWith("/") ? file + "index.html" : file) });
  });
  return page;
}

async function retry() {
  const page = await visit(false);
  await page.route("https://esm.sh/**", route => route.abort());
  await page.goto(origin + "demo/");
  await page.getByText("Try again", { exact: true }).waitFor({ timeout: 8000 });
  await page.unroute("https://esm.sh/**");
  await page.getByRole("button", { name: "Try again" }).click();
  await page.getByRole("button", { name: "Try this question" }).click();
  await page.locator("#ask textarea").waitFor();
  await page.close();
  console.log("PASS demo retry");
}

async function play(mobile) {
  const profile = mobile ? "mobile" : "desktop", page = await visit(mobile), errors = [];
  page.on("pageerror", e => errors.push(e.message));
  // Keep real recordings, the transcript, animations and the same end-of-line events.
  await page.addInitScript(() => {
    localStorage.setItem("learnly:rate", "14");
    window.recordings = 0;
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      this.addEventListener("ended", () => window.recordings++, { once: true });
      return play.call(this);
    };
    Object.defineProperty(navigator, "clipboard", { value: { writeText: async text => { window.copied = text; } } });
  });
  const ask = page.locator("#ask");
  const button = name => page.getByRole("button", { name, exact: true });
  const shoot = async name => {
    if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, profile + "-" + name + ".png") });
  };
  await page.goto(origin + "demo/" + (mobile ? "#draw" : ""));
  if (!mobile) {
    await button("Try this question").waitFor();
    assert.ok(await page.locator("#controls").isHidden());
    await button("Play the full lesson").click();
    await page.locator("#lines .now").filter({ hasText: "library" }).waitFor();
  }
  await ask.locator("textarea").waitFor();
  await button("Check my answer").click();
  await ask.getByText(/Draw something first/).waitFor();
  await button("Give me a hint").click();
  await button("Show me").waitFor();
  if (mobile) {
    // No line has been drawn. A prepared hint cannot assume we connected anything.
    await ask.getByText(/Start with one student/).waitFor();
    await ask.getByText(/One class holds how many students/).waitFor();
    assert.doesNotMatch(await ask.innerText(), /you connected/i);
  }
  await shoot("hint");
  // Submit drawing alone. This cannot advance if Excalidraw loses the stroke.
  const b = await page.locator("#board").boundingBox();
  const x = b.x + b.width * 0.31, y = b.y + b.height * 0.44, width = b.width * 0.32;
  if (mobile) {
    const session = await page.context().newCDPSession(page);
    const touch = (type, touchPoints) => session.send("Input.dispatchTouchEvent", { type, touchPoints });
    await touch("touchStart", [{ x, y }]);
    for (let i = 1; i <= 12; i++) await touch("touchMove", [{ x: x + width * i / 12, y }]);
    await touch("touchEnd", []);
  } else {
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + width, y, { steps: 12 });
    await page.mouse.up();
  }
  await button("Check my answer").click();
  await ask.getByText(/Many at both ends/).waitFor();
  await button("I got it").click();
  await ask.locator("textarea").waitFor();
  if (mobile) await ask.getByText(/A shop has orders and products/).waitFor();
  await shoot("type");
  const answer = "Quantity goes on the order line for THIS pair.";
  await ask.locator("textarea").fill(answer);
  await page.getByLabel(mobile ? "Guessing" : "Certain").check();
  await button("Check my answer").click();
  await ask.getByText(/In a junction table/).waitFor();
  await button("I got it").click();
  await button("Copy next lesson").waitFor();
  await shoot("finish");
  assert.match(await ask.innerText(), mobile ? /0 of 2 right on your own/ : /1 of 2 right on your own/);
  const prompt = await ask.locator("textarea").inputValue();
  assert.ok(!prompt.includes(answer));
  assert.match(prompt, /many-to-many relationships — used a hint/);
  assert.match(prompt, mobile ? /junction tables — needs practice/ : /junction tables — got it on my own/);
  await button("Copy next lesson").click();
  await ask.getByText("Copied", { exact: true }).waitFor();
  assert.equal(await page.evaluate(() => window.copied), prompt);
  assert.ok(await page.evaluate(() => window.recordings >= 2), "expected to hear the recordings");
  assert.deepEqual(errors, []);
  console.log("PASS demo", profile);
}

async function homepage() {
  const page = await visit(false);
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", { value: { writeText: async text => { window.copied = text; } } });
  });
  await page.goto(origin);
  for (const width of [1366, 390, 320]) {
    await page.setViewportSize({ width, height: 800 });
    await page.getByRole("button", { name: "Terminal", exact: true }).click();
    const cmd = "npx skills@1.13.1 add https://taz33m.github.io/learnly.sh/ -a codex claude-code";
    assert.equal(await page.locator(".pitch code").innerText(), cmd);
    await page.getByRole("button", { name: "Copy command" }).click();
    assert.equal(await page.evaluate(() => window.copied), cmd);
    assert.equal(await page.locator("#terminal-help [download]").getAttribute("href"), ".well-known/agent-skills/whiteboard-tutor.zip");
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    await page.locator("#agent").click();
    await page.locator('[data-range="0"]').click();
    assert.match(await page.locator(".response").innerText(), /supply run out/);
    await page.locator('[data-range="2"]').click();
    assert.match(await page.locator(".response").innerText(), /demand curve/);
    await page.locator('[data-range="1"]').click();
    assert.match(await page.locator(".response").innerText(), /20 orders/);
    assert.equal(await page.locator("#choice-line").getAttribute("d"), "M184 118 H314");
    await page.locator("#restart").click();
    assert.equal(await page.locator('[data-range][aria-pressed="true"]').count(), 0);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
  }
  await page.locator(".pitch [data-copy]").click();
  assert.equal(await page.evaluate(() => window.copied), "set up https://taz33m.github.io/learnly.sh/setup.md");
  const handoff = await page.evaluate(async () => (await fetch("handoff.example.json")).json());
  assert.equal(handoff.review[0].concept, "many-to-many");
  assert.equal(handoff.source, "example");
  assert.equal(await page.getByRole("link", { name: "Try a question", exact: true }).getAttribute("href"), "demo/#draw");
  await page.close();
  console.log("PASS homepage");
}
