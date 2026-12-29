// Plays whole lessons start to finish in a silent browser, as both the student and the tutor.
// node tests/smoke.mjs [lesson.txt ...]   (needs Chrome; the example lesson by default)
import { playerAddress } from "./private-player.mjs";
import { chromium } from "playwright-core";
import { execFile } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, statSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname, basename } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
const skill = process.env.LEARNLY_SKILL_DIR || fileURLToPath(new URL("../skills/learnly/", import.meta.url));
const { parse } = await import(pathToFileURL(join(skill, "scripts/format.mjs")));
const CLI = join(skill, "scripts/learnly.mjs");
const lessons = process.argv.slice(2).length ? process.argv.slice(2) : [join(skill, "examples/linking-tables/lesson.txt")];

async function play(file) {
  const env = { ...process.env, LEARNLY_HOME: mkdtempSync(join(tmpdir(), "learnly-smoke-")), LEARNLY_NO_BROWSER: "1" }, wrong = [], ok = (c, m) => { if (!c) wrong.push(m); };
  const cli = (...a) => new Promise((r, x) => execFile("node", [CLI, ...a], { env }, (e, o, se) => (e ? x(new Error(se || o || e.message)) : r(JSON.parse(o)))));
  const { lesson } = parse(readFileSync(file, "utf8")), asks = lesson.steps.filter((s) => s.type === "ask"), says = lesson.steps.filter((s) => s.type === "say");
  const url = playerAddress(env.LEARNLY_HOME, await cli("open", file)), b = await chromium.launch({ channel: "chrome", headless: true, args: ["--mute-audio"] });
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } }); p.setDefaultTimeout(60000);
  p.on("pageerror", (e) => wrong.push("page error: " + e.message));
  p.on("console", (m) => { if (m.type() === "error" && !/Permissions policy/.test(m.text())) wrong.push("console: " + m.text()); });
  await p.addInitScript(() => {
    Object.defineProperty(window, "speechSynthesis", { value: undefined });
    localStorage.setItem("learnly:rate", "14");
    const play = HTMLMediaElement.prototype.play; window.heard = 0;
    HTMLMediaElement.prototype.play = function () { this.muted = true; this.volume = 0; this.addEventListener("ended", () => { window.heard++; }); return play.call(this); };
    window.seen = new Set(); setInterval(() => { const n = [...document.querySelectorAll("#lines .l")].findIndex((l) => l.classList.contains("now")); if (n >= 0) window.seen.add(n); }, 20);
  });
  let tutor = true; const got = [];
  try {
    await p.goto(url); await p.click("#cover .btn.main");
    const work = (async () => { while (tutor) { const e = await cli("wait", "--seconds", "3"); if (e.event === "finished") return e; if (e.event !== "answer") continue;
      got.push(e); const right = e.attempt === 2, fix = join(dirname(file), "fixes", `${e.question && asks.find((a) => a.prompt === e.question).id}-hint.txt`);
      if (e.kind === "draw") ok(e.boardPicture && statSync(e.boardPicture).size > 5000, `no picture for "${e.question}"`);
      const r = await cli("respond", e.id, "--verdict", right ? "right" : "wrong", "--say", right ? "Yes, that is it." : "Not yet. Look again.", ...(!right && existsSync(fix) ? ["--fix", fix] : [])); ok(r.delivered, "a reply did not reach the student"); } })();
    for (const a of asks) for (const attempt of [1, 2]) {
      await p.waitForSelector("#ask textarea"); await p.waitForTimeout(700);
      if (attempt === 1) ok(!(await p.content()).includes(a.ref.replace(/&/g, "&amp;").slice(0, 60)), `the answer to "${a.id}" was in the page before the student tried`);
      if (a.kind === "draw") { const q = await p.locator("#board").boundingBox(), o = attempt * 40; await p.mouse.move(q.x + 300 + o, q.y + 300); await p.mouse.down(); await p.mouse.move(q.x + 420 + o, q.y + 400, { steps: 6 }); await p.mouse.up(); }
      await p.fill("#ask textarea", `try ${attempt}`);
      if (attempt === 1 && process.env.SHOTS) await p.screenshot({ path: join(process.env.SHOTS, `${basename(dirname(file))}-${a.id}.png`) });
      await p.click("#ask >> text=Check my answer"); await p.waitForFunction((n) => { const t = document.querySelector("#ask")?.innerText || ""; return n === 1 ? t.includes("Try once more") : t.includes("Yes, that is it"); }, attempt);
    if (attempt === 2) await p.click("#ask >> text=Continue"); }
    await p.waitForSelector("text=Lesson complete"); const end = await Promise.race([work, new Promise((r) => setTimeout(r, 8000))]);
    ok(end, "the tutor never heard that the lesson finished"); ok(end && !end.unanswered.length, "questions left over");
    const { heard, seen } = await p.evaluate(() => ({ heard: window.heard, seen: window.seen.size }));
    ok(seen >= lesson.steps.length - 1, `only ${seen} of ${lesson.steps.length} lines were shown`); ok(heard >= says.length, `only ${heard} of ${says.length} recordings played to the end`);
    ok(got.length === asks.length * 2, `${got.length} answers arrived, expected ${asks.length * 2}`);
    const h = Object.values(JSON.parse(readFileSync(join(env.LEARNLY_HOME, "history.json"), "utf8"))); ok(h.every((x) => x.log.at(-1).outcome === "shaky"), "results were not saved correctly");
  } catch (e) { wrong.push(e.message.split("\n")[0]); if (process.env.SHOTS) await p.screenshot({ path: join(process.env.SHOTS, `${basename(dirname(file))}-FAILED.png`) }).catch(() => {}); }
  tutor = false; await b.close(); await cli("stop").catch(() => {}); rmSync(env.LEARNLY_HOME, { recursive: true, force: true });
  console.log(`${wrong.length ? "FAIL" : "PASS"} ${lesson.title}: ${lesson.steps.length} lines, ${asks.length} questions${wrong.map((w) => "\n  " + w).join("")}`);
  return !wrong.length;
}
process.exit((await Promise.all(lessons.map((f) => play(f).catch((e) => { console.log(`FAIL ${f}\n  ${e.message.trim()}`); return false; })))).every(Boolean) ? 0 : 1);
