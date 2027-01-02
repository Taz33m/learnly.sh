// Every mode, played silently in one Chrome by a pretend student and a pretend tutor.
import { playerAddress } from "./private-player.mjs";
import { launch, useAssetCache } from "./browser.mjs";
import { execFile } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { availableParallelism, tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const here = dirname(fileURLToPath(import.meta.url)), CLI = join(here, "../skills/learnly/scripts/learnly.mjs"), MP3 = join(here, "../skills/learnly/examples/linking-tables/lesson.audio");
const only = process.argv[2], shots = process.env.SHOTS, tests = [], test = (name, f) => tests.push([name, f]);
const GRAPH = '@ page "Rent"\n@ axes g 80 160 600 440 xrange=0,10 yrange=0,20\n@ curve d "20 - 2x" on=g\n@ curve s "2 + x" on=g color=red\n';

const browser = await launch();
async function run(name, f) {
  const dir = mkdtempSync(join(tmpdir(), "learnly-modes-")), env = { ...process.env, LEARNLY_HOME: join(dir, "home"), LEARNLY_NO_BROWSER: "1" }, wrong = [];
  const runCli = (...a) => new Promise((r, x) => execFile("node", [CLI, ...a], { env }, (e, o, se) => (e ? x(new Error(a[0] + ": " + (se || o || e.message).trim())) : r(JSON.parse(o)))));
  const cli = async (...args) => {
    const result = await runCli(...args);
    if (args[0] === "open" && !args.includes("--later")) result.url = playerAddress(env.LEARNLY_HOME, result);
    return result;
  };
  const pipe = (text, ...a) => new Promise((r, x) => execFile("node", [CLI, ...a], { env }, (e, o, se) => (e ? x(new Error(a[0] + ": " + (se || o || e.message).trim())) : r(JSON.parse(o)))).stdin.end(text));
  const put = (file, text) => { const p = join(dir, file); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, text); return p; };
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } }), p = await context.newPage(); p.setDefaultTimeout(20000);
  await useAssetCache(context);
  p.on("pageerror", (e) => wrong.push("page error: " + e.message));
  p.on("console", (m) => { if (m.type() === "error" && !/Permissions policy|ERR_CONNECTION_REFUSED/.test(m.text())) wrong.push("console: " + m.text()); });
  await p.addInitScript(() => {
    Object.defineProperty(window, "speechSynthesis", { value: undefined }); localStorage.setItem("learnly:rate", "14"); window.heard = 0;
    const play = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { this.muted = true; this.addEventListener("ended", () => { window.heard++; }); return play.call(this); };
  });
  const t = {
    dir, env, cli, pipe, put, p, context, ok: (c, m) => { if (!c) wrong.push(m); },
    next: async (want, ...file) => { for (let k = 0; k < 12; k++) { const e = await cli("wait", ...file, "--seconds", "4"); if (e.event === want) return e; if (e.event !== "still watching") throw new Error(`expected "${want}", the tutor got ${JSON.stringify(e).slice(0, 200)}`); } throw new Error(`the tutor never got "${want}"`); },
    listen: () => cli("wait", "--seconds", "1"), // so the page knows somebody is there
    history: () => { try { return JSON.parse(readFileSync(join(env.LEARNLY_HOME, "history.json"), "utf8")); } catch { return {}; } },
    begin: async (file) => { const { url } = await cli("open", file); await p.goto(url); await p.click("#cover .btn.main"); return url; },
    press: (label) => p.locator("#ask button", { hasText: label }).first().click(), sees: (text) => p.waitForFunction((x) => document.querySelector("#ask")?.innerText.includes(x), text), panel: () => p.locator("#ask").innerText(),
    write: async (text) => { await p.waitForSelector("#ask textarea"); await p.fill("#ask textarea", text); },
    line: async (...points) => { // drag from one place on the board to another
      await p.waitForTimeout(900); const at = await p.evaluate((q) => { const s = window.learnly.board.getAppState(), b = document.querySelector("#board").getBoundingClientRect(); return q.map(([x, y]) => [(x + s.scrollX) * s.zoom.value + b.left, (y + s.scrollY) * s.zoom.value + b.top]); }, points);
      await p.mouse.move(...at[0]); await p.mouse.down(); for (const q of at.slice(1)) await p.mouse.move(...q, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(150); },
    ink: () => p.evaluate(() => window.learnly.board.getSceneElements().filter((e) => e.type === "freedraw").length),
    shot: (n) => shots && p.screenshot({ path: join(shots, `${name.replace(/\W+/g, "-")}-${n}.png`) }),
  };
  const began = Date.now();
  try { await f(t); } catch (e) { wrong.push(e.message.split("\n").slice(0, 3).join(" "), "on screen: " + (await p.evaluate(() => [...document.querySelectorAll("#cover, #ask")].map((x) => x.innerText).join(" | ").replace(/\s+/g, " ").slice(0, 300)).catch(() => "nothing"))); await t.shot("FAILED"); }
  await context.close(); await cli("stop").catch(() => {}); rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
  console.log(`${wrong.length ? "FAIL" : "PASS"} ${name} (${Math.round((Date.now() - began) / 1000)} s)${wrong.map((w) => "\n  " + w).join("")}`);
  return !wrong.length;
}

