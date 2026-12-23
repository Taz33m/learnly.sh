// voice.py with a stand-in for the voice model: "recordings" are text files, so nothing is downloaded and nothing makes a sound. Needs uv.
import test from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const VOICE = join(dirname(fileURLToPath(import.meta.url)), "../skills/learnly/scripts/voice.py");

test("run again before it is done: the newest run takes over, and every line keeps its own words", async () => {
  const dir = mkdtempSync(join(tmpdir(), "learnly-voice-")), stubs = join(dir, "stubs"), lesson = join(dir, "lesson.txt"), audio = join(dir, "lesson.audio");
  mkdirSync(join(dir, "home/voice-model"), { recursive: true }); mkdirSync(stubs); mkdirSync(join(dir, "fixes"));
  for (const f of ["kokoro-v1.0.onnx", "voices-v1.0.bin"]) writeFileSync(join(dir, "home/voice-model", f), "");
  writeFileSync(join(stubs, "espeakng_loader.py"), 'def get_data_path(): return "x"\n');
  writeFileSync(join(stubs, "soundfile.py"), 'def write(path, audio, rate):\n    open(path, "w", encoding="utf-8").write(audio)\n');
  writeFileSync(join(stubs, "kokoro_onnx.py"), `import time
class EspeakConfig:
    def __init__(self, **k): pass
class Kokoro:
    tokenizer = None
    def __init__(self, *a, **k): pass
    def get_voices(self): return ["am_michael", "af_kore"]
    def create(self, text, **k):
        time.sleep(0.3)
        return text, 1000
`);
  const run = () => new Promise((done, failed) => execFile("uv", ["run", "--no-project", "python", VOICE, lesson], { env: { ...process.env, LEARNLY_HOME: join(dir, "home"), PYTHONPATH: stubs } }, (e, o, se) => (e ? failed(new Error(se || e.message)) : done(o))));
  const lines = ["One.", "Two.", "Four.", "Five.", "Six."], write = () => writeFileSync(lesson, lines.map((l) => `A: ${l}\n`).join(""));
  write(); writeFileSync(join(dir, "fixes/q-hint.txt"), "A: A hint.\n");
  const first = run(); while (!existsSync(join(audio, "002.mp3"))) await new Promise((r) => setTimeout(r, 30));
  lines.splice(2, 0, "Three."); write(); const second = await run();
  assert.match(await first, /newer run/); assert.match(second, /recorded/);
  assert.deepEqual(["001", "002", "003", "004", "005", "006"].map((n) => readFileSync(join(audio, n + ".mp3"), "utf8")), lines);
  assert.deepEqual(Object.values(JSON.parse(readFileSync(join(audio, "lines.json"), "utf8"))).map((x) => x[1]).sort(), [...lines].sort());
  assert.ok(existsSync(join(dir, "fixes/q-hint.audio/001.mp3"))); assert.ok(!existsSync(join(audio, ".recording")) && !existsSync(join(audio, ".run")));
  rmSync(dir, { recursive: true, force: true });
});
