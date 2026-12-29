import { test } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { summarize, example } from "../skills/learnly/scripts/handoff.mjs";

const day = (d) => new Date(2026, 4, d, 12).getTime();
const concept = (name, due, outcome, fields = {}) => ({
  course: "econ", concept: name, due, log: [{ outcome, ...fields }],
});

test("transfer is scoped to one course and excludes student work, paths, timestamps and prior mistakes", () => {
  const history = {
    "econ/elasticity": concept("elasticity", day(4), "shaky", {
      helped: true, wrote: "PRIVATE", wantedHelpWith: "PRIVATE", answer: "PRIVATE", picture: "/PRIVATE/stroke.png",
      prompt: "PRIVATE", mistake: "PRIVATE", lesson: "PRIVATE", at: "PRIVATE",
    }),
    "other/PRIVATE": { ...concept("PRIVATE", day(1), "missed"), course: "other" },
    "econ/price": concept("price", day(8), "right"),
  };
  const result = summarize(history, "econ", day(4));
  assert.doesNotMatch(JSON.stringify(result), /PRIVATE/);
  assert.equal(result.dueCount, 1);
  assert.equal(result.nextDate, "2026-05-08");
  assert.deepEqual(result.review, [{ concept: "elasticity", due: "2026-05-04", dueToday: true, outcome: "shaky", reason: "hint" }]);
  assert.equal(result.counts.right, 1);
});

test("no records, nothing due, and missing evidence stay distinct", () => {
  assert.equal(summarize({}, "econ").status, "no-history");
  const scheduled = summarize({ "econ/p": concept("p", day(7), "skipped") }, "econ", day(1));
  assert.equal(scheduled.status, "scheduled");
  assert.deepEqual(scheduled.review, []);
  assert.equal(scheduled.nextDate, "2026-05-07");
  assert.equal(scheduled.counts.missed, 0);
  assert.throws(() => summarize({ "econ/x": concept("x", day(1), "unknown") }, "econ"), /Unknown/);
  assert.throws(() => summarize({ "econ/x": concept("x", null, "right") }, "econ"), /date/);
});

test("due priorities prefer missed work and preserve the true size of a long queue", () => {
  const history = Object.fromEntries(Array.from({ length: 12 }, (_, i) => ["econ/q" + i, concept("q" + i, day(2), "right")]));
  history["econ/q8"].log.push({ outcome: "missed" });
  history["econ/q1"].log.push({ outcome: "right", sure: "guess" });
  history["econ/q3"].log.push({ outcome: "skipped" });
  const summary = summarize(history, "econ", day(2) - 1000);
  assert.equal(summary.review.length, 8);
  assert.equal(summary.dueCount, 12);
  assert.deepEqual(summary.review.slice(0, 3).map(i => i.reason), ["missed", "guess", "unattempted"]);
});

test("example is offline and never consults a real profile, corruption fails closed", (t) => {
  const home = mkdtempSync(join(tmpdir(), "learnly handoff "));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const cli = (...args) => spawnSync(process.execPath, ["skills/learnly/scripts/learnly.mjs", "handoff", ...args],
    { env: { ...process.env, LEARNLY_HOME: home }, encoding: "utf8" });
  assert.equal(JSON.parse(cli("econ").stdout).status, "no-history");
  const file = join(home, "history.json");
  writeFileSync(file, "{PRIVATE");
  for (const args of [[], ["econ"], ["--all"], ["econ", "other"], ["--example", "math"]]) {
    const p = cli(...args);
    assert.equal(p.status, 1);
    assert.equal(p.stdout, "");
    assert.doesNotMatch(p.stderr, /PRIVATE/);
  }
  assert.deepEqual(JSON.parse(cli("--example").stdout), example());
  assert.equal(example().review[0].concept, "many-to-many");
  assert.equal(readFileSync(file, "utf8"), "{PRIVATE");
  assert.deepEqual(readdirSync(home), ["history.json"]);
});