test("hint: the next step, then one alone", async (t) => {
  const file = t.put("ps/lesson.txt", `# Who pays the tax | One market | course=econ\n@ page "Rent"\nA: You wrote eight. The tax is not in there yet.\n${GRAPH.replace('@ page "Rent"\n', "")}? s1 type concept=tax "The price goes from $8 to $10, so $\\Delta P = 2$. What does the seller keep?"\n= Six dollars.\n`);
  await t.begin(file); await t.listen(); await t.write("eight?"); t.ok(/from \$8 to \$10, so/.test(await t.panel()), "two prices in one sentence became math: " + (await t.panel()).slice(0, 120)); await t.press("Give me a hint");
  const a = await t.next("answer"), png = a.boardPicture && readFileSync(a.boardPicture);
  t.ok(a.wantsHint && a.studentWrote === "eight?" && a.lesson === "Who pays the tax" && a.minutesSoFar === 0, "the tutor was not told what they need");
  t.ok(png?.readUInt32BE(16) === 1600 && png.readUInt32BE(20) === 900, "the picture is not one pixel per unit");
  const fix = t.put("ps/f.txt", 'A: Look at eight minus two here.\n@ circle 3 9 1 2 on=g\n@ math m "8 - 2 = 6" 760 200\n'), seen = await t.cli("look", fix, "--on", a.id); t.ok(seen.boards?.length === 1 && statSync(seen.boards[0]).size > 5000 && !seen.problems.length, "the reply could not be tried out: " + JSON.stringify(seen)); if (shots) cpSync(seen.boards[0], join(shots, "look-on.png"));
  t.ok((await t.cli("respond", a.id, "--say", "Take the tax off what the buyer pays.", "--mistake", "forgot the tax", "--fix", fix)).delivered, "the hint did not arrive");
  await t.sees("Show me"); await t.shot("hint"); await t.write("six"); await t.p.waitForTimeout(500); await t.p.reload(); await t.p.click("#cover .btn.main"); await t.p.waitForSelector("#ask textarea"); t.ok((await t.p.inputValue("#ask textarea")) === "six", "a reload after an equation lost the question"); await t.listen(); await t.press("Check my answer");
  const b = await t.next("answer"), before = readFileSync(file, "utf8"); t.ok(b.hintsSoFar === 1 && b.onTheBoard.includes("m"), "the hint was not counted, or its drawing is not listed");
  const bad = t.put("ps/bad.txt", "A: Now you.\n@ circle nothing\n"), said = await t.cli("check", file, "--then", bad).catch((e) => e.message); t.ok(/new part, line 2/.test(said), "check does not find the mistake in a new part: " + said);
  t.ok(/line 2/.test(await t.cli("respond", b.id, "--verdict", "right", "--say", "Yes.", "--then", bad).catch((e) => e.message)) && readFileSync(file, "utf8") === before, "a broken part was not refused cleanly");
  await t.cli("respond", b.id, "--verdict", "right", "--say", "Yes, six.", "--then", t.put("ps/part.txt", 'A: One alone, with new numbers.\n? s2 type concept=tax-alone "Price nine, tax three. What does the seller keep?"\n= Six again.\nA: Six both times, see?\n'));
  await t.sees("Yes, six."); t.ok(!(await t.p.locator("#lines").innerText()).includes("both times"), "the transcript gave away what was just added"); await t.press("Continue"); await t.sees("Price nine"); await t.write("no idea"); await t.press("Give me a hint");
  await t.cli("respond", (await t.next("answer")).id, "--say", "Same move as before."); await t.press("Show me"); await t.sees("Six again."); await t.next("shown"); await t.press("Continue");
  const end = await t.next("finished"); await t.cli("respond", end.id, "--say", "Good work. Try 3c yourself."); await t.sees("Try 3c yourself"); await t.sees("0 of 2 right on your own, 1 with a hint"); await t.shot("end");
  const lines = await t.p.locator("#lines").innerText(); t.ok(["eight?", "Take the tax off", "eight minus two", "Yes, six.", "Same move"].every((x) => lines.includes(x)), "the transcript lost part of the conversation: " + lines);
  const h = t.history(); t.ok(h["econ/tax"]?.log.at(-1).outcome === "shaky", "right after a hint should be shaky"); t.ok(h["econ/tax-alone"]?.log.at(-1).outcome === "missed", "seeing the answer should not count as knowing it");
  t.ok(h["econ/tax"]?.log.at(-1).wrote === "six" && h["econ/tax"].log.at(-1).wantedHelpWith === "eight?", "what they wrote was not remembered");
  await t.p.waitForTimeout(500); await t.p.reload(); await t.p.locator("#cover .btn", { hasText: "Play again" }).click(); await t.sees("What does the seller keep"); await t.write("again"); t.ok(!(await t.p.locator("#lines").innerText()).includes("Yes, six."), "asked again with the old answer in view");
});

