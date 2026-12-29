// Builds the website into _site: this folder, plus the example lesson in the real player. node site/build.mjs
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { example as handoffExample } from "../skills/learnly/scripts/handoff.mjs";
import { parse } from "../skills/learnly/scripts/format.mjs";
import { bundle } from "./bundle.mjs";

const site = dirname(fileURLToPath(import.meta.url)), skill = join(site, "../skills/learnly"), out = join(site, "../_site"), demo = join(out, "demo");
const example = join(skill, "examples/linking-tables");
rmSync(out, { recursive: true, force: true });
cpSync(site, out, { recursive: true, filter: (f) => !basename(f).startsWith(".") && !f.endsWith(".mjs") });
mkdirSync(join(demo, "audio"), { recursive: true });

const { lesson, problems } = parse(readFileSync(join(example, "lesson.txt"), "utf8"));
if (problems.length) throw new Error(problems.join("\n"));
const recordings = new Map();
const lines = lesson.steps.filter(s => s.type !== "ask").map(s => s.n);
recordings.set("lesson", lines);
for (const n of lines) {
  const f = String(n).padStart(3, "0") + ".mp3";
  cpSync(join(example, "lesson.audio", f), join(demo, "audio", f));
}
cpSync(join(skill, "scripts/format.mjs"), join(demo, "format.mjs"));
/** A prepared hint or answer, with its recordings. */
const fix = (ask, kind) => {
  const from = join(example, "fixes", `${ask.id}-${kind}`), ids = [...ask.ids, ...ask.refBoard.map((c) => c.id).filter(Boolean)];
  const result = parse(readFileSync(from + ".txt", "utf8"), { fix: true, ids, graphs: ask.graphs });
  if (result.problems.length) throw new Error(result.problems.join("\n"));
  recordings.set(`fixes/${ask.id}-${kind}`, result.lesson.steps.map(s => s.n));
  return result.lesson.steps.map((s) => {
    const name = String(s.n).padStart(3, "0") + ".mp3", as = `audio/${ask.id}-${kind}-${name}`;
    cpSync(join(from + ".audio", name), join(demo, as));
    return { ...s, audio: as };
  });
};
const answers = Object.fromEntries(lesson.steps.filter((s) => s.type === "ask").map((s) => [s.id, { ref: s.ref, board: s.refBoard, hint: fix(s, "hint"), steps: fix(s, "answer") }]));
const steps = lesson.steps.map((s) => (s.type === "ask" ? { type: "ask", id: s.id, kind: s.kind, prompt: s.prompt } : { ...s, audio: `audio/${String(s.n).padStart(3, "0")}.mp3` }));

// With no agent here, the player lets visitors compare their answer themselves.
const script = `<script defer src="../demo-next.js"></script>
<script>
{
  const lesson = ${JSON.stringify({ id: "demo", title: lesson.title, summary: lesson.summary, course: "Example lesson", steps, images: {} }).replaceAll("<", "\\u003c")};
  const answers = ${JSON.stringify(answers).replaceAll("<", "\\u003c")};
  const assisted = new Set();
  window.learnlyDemo = async (path, body) => {
    if (path.startsWith("lesson")) return lesson;
    if (path === "answer") {
      if (body.hints || body.sure === "guess") assisted.add(body.q);
      else assisted.delete(body.q);
      return { answer: body.q, agent: false, prepared: body.hint ? answers[body.q].hint : [] };
    }
    if (path === "show") return answers[body.q];
    if (path === "reveal") return answers[body.answer];
    if (path === "self") return { outcome: { right: assisted.has(body.answer) ? "shaky" : "right", partly: "shaky" }[body.got] || "missed" };
    return {};
  };
  addEventListener("DOMContentLoaded", () => { const home = document.getElementById("home"); home.href = "../"; home.textContent = "Back to Learnly"; });
}
</script>
`;
const page = readFileSync(join(skill, "player/index.html"), "utf8");
writeFileSync(join(demo, "index.html"), page.replace("<title>Learnly</title>", "<title>Example lesson | Learnly</title>").replace('<script type="importmap">', () => script + '<script type="importmap">'));
writeFileSync(join(out, "handoff.example.json"), JSON.stringify(handoffExample(), null, 2) + "\n");
bundle(skill, out, recordings);
console.log("Built _site");
