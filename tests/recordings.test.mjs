import { playerAddress } from "./private-player.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync, statSync, truncateSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const skill = fileURLToPath(new URL("../skills/learnly/", import.meta.url));
const sample = join(skill, "examples/linking-tables");

function profile(t) {
  const home = mkdtempSync(join(tmpdir(), "learnly-recordings-")), file = join(home, "lesson.txt");
  const env = { ...process.env, LEARNLY_HOME: home, LEARNLY_NO_BROWSER: "1" };
  const cli = (...args) => JSON.parse(execFileSync(process.execPath, [join(skill, "scripts/learnly.mjs"), ...args], { env }));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  return { home, file, cli };
}

test("check counts intact recordings and identifies broken lesson and fix files without changing them", (t) => {
  const { home, file, cli } = profile(t);
  cpSync(sample, home, { recursive: true });
  const clean = cli("check", file);
  assert.equal(clean.voice, "19 of 19 lines recorded, and 6 of 6 in fixes");
  assert.deepEqual(clean.warnings, []);

  truncateSync(join(home, "lesson.audio/001.mp3"), 0);
  writeFileSync(join(home, "lesson.audio/002.mp3"), "Not an MP3");
  truncateSync(join(home, "lesson.audio/003.mp3"), 8000); // intact first frame, short of the length in its Xing header
  truncateSync(join(home, "fixes/both-hint.audio/002.mp3"), 80);
  const checked = cli("check", file);
  assert.equal(checked.ok, true);
  assert.equal(checked.voice, "16 of 19 lines recorded, and 5 of 6 in fixes");
  assert.deepEqual(checked.warnings.sort(), [
    "fixes/both-hint.audio/002.mp3 looks truncated. Replace or re-record it.",
    "lesson.audio/001.mp3 is empty. Replace or re-record it.",
    "lesson.audio/002.mp3 has no valid MP3 header. Replace or re-record it.",
    "lesson.audio/003.mp3 looks truncated. Replace or re-record it.",
  ]);
  assert.equal(statSync(join(home, "lesson.audio/003.mp3")).size, 8000);
});

test("silent exams and lessons without any recordings remain valid", (t) => {
  const { file, cli } = profile(t);
  for (const mode of ["exam", "lesson"]) {
    writeFileSync(file, `# Rent | A cap | course=econ mode=${mode}\nA: Think about rent.\n? one type concept=cap points=4 "Cap?"\n= Five.\n`);
    const checked = cli("check", file);
    assert.equal(checked.ok, true);
    assert.deepEqual(checked.warnings, []);
    assert.equal(checked.voice, mode === "exam" ? "an exam is read, so it needs no voices" : "0 of 1 lines recorded");
  }
});

test("the player keeps captions and good audio in a damaged lesson and hint, then notices a replacement", async (t) => {
  const { home, file, cli } = profile(t);
  cpSync(sample, home, { recursive: true });
  const first = join(home, "lesson.audio/001.mp3"), original = readFileSync(first);
  truncateSync(first, 64);
  truncateSync(join(home, "fixes/both-hint.audio/002.mp3"), 0);
  const url = new URL(playerAddress(home, cli("open", file))), id = url.searchParams.get("lesson");
  try {
    const voice = () => fetch(new URL(`voice?id=${id}&n=1`, url)).then((r) => r.json());
    const lesson = await fetch(new URL(`lesson?id=${id}`, url)).then((r) => r.json());
    assert.equal(lesson.voice.recorded, 18);
    assert.match(lesson.steps[0].text, /front desk/);
    assert.equal(lesson.steps[0].audio, undefined);
    assert.ok(lesson.steps[1].audio);
    assert.equal((await voice()).audio, undefined);
    assert.equal((await fetch(new URL(`file/${id}/audio/001.mp3`, url))).status, 404);
    const { prepared } = await fetch(new URL("answer", url), {
      method: "POST", body: JSON.stringify({ id, q: "both", hint: true }),
    }).then((r) => r.json());
    assert.match(prepared[0].audio, /^data:audio\/mpeg;base64,/);
    assert.match(prepared[1].text, /turn around/);
    assert.equal(prepared[1].audio, undefined);

    // Other encoders can put an ID3v2 tag before the first frame. Size 130 in seven-bit bytes.
    const tag = Buffer.concat([Buffer.from("ID3"), Buffer.from([4, 0, 0, 0, 0, 1, 2]), Buffer.alloc(130)]);
    writeFileSync(first, Buffer.concat([tag, original]));
    const ready = await voice();
    assert.equal(ready.recorded, 19);
    assert.equal(ready.audio, `file/${id}/audio/001.mp3`);
  } finally { cli("stop"); }
});