test("nothing is lost: pause, reload, restart", async (t) => {
  const file = t.put("l/lesson.txt", `# Rent | A cap on rent | course=econ\nA: Here is the market.\n${GRAPH}? r draw concept=cap "Mark the gap at a rent of five."\n= From three to seven and a half.\n=@ dot e 3 5 on=g\nA: That is it.\n`);
  const url = await t.begin(file); await t.listen(); await t.p.waitForSelector("#ask textarea"); t.ok(!(await t.p.locator("#lines").innerText()).includes("That is it"), "the transcript gave away what comes after the question"); await t.line([80 + 180, 160 + 330], [80 + 450, 160 + 330]); await t.write("the gap"); await t.press("Check my answer");
  const a = await t.next("answer"), d = a.studentDrew?.[0]; t.ok(d?.on === "g" && Math.abs(d.graphFrom[0] - 3) < 0.15 && Math.abs(d.graphFrom[1] - 5) < 0.3 && Math.abs(d.graphTo[0] - 7.5) < 0.15, "the drawing was not measured in graph units: " + JSON.stringify(d));
  await t.cli("respond", a.id, "--verdict", "wrong", "--say", "Close. Check where it ends."); await t.sees("Try once more");
  await t.write("half a thought"); const same = async (when) => { await t.p.waitForSelector("#ask textarea"); t.ok((await t.p.inputValue("#ask textarea")) === "half a thought", `${when}: the text was lost`); t.ok((await t.ink()) === 1, `${when}: the drawing was lost`); t.ok((await t.panel()).includes("Try once more"), `${when}: the attempt was lost`); };
  await t.p.click("#play"); await t.p.click("#play"); await same("pause");
  await t.p.waitForTimeout(500); await t.p.reload(); await t.p.click("#cover .btn.main"); await same("reload");
  await t.cli("stop"); const again = (await t.cli("open", file)).url; t.ok(again === url, "the address changed after a restart"); await t.p.goto(again); await t.p.click("#cover .btn.main"); await same("restart");
  await t.listen(); await t.press("Check my answer"); const b = await t.next("answer"); t.ok(b.attempt === 2, "the second try was sent as a first"); await t.cli("respond", b.id, "--verdict", "wrong", "--say", "Here is the whole gap.");
  await t.sees("From three to seven and a half"); await t.shot("answer"); await t.press("Continue"); await t.next("finished"); t.ok(t.history()["econ/cap"].log.length === 2, "expected two tries in the history: " + JSON.stringify(t.history()["econ/cap"]));
  await t.p.click("#play"); await t.sees("Mark the gap"); t.ok(true, "play again asks again");
});

test("ask: a question in the middle", async (t) => {
  const file = t.put("l/lesson.txt", `# Rent | A cap on rent | course=econ\nA: Here is the market.\n${GRAPH}? r type concept=cap "Where do they cross?"\n= At six.\nA: That is it.\n`);
  t.put("l/fixes/r-hint.txt", "A: Follow both lines.\n@ circle s\n"); t.put("l/img/.DS_Store", "x"); t.put("l/img/page.heic", "x");
  const checked = await t.cli("check", file); t.ok(checked.ok && checked.warnings.some((w) => w.includes("page.heic")), "a picture that cannot be shown should be a warning");
  await t.begin(file); await t.sees("Where do they cross"); await t.listen(); await t.p.click("#raise"); await t.write("why does supply slope up?"); await t.press("Ask");
  const q = await t.next("question"); t.ok(q.studentAsked.includes("slope up") && q.onTheBoard.includes("s") && existsSync(q.boardPicture), "the question arrived without its board");
  await t.cli("respond", q.id, "--say", "A higher price pulls in more sellers.", "--fix", t.put("l/f.txt", "A: Look here.\n@ dot top 9 11 \"more sellers\" on=g\n")); await t.sees("pulls in more sellers"); await t.p.waitForTimeout(600); await t.shot("reply");
  await t.press("Ask something else"); await t.press("Keep going"); await t.sees("Where do they cross"); t.ok(await t.p.evaluate(() => window.learnly.board.getSceneElements().some((e) => e.text === "more sellers")), "the drawing that answered them was wiped"); t.ok((await t.p.locator("#lines").innerText()).includes("pulls in more sellers"), "the reply is not in the transcript");
  await t.p.waitForTimeout(500); await t.cli("stop"); await t.cli("open", file); await t.p.reload(); await t.p.click("#cover .btn.main"); await t.press("Give me a hint"); await t.sees("Here is a hint"); t.ok(true, "the prepared hint works with no agent");
  await t.write("six"); await t.press("Check my answer"); await t.sees("Compare with yours"); await t.p.click("#play"); await t.p.click("#play"); await t.sees("Compare with yours"); await t.p.locator("#ask button", { hasText: "I got it" }).dblclick(); await t.sees("Lesson complete"); t.ok(t.history()["econ/cap"].log.length === 1, "a double click counted twice"); t.ok(t.history()["econ/cap"].log.at(-1).outcome === "shaky", "a self-checked answer after a hint should be shaky");
});

