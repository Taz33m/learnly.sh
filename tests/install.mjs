// Exercise the same CLI, subpath and archive as the public install, in a throwaway project.
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const run = promisify(execFile);
const project = mkdtempSync(join(tmpdir(), "learnly-install-"));
const installer = fileURLToPath(import.meta.resolve("skills/bin/cli.mjs"));
const env = { ...process.env, HOME: project, USERPROFILE: project, DISABLE_TELEMETRY: "1" };
const name = "whiteboard-tutor", prefix = "/learnly.sh/.well-known/agent-skills/";
const installed = join(project, ".agents/skills", name);
const add = (url, ...args) => run(process.execPath, [installer, "add", url, ...args], { cwd: project, env, timeout: 30000 });
const read = path => readFileSync(new URL("../" + path, import.meta.url));
let server;
try {
  await import("../site/build.mjs");
  const index = read("_site/.well-known/agent-skills/index.json");
  const zip = read("_site/.well-known/agent-skills/" + name + ".zip");
  const [entry] = JSON.parse(index).skills;
  assert.equal(entry.digest, "sha256:" + createHash("sha256").update(zip).digest("hex"));
  assert.equal(read("skill.sha256").toString().trim(), entry.digest.slice(7) + "  " + name + ".zip",
    "Review skill changes and update skill.sha256 before publishing");
  let url = process.env.LEARNLY_SITE;
  if (!url) {
    let corrupt = true;
    server = createServer((req, res) => {
      if (req.url === prefix + "index.json") return res.end(index);
      if (req.url === prefix + entry.url) return res.end(corrupt ? zip.subarray(0, -1) : zip);
      res.writeHead(404).end();
    });
    await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
    url = "http://127.0.0.1:" + server.address().port + "/learnly.sh/";
    await assert.rejects(add(url, "-a", "codex", "-y"), error =>
      /SKILLS_WELLKNOWN_DIGEST_MISMATCH/.test(error.stderr + error.stdout));
    assert.ok(!existsSync(installed));
    console.log("PASS CLI rejected a truncated ZIP before installation");
    corrupt = false;
  }
  assert.match((await add(url, "--list")).stdout, /whiteboard-tutor/);
  await add(url, "-a", "codex", "claude-code", "-y");
  const lock = JSON.parse(readFileSync(join(project, "skills-lock.json"))).skills[name];
  assert.equal(lock.sourceType, "well-known");
  assert.equal(lock.wellKnownDigest, entry.digest);
  assert.equal(realpathSync(join(project, ".claude/skills", name)), realpathSync(installed));

  const { stdout } = await run("git", ["ls-files", "-z", "skills/learnly/"], { cwd: new URL("../", import.meta.url) });
  const paths = stdout.split("\0").filter(Boolean);
  assert.ok(paths.includes("skills/learnly/SKILL.md"));
  const files = readdirSync(installed, { recursive: true, withFileTypes: true }).filter(f => !f.isDirectory());
  assert.equal(files.length, paths.length + 1);
  for (const path of [...paths, "LICENSE"]) {
    let bytes = read(path);
    if (path.endsWith("/SKILL.md")) bytes = Buffer.from(bytes.toString().replace("name: learnly", "name: " + name));
    assert.ok(bytes.equals(readFileSync(join(installed, path.replace(/^skills\/learnly\//, "")))), path);
  }
  console.log("PASS Codex and Claude Code share", paths.length, "matching files plus LICENSE,", entry.digest);
  const lesson = async (...args) => JSON.parse((await run(process.execPath, ["scripts/learnly.mjs", ...args], { cwd: installed, env })).stdout);
  const check = await lesson("check", "examples/linking-tables/lesson.txt");
  assert.deepEqual([check.ok, check.questions, check.fixes, check.warnings], [true, 2, 4, []]);
  assert.equal(check.voice, "19 of 19 lines recorded, and 6 of 6 in fixes");
  assert.equal((await lesson("handoff", "--example")).review[0].concept, "many-to-many");
  assert.deepEqual((await lesson("progress", "databases")).skills, []);
  console.log("PASS installed example, progress and review handoff");
  const smoke = fileURLToPath(new URL("smoke.mjs", import.meta.url));
  const result = await run(process.execPath, [smoke], { env: { ...process.env, LEARNLY_SKILL_DIR: installed } });
  console.log(result.stdout.trim());
} finally {
  server?.close();
  rmSync(project, { recursive: true, force: true });
}
