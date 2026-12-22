#!/usr/bin/env node
// Learnly: check lessons, play them, and pass answers between the student and their agent. No dependencies.
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { randomBytes, createHash } from "node:crypto";
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, renameSync, rmSync, realpathSync, statSync, mkdtempSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { basename, dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "./format.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const HOME = process.env.LEARNLY_HOME || join(homedir(), ".learnly");
const STATE = join(HOME, "server.json");
const DAY = 86400000;
const VERSION = ["learnly.mjs", "format.mjs"].map((f) => statSync(join(HERE, f)).mtimeMs).join(); // a running player from before an update gets replaced
const TYPES = { ".html": "text/html; charset=utf-8", ".mjs": "text/javascript", ".mp3": "audio/mpeg", ".wav": "audio/wav", ".m4a": "audio/mp4", ".ogg": "audio/ogg",
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".svg": "image/svg+xml" };

const load = (name, empty) => { try { return JSON.parse(readFileSync(join(HOME, name), "utf8")); } catch { return empty; } };
const save = (name, data) => {
  mkdirSync(HOME, { recursive: true });
  const tmp = join(HOME, `.${name}.tmp`);
  writeFileSync(tmp, JSON.stringify(data, null, 1));
  renameSync(tmp, join(HOME, name));
};
const files = (dir) => { try { return readdirSync(dir); } catch { return []; } };
const stem = (f) => f.slice(0, -extname(f).length);
const out = (x) => console.log(JSON.stringify(x, null, 2));
const fail = (msg) => { console.error(msg); process.exit(1); };

// "lesson.txt" keeps its recordings in "lesson.audio", one numbered file per spoken line
const audioDir = (file) => join(dirname(file), stem(basename(file)) + ".audio");
const recordings = (file) => Object.fromEntries(files(audioDir(file)).filter((f) => /^\d+\.(mp3|wav|m4a|ogg)$/i.test(f)).map((f) => [Number(stem(f)), f]));
// Once the answer is drawn, a fix can point at its parts too
const answerIds = (ask) => [...ask.ids, ...ask.refBoard.map((c) => c.id).filter(Boolean)];
function readLesson(path) {
  const file = resolve(path);
  if (!existsSync(file)) throw new Error(`No lesson at ${file}`);
  const dir = dirname(file), images = {}, audio = recordings(file);
  for (const f of files(join(dir, "img"))) images[stem(f)] = f;
  const l = { file, dir, audio, images, ...parse(readFileSync(file, "utf8"), { images: Object.keys(images) }) };
  l.fixes = 0;
  // Prepared fixes: fixes/<question>-<anything>.txt
  for (const f of files(join(dir, "fixes")).filter((f) => f.endsWith(".txt"))) {
    const ask = l.lesson.steps.find((s) => s.type === "ask" && f.startsWith(s.id + "-"));
    if (!ask) { l.problems.push(`fixes/${f}: the name should start with a question id, such as "${l.lesson.steps.find((s) => s.type === "ask")?.id || "id"}-hint.txt"`); continue; }
    l.fixes++;
    for (const p of parse(readFileSync(join(dir, "fixes", f), "utf8"), { fix: true, ids: answerIds(ask), graphs: ask.graphs }).problems) l.problems.push(`fixes/${f}: ${p}`);
  }
  return l;
}
const lessonId = (file) => createHash("sha256").update(resolve(file)).digest("hex").slice(0, 10);

// ---- what the student knows: one entry per idea per course
export function schedule(prev, outcome, now = Date.now()) {
  const before = prev?.days || 0;
  const days = outcome === "right" ? (before ? Math.min(180, Math.round(before * 2.5)) : 4)
    : outcome === "shaky" ? Math.max(2, before) : 1; // shaky: right, but a guess or a second try
  return { days, due: now + days * DAY };
}
function remember({ course, concept, outcome, mistake, prompt, lesson }) {
  const h = load("history.json", {}), key = `${course}/${concept}`, prev = h[key];
  const log = [...(prev?.log || []), { at: new Date().toISOString(), outcome, mistake, prompt, lesson }].slice(-50);
  h[key] = { course, concept, ...schedule(prev, outcome), log };
  save("history.json", h);
}
function dueList(course) {
  return Object.values(load("history.json", {})).filter((x) => x.due <= Date.now() && (!course || x.course === course)).sort((a, b) => a.due - b.due)
    .map((x) => ({ course: x.course, concept: x.concept, lastOutcome: x.log.at(-1).outcome, lastQuestion: x.log.at(-1).prompt,
      mistakes: [...new Set(x.log.map((l) => l.mistake).filter(Boolean))].slice(-3) }));
}

// ---- local server: the player page on one side, the agent's commands on the other
function serve() {
  const token = randomBytes(12).toString("hex");
  const answers = new Map(), looks = new Map(), queue = [], waiters = new Set();
  let lastSeen = Date.now(), lastWait = 0, lastPage = Date.now();
  const agentHere = () => waiters.size > 0 || Date.now() - lastWait < 20000;
  const push = (event) => { queue.push(event); for (const w of [...waiters]) w(); };
  const find = (id) => { const p = load("library.json", {})[id]?.file; if (!p) throw new Error("That lesson is not open"); return readLesson(p); };
  const question = (id, q) => {
    const l = find(id), step = l.lesson.steps.find((s) => s.type === "ask" && s.id === q);
    if (!step) throw new Error("No such question");
    return { l, step };
  };
  const mark = (id, q, outcome) => { const lib = load("library.json", {}); lib[id].done = { ...lib[id].done, [q]: outcome }; save("library.json", lib); };

  const api = {
    "GET ping": ({ page }) => { if (page) lastPage = Date.now(); return { agent: agentHere(), version: VERSION }; },
    "GET library": () => ({ due: dueList().length, lessons: Object.entries(load("library.json", {})).filter(([, x]) => existsSync(x.file)).reverse()
      .map(([id, x]) => ({ id, title: x.title, course: x.course, left: x.asks.filter((a) => !x.done?.[a] || x.done[a] === "skipped").length })) }),
    "GET lesson": ({ id }) => {
      const l = find(id), done = load("library.json", {})[id].done || {};
      // Answers stay here until the student has tried.
      const steps = l.lesson.steps.map((s) => s.type === "ask" ? { type: "ask", id: s.id, kind: s.kind, prompt: s.prompt, done: done[s.id] } : { ...s, audio: l.audio[s.n] && `file/${id}/audio/${l.audio[s.n]}` });
      return { id, title: l.lesson.title, summary: l.lesson.summary, course: l.lesson.course, steps, images: l.images };
    },
    "POST answer": ({ id, q, text, sure, png, ink, attempt }) => {
      const { l, step } = question(id, q), key = randomBytes(5).toString("hex");
      let board;
      if (png) { mkdirSync(join(HOME, "answers"), { recursive: true }); board = join(HOME, "answers", `${key}.png`); writeFileSync(board, Buffer.from(png.split(",")[1], "base64")); }
      const before = [...answers.values()].filter((a) => a.id === id && a.q === q).at(-1);
      answers.set(key, { id, q, sure, attempt, step, ink, course: l.lesson.course });
      const agent = agentHere();
      push({ event: "answer", answer: key, attempt, question: step.prompt, concept: step.concept, kind: step.kind, studentWrote: text || "", howSure: sure, boardPicture: board,
        sameDrawingAsLastTry: before && step.kind === "draw" ? before.ink === ink : undefined,
        correctAnswer: step.ref, likelyMistakes: step.mistakes, onTheBoard: step.ids });
      return { answer: key, agent };
    },
    "GET reply": ({ answer }) => { const a = answers.get(answer); if (a?.reply) a.seen = true; return a ? { taken: !!a.taken, reply: a.reply } : { gone: true }; },
    "POST reveal": ({ answer }) => { const a = answers.get(answer); a.revealed = true; const i = queue.findIndex((e) => e.answer === answer); if (i >= 0) queue.splice(i, 1);
      return { ref: a.step.ref, board: a.step.refBoard }; },
    "POST self": ({ answer, got }) => { const a = answers.get(answer), outcome = !got ? "missed" : a.sure === "guess" || a.attempt > 1 ? "shaky" : "right";
      remember({ course: a.course, concept: a.step.concept, outcome, prompt: a.step.prompt, lesson: a.id }); mark(a.id, a.q, outcome); return { outcome }; },
    // For the agent to see its own boards: every page, drawn answer and fix
    "GET drafts": ({ id }) => {
      const l = find(id);
      return Object.fromEntries(l.lesson.steps.filter((s) => s.type === "ask").map((s) => [s.id, { answer: s.refBoard,
        fixes: files(join(l.dir, "fixes")).filter((f) => f.endsWith(".txt") && f.startsWith(s.id + "-")).map((f) => ({ name: stem(f),
          steps: parse(readFileSync(join(l.dir, "fixes", f), "utf8"), { fix: true, ids: answerIds(s), graphs: s.graphs }).lesson.steps })) }]));
    },
    "POST looked": ({ id, sheets, problems }) => {
      const dir = join(HOME, "look", id);
      rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
      looks.set(id, { boards: sheets.map((s, k) => { const f = join(dir, `boards-${k + 1}.png`); writeFileSync(f, Buffer.from(s.split(",")[1], "base64")); return f; }), problems });
      return {};
    },
    "GET looked": async ({ id, fresh }) => { if (fresh) looks.delete(id); for (let t = 0; !fresh && !looks.has(id) && t < 200; t++) await new Promise((r) => setTimeout(r, 100)); return looks.get(id) || { waiting: true }; },
    "POST skip": ({ id, q }) => { const { l, step } = question(id, q); remember({ course: l.lesson.course, concept: step.concept, outcome: "skipped", prompt: step.prompt, lesson: id }); mark(id, q, "skipped"); return {}; },
    "POST finished": ({ id }) => { const x = load("library.json", {})[id]; push({ event: "finished", lesson: x.title, results: x.done || {}, unanswered: x.asks.filter((a) => !x.done?.[a] || x.done[a] === "skipped") }); return {}; },
    // From the agent's commands
    "POST open": ({ file }) => {
      const l = readLesson(file), id = lessonId(file), lib = load("library.json", {}), old = lib[id];
      delete lib[id];
      lastPage = Date.now();
      lib[id] = { file: l.file, title: l.lesson.title, course: l.lesson.course, asks: l.lesson.steps.filter((s) => s.type === "ask").map((s) => s.id), done: old?.done };
      save("library.json", lib);
      return { id };
    },
    "GET wait": ({ seconds }, req) => new Promise((done) => {
      let timer;
      const finish = () => { clearTimeout(timer); waiters.delete(finish); lastWait = Date.now();
        const e = queue.shift(); if (e?.answer) answers.get(e.answer).taken = true; done(e || { event: Date.now() - lastPage > 100000 ? "closed" : "still watching" }); };
      if (queue.length) return finish();
      waiters.add(finish);
      timer = setTimeout(finish, Math.min(600, Number(seconds) || 45) * 1000);
      req.on("close", () => { clearTimeout(timer); waiters.delete(finish); });
    }),
    "POST respond": async ({ answer, verdict, say, mistake, fix: fixFile }) => {
      const a = answers.get(answer);
      if (!a) throw new Error(`No answer "${answer}" is waiting`);
      if (a.revealed) return { delivered: false, note: "The student already moved on and checked it themselves." };
      const showAnswer = verdict === "wrong" && a.attempt > 1;
      let steps = [];
      if (fixFile) {
        const heard = recordings(fixFile);
        const f = parse(readFileSync(fixFile, "utf8"), { fix: true, ids: showAnswer ? answerIds(a.step) : a.step.ids, graphs: a.step.graphs });
        if (f.problems.length) throw new Error("Fix not sent:\n" + f.problems.join("\n"));
        steps = f.lesson.steps.map((s) => heard[s.n] ? { ...s, audio: `data:${TYPES[extname(heard[s.n]).toLowerCase()]};base64,${readFileSync(join(audioDir(fixFile), heard[s.n])).toString("base64")}` } : s);
      }
      if (verdict !== "unclear") {
        const outcome = verdict !== "right" ? "missed" : a.sure === "guess" || a.attempt > 1 ? "shaky" : "right";
        remember({ course: a.course, concept: a.step.concept, outcome, mistake, prompt: a.step.prompt, lesson: a.id });
        mark(a.id, a.q, outcome);
      }
      a.reply = { verdict, say, steps, board: showAnswer ? a.step.refBoard : [] };
      for (let t = 0; t < 30 && !a.seen; t++) await new Promise((r) => setTimeout(r, 100)); // the page looks every second
      return a.seen ? { delivered: true } : { delivered: false, note: "Saved, but the student has left that question, so they have not seen this. Tell them in chat if it matters." };
    },
  };

  const server = createServer(async (req, res) => {
    const send = (code, type, body) => { res.writeHead(code, { "content-type": type, "cache-control": "no-store", "referrer-policy": "no-referrer" }); res.end(body); };
    try {
      const url = new URL(req.url, "http://127.0.0.1"), [, key, ...rest] = url.pathname.split("/").map(decodeURIComponent);
      if (key !== token || req.headers.host !== `127.0.0.1:${server.address().port}`) return send(404, "text/plain", "Not found");
      lastSeen = Date.now();
      if (rest[0] === "") return send(200, TYPES[".html"], readFileSync(join(HERE, "../player/index.html")));
      if (rest[0] === "format.mjs") return send(200, TYPES[".mjs"], readFileSync(join(HERE, "format.mjs")));
      if (rest[0] === "file") {
        const [, id, kind, name] = rest, l = find(id);
        if (!["img", "audio"].includes(kind) || !TYPES[extname(name).toLowerCase()]) return send(404, "text/plain", "Not found");
        return send(200, TYPES[extname(name).toLowerCase()], readFileSync(join(kind === "img" ? join(l.dir, "img") : audioDir(l.file), basename(name))));
      }
      const handler = api[`${req.method} ${rest[0]}`];
      if (!handler) return send(404, "text/plain", "Not found");
      let args = Object.fromEntries(url.searchParams);
      if (req.method === "POST") { const chunks = []; for await (const c of req) chunks.push(c); args = JSON.parse(Buffer.concat(chunks).toString() || "{}"); }
      send(200, "application/json", JSON.stringify(await handler(args, req)));
    } catch (e) { send(400, "application/json", JSON.stringify({ error: e.message })); }
  });
  server.listen(0, "127.0.0.1", () => save("server.json", { url: `http://127.0.0.1:${server.address().port}/${token}/`, pid: process.pid }));
  setInterval(() => { if (!waiters.size && Date.now() - lastSeen > 30 * 60000) { rmSync(STATE, { force: true }); process.exit(0); } }, 60000);
}

// ---- commands
async function call(path, body) {
  const s = load("server.json", null);
  if (!s) throw new Error("NOT_RUNNING");
  let r;
  try { r = await fetch(s.url + path, body ? { method: "POST", body: JSON.stringify(body) } : {}); } catch { throw new Error("NOT_RUNNING"); }
  if (r.status === 404) throw new Error("NOT_RUNNING");
  const data = await r.json();
  if (data.error) throw new Error(data.error);
  return data;
}
async function ensureServer() {
  try {
    if ((await call("ping")).version === VERSION) return;
    process.kill(load("server.json").pid);
  } catch {}
  rmSync(STATE, { force: true });
  mkdirSync(HOME, { recursive: true });
  spawn(process.execPath, [fileURLToPath(import.meta.url), "serve"], { detached: true, stdio: "ignore", env: process.env }).unref();
  for (let i = 0; i < 50; i++) { await new Promise((r) => setTimeout(r, 100)); try { await call("ping"); return; } catch {} }
  throw new Error("The player could not start. If this agent runs commands in a sandbox, ask for permission to use a local network port.");
}
function showInBrowser(url) {
  if (process.env.LEARNLY_NO_BROWSER) return;
  const [cmd, args] = process.platform === "darwin" ? ["open", [url]] : process.platform === "win32" ? ["rundll32", ["url.dll,FileProtocolHandler", url]] : ["xdg-open", [url]];
  spawn(cmd, args, { detached: true, stdio: "ignore" }).on("error", () => {}).unref();
}
function findBrowser() {
  if (process.env.LEARNLY_BROWSER) return process.env.LEARNLY_BROWSER;
  const names = ["google-chrome", "google-chrome-stable", "chromium", "chromium-browser", "microsoft-edge", "brave-browser"];
  const apps = process.platform === "darwin" ? ["Google Chrome", "Microsoft Edge", "Brave Browser", "Chromium"].map((a) => `/Applications/${a}.app/Contents/MacOS/${a}`)
    : process.platform === "win32" ? [process.env.ProgramFiles, process.env["ProgramFiles(x86)"], process.env.LOCALAPPDATA].filter(Boolean).flatMap((d) => [join(d, "Google/Chrome/Application/chrome.exe"), join(d, "Microsoft/Edge/Application/msedge.exe")])
    : (process.env.PATH || "").split(":").flatMap((d) => names.map((n) => join(d, n)));
  return apps.find((p) => existsSync(p));
}
// Draw every board out of sight and save pictures. This page never makes a sound.
async function look(file) {
  await ensureServer();
  const { id } = await call("open", { file }), url = `${load("server.json").url}?lesson=${id}&look=1`, browser = findBrowser();
  await call(`looked?id=${id}&fresh=1`);
  if (!browser) return { next: "No Chrome, Edge, Brave or Chromium found. Open this page in any browser, then run look again.", url };
  const profile = mkdtempSync(join(tmpdir(), "learnly-look-"));
  const p = spawn(browser, ["--headless=new", "--mute-audio", "--no-first-run", "--window-size=1400,900", `--user-data-dir=${profile}`, url], { stdio: "ignore" });
  try {
    for (let t = 0; t < 3; t++) { const r = await call(`looked?id=${id}`); if (!r.waiting) return r; }
    throw new Error("The boards could not be drawn. The whiteboard needs an internet connection.");
  } finally { const gone = new Promise((r) => p.once("exit", r)); p.kill(); await Promise.race([gone, new Promise((r) => setTimeout(r, 2000))]); try { rmSync(profile, { recursive: true, force: true, maxRetries: 5 }); } catch {} }
}
function options(args) {
  const o = { _: [] };
  for (let i = 0; i < args.length; i++) if (args[i].startsWith("--")) o[args[i].slice(2)] = args[++i]; else o._.push(args[i]);
  return o;
}

const HELP = `learnly check <lesson.txt>     find problems in a lesson
learnly look <lesson.txt>      pictures of every board, drawn answer and fix, to check with your own eyes
learnly open [lesson.txt]      play a lesson, or show every lesson
learnly wait                   the student's next answer (returns within 45 seconds)
learnly respond <answer> --verdict right|wrong|unclear --say "One line" [--mistake "In a few words"] [--fix fix.txt]
learnly due [course]           ideas to review today
learnly stop                   close the player`;

async function main() {
  const [cmd, ...rest] = process.argv.slice(2), o = options(rest);
  if (cmd === "serve") return serve();
  if (cmd === "check" || cmd === "look" || (cmd === "open" && o._[0])) {
    if (!o._[0]) fail(`Which lesson? learnly ${cmd} <lesson.txt>`);
    const l = readLesson(o._[0]);
    if (cmd === "check" || l.problems.length) {
      out({ ok: !l.problems.length, problems: l.problems, warnings: l.warnings, minutesOfTalk: l.lesson.minutes, minutesWithAnswering: Math.round(l.lesson.minutes + 1.5 * l.lesson.steps.filter((s) => s.type === "ask").length), questions: l.lesson.steps.filter((s) => s.type === "ask").length, fixes: l.fixes,
        voice: `${l.lesson.steps.filter((s) => l.audio[s.n]).length} of ${l.lesson.steps.filter((s) => s.type === "say").length} lines recorded` });
      process.exitCode = l.problems.length ? 1 : 0;
      return;
    }
  }
  if (cmd === "look") return out(await look(resolve(o._[0])));
  if (cmd === "open") {
    await ensureServer();
    const id = o._[0] && (await call("open", { file: resolve(o._[0]) })).id, url = load("server.json").url + (id ? `?lesson=${id}` : "");
    showInBrowser(url);
    return out({ url, next: id ? "Run: learnly wait" : undefined });
  }
  if (cmd === "wait") return out(await call(`wait?seconds=${o.seconds || 45}`));
  if (cmd === "respond") {
    if (!o._[0] || !["right", "wrong", "unclear"].includes(o.verdict) || !o.say) fail(HELP);
    return out(await call("respond", { answer: o._[0], verdict: o.verdict, say: o.say, mistake: o.mistake, fix: o.fix && resolve(o.fix) }));
  }
  if (cmd === "due") return out({ due: dueList(o._[0]) });
  if (cmd === "stop") { const s = load("server.json", null); try { await call("ping"); process.kill(s.pid); } catch {} rmSync(STATE, { force: true }); return out({ stopped: true }); }
  console.log(HELP);
}
if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => fail(e.message === "NOT_RUNNING" ? "No lesson is open. Run: learnly open <lesson.txt>" : e.message));
}