const EXAM = `# Practice midterm | Three questions, twenty minutes | course=econ mode=exam time=20\nA: A city caps rent at five.\n${GRAPH}? q1 draw concept=cap "Mark the gap." \n= From three to seven and a half.\n=@ line 3 5 7.5 5 on=g color=green\nA: Lattes got cheaper and people bought more.\n@ page "Lattes"\n? q2 type concept=movement "Did demand increase?"\n= No, a movement along it.\n? q3 type concept=elastic "Define elasticity."\n= Percent over percent.\n`;
test("exam: silent, then marked on their own board", async (t) => {
  const file = t.put("x/lesson.txt", EXAM); await t.begin(file); await t.listen(); await t.sees("A city caps rent"); await t.sees("20 minutes left"); await t.shot("sit");
  await t.line([260, 490], [500, 490]); await t.press("Next"); const a = await t.next("answer"); t.ok(a.waitsForHandIn && a.studentDrew.length === 1, "the drawing did not arrive");
  const kept = await t.cli("respond", a.id, "--verdict", "partly", "--say", "Right height, stops short.", "--mistake", "stopped short", "--fix", t.put("x/f.txt", "A: It should reach here.\n@ circle 7 4 1 2 on=g\n")); t.ok(/hand it in/.test(kept.delivered), "the mark was not kept back");
  await t.sees("Did demand increase"); t.ok((await t.ink()) === 0, "ink from question one showed on question two"); await t.write("yes"); await t.press("Next"); const old = await t.next("answer");
  await t.press("Back"); await t.write("no, along the curve"); await t.press("Next"); const now = await t.next("answer"); t.ok(now.replaces === old.id, "the changed answer was not marked as a change");
  t.ok((await t.cli("respond", old.id, "--verdict", "wrong", "--say", "No.")).delivered === false, "an old answer could still be marked");
  const text = await t.p.evaluate(() => document.body.innerText); t.ok(!/stops short|Percent over|seven and a half/.test(text), "a mark or an answer showed before hand-in"); t.ok(!Object.keys(t.history()).length, "marks were saved before hand-in"); t.ok(!(await t.p.isVisible("#raise")) && !(await t.p.isVisible("#lines")), "help was visible during the exam");
  await t.p.waitForTimeout(500); await t.p.reload(); await t.p.click("#cover .btn.main"); await t.sees("Define elasticity"); await t.press("Next"); await t.sees("Still blank: 3"); await t.p.fill("#ask .num", "80"); await t.shot("hand-in"); await t.press("Hand it in");
  const paper = await t.next("handed in"); t.ok(paper.theyExpected === "80%" && paper.leftBlank[0]?.question === "Define elasticity." && paper.stillToMark.map((a) => a.id).join() === now.id, "the paper was not described correctly: " + JSON.stringify(paper));
  await t.p.locator("#ask .marks button").first().click(); await t.sees("stops short"); await t.cli("respond", now.id, "--verdict", "wrong", "--say", "No."); await t.p.waitForTimeout(1500); t.ok((await t.panel()).includes("Mark the gap"), "a new mark closed the question they were reading"); await t.press("Back to the results"); await t.cli("respond", now.id, "--verdict", "right", "--say", "Yes, a movement."); await t.sees("Yes, a movement.");
  await t.cli("respond", paper.leftBlank[0].id, "--say", "Two percent changes, one over the other.", "--verdict", "wrong"); await t.sees("one over the other"); await t.cli("respond", paper.id, "--say", "About 50 percent.", "--then", t.put("x/then.txt", 'A: One more on the gap.\n? q4 type concept=cap-again "Cap at four. How wide is the gap?"\n= Six.\n'));
  await t.sees("About 50 percent"); await t.shot("results"); await t.p.click("#ask .marks button"); await t.sees("stops short"); await t.p.waitForTimeout(1200); t.ok((await t.ink()) === 1, "their drawing was gone when marked"); await t.shot("marked");
  await t.press("Back to the results"); await t.press("Fix the biggest mistake"); await t.sees("Cap at four"); await t.write("six"); await t.press("Check my answer"); await t.cli("respond", (await t.next("answer")).id, "--verdict", "right", "--say", "Yes."); await t.press("Continue"); await t.sees("Exam complete"); await t.p.waitForTimeout(500); await t.p.reload(); await t.p.locator("#cover .btn", { hasText: "See the results" }).click(); await t.sees("About 50 percent");
  const h = t.history(), got = Object.fromEntries(Object.entries(h).map(([k, v]) => [k, v.log.map((x) => x.outcome).join()])); t.ok(JSON.stringify(got) === JSON.stringify({ "econ/elastic": "missed", "econ/cap": "shaky", "econ/movement": "right", "econ/cap-again": "right" }), "the history is wrong: " + JSON.stringify(got));
});
test("exam with no agent: they mark it themselves", async (t) => {
  await t.begin(t.put("x/lesson.txt", EXAM)); await t.sees("Mark the gap"); await t.press("Next"); await t.write("no"); await t.press("Next"); await t.write("percent"); await t.press("Next"); await t.press("Hand it in"); await t.sees("Mark it yourself");
  await t.p.locator("#ask .marks button").nth(1).click(); await t.sees("a movement along it"); await t.press("I got it"); await t.sees("Percent over percent"); await t.press("Partly"); await t.sees("You gave yourself 1.5 of 3"); await t.shot("self");
});
test("exam: working while the last answer is still being saved", async (t) => {
  await t.p.route("**/answer", async (r) => { await new Promise((x) => setTimeout(x, 1800)); await r.continue(); }); // a slow computer
  await t.begin(t.put("x/lesson.txt", EXAM)); await t.sees("Mark the gap"); await t.write("this gap"); await t.press("Next"); await t.line([294, 380], [500, 380]); await t.sees("Did demand"); await t.write("no"); await t.press("Next"); await t.write("percent"); await t.sees("Define elasticity"); await t.press("Next"); await t.sees("Ready to hand it in"); t.ok(!(await t.panel()).includes("Still blank"), "an answer went missing: " + (await t.panel())); await t.press("Hand it in");
  const last = {}; for (let k = 0; k < 12; k++) { const e = await t.cli("wait", "--seconds", "4"); if (e.event === "handed in") break; if (e.event === "answer") last[e.question] = e; }
  t.ok(last["Did demand increase?"]?.studentWrote === "no" && last["Define elasticity."]?.studentWrote === "percent", "words went to the wrong question: " + JSON.stringify(Object.values(last).map((e) => [e.question, e.studentWrote]))); t.ok(last["Mark the gap."]?.studentDrew?.length, "a line drawn while saving was never sent");
});
test("exam: the tutor vanishes after taking it", async (t) => {
  const file = t.put("x/lesson.txt", EXAM); await t.begin(file); await t.sees("Mark the gap"); await t.press("Next"); await t.write("no"); await t.press("Next"); await t.press("Next"); await t.press("Hand it in"); await t.sees("marking your paper"); await t.next("answer"); await t.next("handed in");
  await t.cli("stop"); for (const f of readdirSync(join(t.env.LEARNLY_HOME, "answers")).filter((f) => f.endsWith(".json"))) { const p = join(t.env.LEARNLY_HOME, "answers", f), a = JSON.parse(readFileSync(p, "utf8")); a.at -= 5e7; if (a.taken) a.taken -= 5e7; writeFileSync(p, JSON.stringify(a)); }
  await t.cli("open", file); await t.p.reload(); await t.p.click("#cover .btn.main"); await t.sees("Mark it yourself"); t.ok((await t.next("answer")).studentWrote === "no" && (await t.next("handed in")).leftBlank.length === 2, "a new tutor cannot pick up yesterday's exam");
});
test("one player, and each tutor hears only its own lesson", async (t) => {
  const a = t.put("a/lesson.txt", '# Econ | One | course=econ\nA: Hi.\n? a type concept=x "Econ question?"\n= Yes.\n'), b = t.put("b/lesson.txt", '# Bio | Two | course=bio\nA: Hi.\nA: Hi again.\n? b type concept=y "Bio question?"\n= Yes.\n');
  const [x, y] = await Promise.all([t.cli("open", a), t.cli("open", b)]); t.ok(x.url.split("?")[0] === y.url.split("?")[0], "two commands started two players");
  const econ = t.cli("wait", a, "--seconds", "6"), bio = t.next("answer", b); await t.p.goto(y.url); await t.p.click("#cover .btn.main"); await t.write("bio answer"); await t.press("Check my answer");
  const got = await bio; t.ok(got.studentWrote === "bio answer" && got.lesson === "Bio", "the bio tutor did not get it: " + JSON.stringify(got).slice(0, 120)); t.ok((await econ).event === "still watching" && (await t.cli("wait", a, "--seconds", "1")).event === "still watching", "the econ tutor got somebody else's answer");
  await t.cli("respond", got.id, "--verdict", "right", "--say", "Yes."); await t.sees("Continue"); await t.cli("respond", got.id, "--verdict", "wrong", "--say", "Sorry, no.", "--mistake", "mixed them up"); const h = t.history()["bio/y"]; t.ok(h.log.length === 1 && h.log[0].outcome === "missed" && h.days === 1, "a corrected mark did not correct the record: " + JSON.stringify(h));
  // Recordings belong to the words they were made from, and Safari needs their length
  const audio = join(t.dir, "b/lesson.audio"); mkdirSync(audio); for (const n of ["001", "002"]) cpSync(join(MP3, n + ".mp3"), join(audio, n + ".mp3")); writeFileSync(join(audio, "lines.json"), JSON.stringify({ "001.mp3": ["am_michael", "Hi."], "002.mp3": ["am_michael", "Something older."] }));
  t.ok((await t.cli("check", b)).voice === "1 of 2 lines recorded", "an old recording would play over a new line"); const id = new URL(y.url).searchParams.get("lesson"), r = await fetch(`${y.url.split("?")[0]}file/${id}/audio/001.mp3`, { headers: { range: "bytes=0-99" } }); t.ok(r.status === 206 && (await r.arrayBuffer()).byteLength === 100, "a part of a recording cannot be asked for");
  const messy = t.put("c/lesson.txt", '# C | Three | course=c\nA: Hi.\n@ text a "First label here" 100 200\n@ note a "On top of it" side=right\n@ text b "Second label" 330 200\n'); await t.cli("check", messy); const seen = await t.cli("look", messy); t.ok(seen.warnings?.length, "labels on top of each other were not reported");
});

test("home: what is ready, what to say, what is done", async (t) => {
  const later = t.put("r/lesson.txt", '# Ten minutes on tax | Four ideas before they fade | course=econ mode=review\nA: Ready?\n? a type concept=tax "Who pays?"\n= Both.\n'), done = t.put("l/lesson.txt", '# Rent | A cap | course=econ\nA: Hi.\n? a type concept=cap "Why?"\n= Because.\n');
  await t.cli("open", done); await t.cli("open", later, "--later"); const { url } = await t.cli("open"); await t.p.goto(url); await t.p.waitForSelector(".next"); await t.shot("home");
  const text = await t.p.locator("#cover").innerText(); t.ok(/Ten minutes on tax/.test(text) && /Quiz me/.test(text) && /1 question left/.test(text), "the home page is missing something: " + text); await t.p.click(".next .btn"); await t.p.click("#cover .btn.main"); await t.sees("Who pays?");
  await t.p.goto(url); await t.p.waitForSelector(".shelf .row"); t.ok(!(await t.p.locator(".next").count()), "a session that was opened still says it is new");
});

test("start while the voices are still recording", async (t) => {
  const file = t.put("l/lesson.txt", '# Two lines | Short | course=db\nA: First line.\nM: Second line.\n? a type concept=x "Why?"\n= Because.\n'), audio = join(t.dir, "l/lesson.audio"), busy = join(audio, ".recording"); mkdirSync(audio, { recursive: true }); writeFileSync(busy, ""); cpSync(join(MP3, "001.mp3"), join(audio, "001.mp3"));
  const { url } = await t.cli("open", file); await t.p.goto(url); await t.p.waitForFunction(() => document.querySelector("#cover").innerText.includes("still being recorded")); await t.shot("recording"); await t.p.click("#cover .btn.main"); await t.p.waitForFunction(() => document.querySelector("#count").textContent.includes("Recording"));
  cpSync(join(MP3, "002.mp3"), join(audio, "002.mp3")); rmSync(busy); await t.sees("Why?"); t.ok((await t.p.evaluate(() => window.heard)) === 2, "a line was skipped while it was being recorded");
});

const TWO = "# Rent | A cap | course=econ\nA: First line.\n? a type concept=one \"Question A?\"\n= REF-A.\nA: Second line.\n? b type concept=two \"Question B?\"\n= REF-B.\nA: Last line.\n";
const DRAW = `# Rent | A cap | course=econ\nA: First line.\n${GRAPH}? a draw concept=one "Draw the gap."\n= REF-A.\n=@ dot e 3 5 on=g\n`;
const words = (t) => t.p.evaluate(() => window.learnly.board.getSceneElements().filter((e) => e.type === "text").map((e) => e.text));

test("points: a paper that adds itself up", async (t) => {
  const paper = EXAM.replace("concept=cap", "concept=cap points=4").replace("concept=movement", "concept=movement points=2").replace("concept=elastic", "concept=elastic points=4"), file = t.put("x/lesson.txt", paper);
  t.ok((await t.cli("check", file)).points === 10, "check does not add up the points"); const url = await t.begin(file); await t.listen(); await t.sees("Mark the gap. (4 points)"); await t.line([260, 490], [500, 490]); await t.press("Next"); const one = await t.next("answer"); t.ok(one.worth === 4, "the tutor is not told what it is worth");
  const says = (...a) => t.cli("respond", ...a).then(() => "", (e) => e.message); t.ok(/how many of the 4/.test(await says(one.id, "--say", "Half.", "--verdict", "partly")) && /from 0 to 4/.test(await says(one.id, "--say", "All.", "--points", "5")), "a mark without points, or with too many, was taken"); await t.cli("respond", one.id, "--say", "Right height, stops short.", "--points", "3");
  await t.write("yes"); await t.press("Next"); const two = await t.next("answer"); await t.press("Back"); await t.write(""); await t.press("Next"); await t.write("percent"); await t.press("Next"); await t.sees("Still blank: 2"); t.ok((await t.p.evaluate(() => window.learnly.board.getAppState().activeTool.type)) === "selection", "the pen is still out on the last page"); await t.press("Hand it in");
  const three = await t.next("answer"), h = await t.next("handed in"); t.ok(h.score === "3 of 10 points, 1 still to mark" && h.leftBlank[0].theyErased === "yes", "the paper as it stands is wrong: " + JSON.stringify([h.score, h.leftBlank])); t.ok((await t.cli("respond", two.id, "--say", "No.", "--points", "0")).delivered === false, "an erased answer could still be marked");
  t.ok((await t.cli("respond", three.id, "--say", "Percent over percent of what?", "--points", "1")).score === "4 of 10 points", "the score is not kept up to date"); await t.sees("4 of 10 points"); await t.sees("3/4"); await t.sees("0/2"); await t.shot("score");
  await t.p.locator("#ask .marks button").first().click(); await t.sees("3 of 4. Right height"); await t.press("Ask about this"); await t.write("why seven and a half?"); await t.press("Ask"); const q = await t.next("question"); t.ok(q.during === "Mark the gap." && q.onTheBoard.includes("g"), "the tutor does not know which question they mean: " + JSON.stringify(q.during));
  await t.cli("respond", q.id, "--say", "Demand is twenty minus two times that.", "--fix", t.put("x/f.txt", 'A: See here.\n@ dot why 7.5 5 "here it is" on=g side=below\n')); await t.sees("twenty minus two"); await t.p.locator("#ask button", { hasText: /^Back$/ }).click(); await t.sees("You asked: why seven"); t.ok((await words(t)).includes("here it is"), "the drawing that answered them was wiped from that question"); await t.shot("asked");
  await t.press("Back to the results"); await t.cli("respond", h.id, "--say", "The gap is the thing to fix.", "--then", t.put("x/then.txt", 'A: One more.\n? q4 type concept=cap-again "Cap at four?"\n= Six.\n')); await t.sees("The gap is the thing"); await t.press("Fix the biggest mistake"); await t.write("six"); await t.press("Check my answer"); await t.cli("respond", (await t.next("answer")).id, "--say", "Yes.", "--verdict", "right"); await t.press("Continue"); await t.sees("Exam complete");
  await t.press("Back to the results"); await t.sees("Since then: 1 of 1 right on your own"); t.ok(url, "");
});
test("exam: what has no mark is never a dead end", async (t) => {
  await t.begin(t.put("x/lesson.txt", EXAM)); await t.sees("Mark the gap"); await t.press("Next"); await t.write("no"); await t.press("Next"); await t.write("percent"); await t.press("Next"); await t.press("Hand it in"); await t.sees("Mark it yourself");
  await t.p.locator("#ask .marks button").nth(1).click(); await t.sees("a movement along it"); await t.p.waitForTimeout(400); await t.p.reload(); const h = await t.next("answer").then(async (a) => { const r = await t.cli("respond", a.id, "--verdict", "right", "--say", "Yes, along it."); t.ok(r.delivered === true, "a tutor who came back could not mark an answer they had only looked at: " + JSON.stringify(r)); await t.next("answer"); return t.next("handed in"); });
  const done = await t.cli("respond", h.id, "--say", "You did well."); t.ok(done.score === "1 still to mark", "the tutor is not told that one was missed: " + JSON.stringify(done)); await t.p.click("#cover .btn.main"); await t.sees("You did well"); await t.sees("Yes, along it."); await t.p.locator("#ask .marks button").nth(2).click(); await t.sees("Percent over percent"); await t.press("Partly"); await t.sees("Your results");
});
test("exam: a line added on the last page counts", async (t) => {
  const q = EXAM.split("\n"), file = t.put("x/lesson.txt", q.slice(0, q.findIndex((l) => l.startsWith("A: Lattes"))).join("\n") + "\n"); await t.begin(file); await t.listen(); await t.sees("Mark the gap"); await t.line([260, 490], [500, 490]); await t.press("Next"); await t.sees("Ready to hand it in");
  await t.p.evaluate(() => window.learnly.board.setActiveTool({ type: "freedraw" })); await t.line([260, 400], [500, 400]); await t.press("Hand it in"); let a = await t.next("answer"); if (a.studentDrew.length === 1) a = await t.next("answer"); t.ok(a.studentDrew.length === 2, "the tutor never saw the last line");
});
test("two tabs: the newest one has the work", async (t) => {
  const url = await t.begin(t.put("x/lesson.txt", EXAM)); await t.sees("Mark the gap"); await t.press("Next"); await t.write("old"); const b = await t.context.newPage(); await b.goto(url); await b.click("#cover .btn.main"); await b.fill("#ask textarea", "new"); await b.waitForTimeout(700);
  await t.p.fill("#ask textarea", "old again", { timeout: 1500 }).catch(() => {}); await t.p.waitForFunction(() => document.querySelector("#cover").innerText.includes("open in another tab")); t.ok(!(await t.p.isVisible("#ask")), "the older tab still takes answers"); await b.reload(); await b.click("#cover .btn.main"); t.ok((await b.inputValue("#ask textarea")) === "new", "the older tab wrote over the newer one"); await b.close();
  await t.p.locator("#cover .btn", { hasText: "Use this tab" }).click(); await t.p.locator("#cover .btn", { hasText: "Keep going" }).click(); await t.write("newest"); await t.p.waitForTimeout(700); await t.p.reload(); await t.p.click("#cover .btn.main"); t.ok((await t.p.inputValue("#ask textarea")) === "newest", "a tab could not take over again");
});
test("the player stops while the tutor is looking", async (t) => {
  const file = t.put("l/lesson.txt", TWO); await t.begin(file); await t.sees("Question A?"); await t.listen(); await t.write("ay"); await t.press("Check my answer"); await t.sees("is looking at your answer"); await t.cli("stop"); await t.sees("The player has stopped"); await t.p.waitForTimeout(6500); await t.cli("open", file); const a = await t.next("answer");
  await t.cli("respond", a.id, "--verdict", "right", "--say", "Yes, exactly."); await t.sees("Yes, exactly."); await t.press("Continue"); await t.sees("Question B?"); t.ok(t.history()["econ/one"].log.length === 1, "it was counted twice");
});
test("a question left for later, after a reload", async (t) => {
  await t.begin(t.put("l/lesson.txt", TWO)); await t.sees("Question A?"); await t.press("Skip for now"); await t.sees("Question B?"); await t.write("bee"); await t.press("Check my answer"); await t.sees("Compare with"); await t.listen(); await t.press("I got it"); const f = await t.next("finished"); await t.cli("respond", f.id, "--say", "Question A is still open."); await t.sees("still open");
  await t.p.waitForTimeout(500); await t.p.reload(); await t.p.locator("#cover .btn", { hasText: "See how it went" }).click(); await t.sees("1 question left"); await t.p.locator("#ask .marks button").first().click(); await t.sees("Question A?"); await t.write("ay"); await t.listen(); await t.press("Check my answer"); await t.cli("respond", (await t.next("answer")).id, "--verdict", "right", "--say", "Yes."); await t.press("Continue");
  const g = await t.next("finished"); t.ok(!g.unanswered.length && g.id !== f.id, "the tutor was not told it is finished now"); t.ok(!(await t.panel()).includes("still open"), "the old closing words came back"); const next = t.put("r/lesson.txt", '# Thursday | Four ideas | course=econ mode=review\nA: Hi.\n? a type concept=one "Why?"\n= Because.\n'); await t.cli("respond", g.id, "--say", "All done."); await t.cli("open", next, "--later"); await t.sees("Next: Thursday"); await t.shot("next");
});
test("asked again with a clean board", async (t) => {
  await t.begin(t.put("l/lesson.txt", DRAW)); await t.sees("Draw the gap"); await t.line([260, 490], [500, 490]); await t.press("Check my answer"); await t.press("I got it"); await t.sees("Lesson complete"); await t.p.click("#play"); await t.sees("Draw the gap"); t.ok((await t.ink()) === 0, "last time's drawing was still there"); await t.press("Check my answer"); await t.sees("Draw something first");
});
test("a hint that never came is not help", async (t) => {
  const file = t.put("l/lesson.txt", TWO); t.put("l/fixes/b-hint.txt", "A: Think of the second line.\n"); await t.begin(file); await t.sees("Question A?"); await t.press("Give me a hint"); await t.sees("not listening"); await t.write("ay"); await t.p.click("#ask input[value=certain]"); await t.press("Check my answer"); await t.press("I got it"); await t.sees("Question B?");
  t.ok(t.history()["econ/one"].log[0].outcome === "right", "an answer without help was called shaky"); await t.listen(); await t.press("Give me a hint"); await t.sees("where you are"); await t.p.waitForFunction(() => document.querySelector("#ask").innerText.includes("Here is a hint"), null, { timeout: 40000 }); await t.sees("Show me"); t.ok((await t.p.locator("#lines").innerText()).includes("Think of the second line"), "the prepared hint was lost because the tutor had just been here");
});
test("a new part: its board, and nothing twice", async (t) => {
  const file = t.put("l/lesson.txt", TWO); await t.begin(file); await t.sees("Question A?"); await t.listen(); writeFileSync(file, TWO.replace("A: Second line.", "A: Second line.\nA: One more line in the middle.")); await t.write("ay"); await t.press("Check my answer"); await t.pipe("It rises from $8 to $10, so $x^2$ is four.", "respond", (await t.next("answer")).id, "--verdict", "right", "--say", "-"); await t.sees("from $8 to $10");
  await t.press("Continue"); await t.sees("Question B?"); await t.press("Give me a hint"); await t.cli("respond", (await t.next("answer")).id, "--say", "Look back."); await t.press("Show me"); const s = await t.next("shown"), part = t.put("l/part.txt", '@ page "New story"\n@ axes g 80 160 600 440\n@ curve n "x" on=g label=new\nA: Here is a new market.\n? z type concept=three "Question Z?"\n= REF-Z.\n'); t.ok((await t.cli("check", file, "--then", part)).ok, "the part does not check");
  const r = await t.cli("respond", s.id, "--say", "One more like it.", "--then", part); t.ok(/added/.test(r.note), "the tutor is not told the part was added: " + JSON.stringify(r)); await t.press("Continue"); await t.sees("Question Z?"); const on = await words(t); t.ok(on.includes("New story") && on.includes("new"), "the new part came without its board: " + on); t.ok((await t.p.locator("#lines .l.ask").count()) === 3, "a question was added twice"); t.ok((await t.cli("check", file)).ok, "the joined file does not check");
});
test("a reply is tried out where it will be seen", async (t) => {
  const file = t.put("l/lesson.txt", DRAW); await t.begin(file); await t.listen(); await t.sees("Draw the gap"); const poke = t.put("l/r.txt", "A: Here.\n@ circle e\n"), over = t.put("l/s.txt", 'A: Here.\n@ text w "right across it" 3 11 on=g\n'); await t.line([260, 490], [500, 490]); await t.press("Check my answer"); const a = await t.next("answer");
  t.ok(/not on the board/.test(await t.cli("look", poke, "--on", a.id).then(JSON.stringify, (e) => e.message)), "a first reply may point at an answer they have not seen"); const s = await t.cli("look", over, "--on", a.id); t.ok(s.warnings.some((w) => w.includes("a line runs through")), "a label across a line was not reported: " + JSON.stringify(s.warnings)); await t.cli("respond", a.id, "--verdict", "wrong", "--say", "Not yet."); await t.sees("Try once more");
  await t.press("Check my answer"); const b = await t.next("answer"), r = await t.cli("look", poke, "--on", b.id); t.ok(r.boards.length === 1 && !r.problems.length && r.boards[0] !== s.boards[0], "a reply that points at the answer could not be tried out: " + JSON.stringify(r)); if (shots) cpSync(r.boards[0], join(shots, "look-second.png"));
  t.put("l/fixes/a-hint.txt", "A: Look.\n@ image m mpa 80 300 300\n"); const c = await t.cli("check", file).then(JSON.stringify, (e) => e.message); t.ok(/a-hint.txt.*no image/.test(c), "a missing picture in a fix was not reported");
});
test("one voice at a time, and one lesson by any path", async (t) => {
  const file = t.put("l/lesson.txt", "# Rent | A cap | course=econ\nA: One.\nA: Two.\nA: Three.\n? a type concept=one \"Question A?\"\n= REF-A.\n"), voice = (f, from, says) => { const d = join(t.dir, f); mkdirSync(d); writeFileSync(join(d, "lines.json"), JSON.stringify(Object.fromEntries(says.map((s, i) => { cpSync(join(MP3, `00${from + i}.mp3`), join(d, `00${i + 1}.mp3`)); return [`00${i + 1}.mp3`, ["x", s]]; })))); };
  voice("l/lesson.audio", 1, ["One.", "Two.", "Three."]); const fix = t.put("l/reply.txt", "A: The spoken reply.\n"); voice("l/reply.audio", 4, ["The spoken reply."]); await t.p.addInitScript(() => { localStorage.setItem("learnly:rate", "1"); window.on = new Set(); window.most = 0; const pl = HTMLMediaElement.prototype.play, pa = HTMLMediaElement.prototype.pause; HTMLMediaElement.prototype.play = function () { window.on.add(this); window.most = Math.max(window.most, window.on.size); this.addEventListener("ended", () => window.on.delete(this)); return pl.call(this); }; HTMLMediaElement.prototype.pause = function () { window.on.delete(this); return pa.call(this); }; });
  await t.listen().catch(() => {}); await t.begin(file); await t.listen(); await t.p.waitForTimeout(500); await t.p.click("#raise"); await t.write("why?"); await t.press("Ask"); const q = await t.next("question"); await t.cli("respond", q.id, "--say", "Because.", "--fix", fix); await t.sees("Because."); await t.p.waitForFunction(() => window.on.size === 1); await t.press("Keep going"); await t.p.waitForTimeout(700); t.ok((await t.p.evaluate(() => window.most)) === 1, "two voices spoke at once");
  if (process.platform !== "win32") { symlinkSync(join(t.dir, "l"), join(t.dir, "link")); const e = await t.cli("wait", join(t.dir, "link/lesson.txt"), "--seconds", "1"); t.ok(e.event === "still watching", "the same lesson by another path is a different lesson"); } t.ok(/not open/.test(await t.cli("wait", join(t.dir, "l/leson.txt")).then(JSON.stringify, (e) => e.message)), "a mistyped name was not reported");
});

const wanted = tests.filter(([n]) => !only || n.includes(only)), results = [], left = [...wanted];
const workers = Number(process.env.LEARNLY_TEST_WORKERS ?? availableParallelism() * 2);
if (!Number.isSafeInteger(workers) || workers < 1) throw new Error("LEARNLY_TEST_WORKERS must be a positive integer");
await Promise.all(Array.from({ length: Math.min(workers, wanted.length) }, async () => { for (let x; (x = left.shift());) results.push(await run(...x)); })); // no more at once than this computer can play
await browser.close(); process.exit(results.every(Boolean) ? 0 : 1);
