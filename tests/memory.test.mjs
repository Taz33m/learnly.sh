import { playerAddress } from "./private-player.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const CLI = fileURLToPath(new URL("../skills/learnly/scripts/learnly.mjs", import.meta.url));
const exam = `# Midterm | Prices | course=econ mode=exam
A: Two questions.
? one type concept=cap points=4 "Cap?"
= Five.
? two type concept=tax points=2 "Tax?"
= Ten.
`;

// Drive the same local player as the student and tutor, without a browser or a real profile.
function profile(t) {
  const home = mkdtempSync(join(tmpdir(), "learnly-memory-")), file = join(home, "lesson.txt");
  const env = { ...process.env, LEARNLY_HOME: home, LEARNLY_NO_BROWSER: "1", TZ: "America/Los_Angeles" };
  const cli = (...args) => JSON.parse(execFileSync(process.execPath, [CLI, ...args], { env }));
  t.after(() => { try { cli("stop"); } finally { rmSync(home, { recursive: true, force: true }); } });
  const open = (text) => {
    writeFileSync(file, text);
    const url = new URL(playerAddress(home, cli("open", file))), id = url.searchParams.get("lesson");
    return async (path, body) => {
      const r = await fetch(new URL(path, url), body && { method: "POST", body: JSON.stringify({ id, ...body }) });
      const data = await r.json();
      assert.ok(r.ok, data.error);
      return data;
    };
  };
  return { open, cli, home, wait: () => cli("wait", file, "--seconds", "1") };
}

test("a self-check left open while the tutor marks cannot change a grade behind the results page", async (t) => {
  const { open, cli, wait } = profile(t), api = open(exam);
  const { answer } = await api("answer", { q: "one", held: true, text: "five" });
  await api("handin", { answers: [answer], blank: ["two"] });
  await api("reveal", { answer });
  assert.equal(wait().id, answer);
  cli("respond", answer, "--say", "Correct.", "--points", "4");
  assert.equal((await api("self", { answer, got: "wrong" })).outcome, "right");
  const review = () => cli("due", "econ", "--all").due.find((x) => x.concept === "cap").lastTimes;
  assert.deepEqual(review().map((x) => x.outcome), ["right"]);
  assert.deepEqual((await api("marks?answers=" + answer)).marks[0].points, [4, 4]);
  // A tutor can still correct their own mark. The correction replaces the previous attempt.
  assert.equal(cli("respond", answer, "--say", "One missing step.", "--points", "3").score, "3 of 6 points");
  assert.deepEqual(review().map((x) => x.outcome), ["shaky"]);
  const paper = wait();
  assert.equal(paper.leftBlank[0].question, "Tax?");
  assert.equal(paper.marked.length, 1);
  assert.equal(paper.marked[0].points, 3);
});

test("handed in reports the current tutor and student marks even after a restart", async (t) => {
  const { open, cli, wait } = profile(t), api = open(exam);
  const a = await api("answer", { q: "one", held: true, text: "five" });
  const b = await api("answer", { q: "two", held: true, text: "ten?" });
  await api("handin", { answers: [a.answer, b.answer], blank: [], expected: "80%", minutes: 7 });
  const first = wait();
  assert.equal(first.id, a.answer);
  assert.equal(first.onPaper, true);
  assert.equal(first.waitsForHandIn, undefined);
  cli("respond", a.answer, "--say", "Exactly.", "--points", "4");
  await api("reveal", { answer: b.answer });
  await api("self", { answer: b.answer, got: "partly" });
  assert.equal(cli("respond", b.answer, "--say", "No.", "--points", "0").delivered, false);
  cli("stop");
  open(exam);
  const paper = wait();
  assert.equal(paper.event, "handed in");
  assert.equal(paper.score, "5 of 6 points");
  assert.deepEqual(paper.stillToMark, []);
  assert.deepEqual(paper.marked, [
    { question: "one", verdict: "right", points: 4, said: "Exactly." },
    { question: "two", verdict: "partly", points: 1, selfMarked: true },
  ]);
  assert.equal(paper.theyExpected, "80%");
  assert.equal(paper.minutesTaken, 7);
  const next = cli("handoff", "econ");
  assert.deepEqual(next.counts, { right: 1, shaky: 1, missed: 0, skipped: 0 });
  assert.equal(next.status, "scheduled");
  assert.equal(next.dueCount, 0);
  assert.doesNotMatch(JSON.stringify(next), /five|ten\?|Exactly|80%/);
});

test("a paper without points lists only outstanding work after a tutor marks the first answer", async (t) => {
  const { open, cli, wait } = profile(t), api = open(exam.replace(/ points=\d+/g, ""));
  const a = await api("answer", { q: "one", held: true, text: "five" });
  assert.equal(wait().waitsForHandIn, true);
  const b = await api("answer", { q: "two", held: true, text: "ten" });
  await api("handin", { answers: [a.answer, b.answer], blank: [] });
  cli("respond", a.answer, "--say", "Exactly.", "--verdict", "right");
  const pending = wait(), paper = wait();
  assert.equal(pending.id, b.answer);
  assert.equal(paper.score, "1 still to mark");
  assert.deepEqual(paper.stillToMark, [pending]);
  assert.deepEqual(paper.marked, [{ question: "one", verdict: "right", said: "Exactly." }]);
});

test("due counts local practice dates, ignoring skips and UTC midnight", (t) => {
  const { home, cli } = profile(t);
  const log = [
    { at: "2026-01-08T23:59:00Z", outcome: "right" },
    { at: "2026-01-09T00:01:00Z", outcome: "right" },
    { at: "2026-01-10T12:00:00Z", outcome: "skipped" },
  ];
  writeFileSync(join(home, "history.json"), JSON.stringify({ "econ/tax": { course: "econ", concept: "tax", due: 0, log } }));
  assert.equal(cli("due", "econ").due[0].daysPractised, 1);
});

test("an unaided replay does not inherit what the student asked about last time", async (t) => {
  const { open, cli, home } = profile(t), api = open(exam.replace("mode=exam", "mode=review"));
  mkdirSync(join(home, "fixes"));
  writeFileSync(join(home, "fixes/one-hint.txt"), "A: Look one lower.\n");
  const hint = await api("answer", { q: "one", text: "Is it six?", hint: true });
  assert.equal(hint.prepared.length, 1);
  const first = await api("answer", { q: "one", text: "five", hints: 1 });
  await api("reveal", { answer: first.answer });
  await api("self", { answer: first.answer, got: "right" });
  const { answer } = await api("answer", { q: "one", text: "five", hints: 0, sure: "certain" });
  await api("reveal", { answer });
  await api("self", { answer, got: "right" });
  const [last, prior] = cli("due", "econ", "--all").due[0].lastTimes;
  assert.equal(prior.outcome, "shaky");
  assert.equal(prior.helped, true);
  assert.equal(prior.wantedHelpWith, "Is it six?");
  assert.equal(last.outcome, "right");
  assert.equal(last.helped, undefined);
  assert.equal(last.wantedHelpWith, undefined);
});

test("a restart between a hint and an answer preserves the student's original question", async (t) => {
  const { open, cli, home } = profile(t), review = exam.replace("mode=exam", "mode=review");
  mkdirSync(join(home, "fixes"));
  writeFileSync(join(home, "fixes/one-hint.txt"), "A: Look one lower.\n");
  const hint = await open(review)("answer", { q: "one", text: "Is it six?", hint: true });
  assert.equal(hint.prepared.length, 1);
  cli("stop");
  const api = open(review);
  const { answer } = await api("answer", { q: "one", text: "five", hints: 1 });
  await api("reveal", { answer });
  await api("self", { answer, got: "right" });
  const last = cli("due", "econ", "--all").due[0].lastTimes[0];
  assert.equal(last.wantedHelpWith, "Is it six?");
  assert.equal(last.theyWrote, "five");
  assert.equal(last.outcome, "shaky");
});

test("opening a lesson retires previously printed addresses and keeps access local", async t => {
  const { home, cli } = profile(t);
  const legacy = "legacy-test-key";
  writeFileSync(join(home, "address.json"), JSON.stringify({ token: legacy }));
  const file = join(home, "lesson.txt");
  writeFileSync(file, "# Practice | Reading | course=reading\nA: Ready?\n");
  const result = cli("open", file);
  assert.ok(result.lesson && result.next.includes("wait"));
  const url = new URL(playerAddress(home, result));
  assert.ok(!url.pathname.includes(legacy));
  assert.equal((await fetch(new URL("/" + legacy + "/ping", url))).status, 404);
  assert.equal((await fetch(new URL("ping", url))).status, 200);
  playerAddress(home, cli("open"));
  assert.equal(cli("open", file, "--later").ready, true);
});

test("independent evidence crosses sessions, withheld marks stay private and corrections replay", async t => {
  const { open, cli, home } = profile(t);
  const paper = exam.replace("concept=tax", "concept=cap");
  const api = open(paper);
  const progress = () => cli("progress", "econ").skills;
  const submit = async q => (await api("answer", { q, held: true, attempt: 1, text: "PRIVATE" })).answer;
  const one = await submit("one"), two = await submit("two");
  const grade = (id, points, tags, ...args) => cli("respond", id, "--points", String(points), "--say", "PRIVATE", "--evidence", tags, ...args);
  grade(one, 4, "apply,novel,transfer,recall");
  grade(two, 2, "apply,novel,edge,explain");
  assert.deepEqual(progress(), []);
  await api("handin", { answers: [one,two], blank: [] });
  assert.equal(progress()[0].level, 5);
  assert.equal(progress()[0].independentChecks, 2);
  cli("stop");
  open(paper);
  assert.equal(progress()[0].level, 5);
  grade(two, 2, "apply,novel");
  assert.equal(progress()[0].level, 4);
  grade(two, 1, "recognize", "--misconception", "one-end", "--mistake", "PRIVATE");
  assert.equal(progress()[0].level, 3);
  const [last, first] = cli("due", "econ", "--all").due[0].lastTimes;
  assert.deepEqual([last.source, last.points, last.worth, last.misconception], ["tutor",1,2,"one-end"]);
  assert.equal(first.points, 4);
  assert.doesNotMatch(JSON.stringify(progress()), /PRIVATE|one-end|Cap\?|lesson|answer|picture/);
  assert.deepEqual(cli("progress", "other").skills, []);
  grade(two, 2, "apply,novel,edge,explain");
  const record = JSON.parse(readFileSync(join(home, "history.json")))["econ/cap"];
  assert.equal(record.log.length, 2);
  assert.equal(record.mastery.level, 5);
  assert.equal(record.log[1].misconception, undefined);
});

test("a self-checked answer cannot become an independent check on replay", async t => {
  const { open, cli, home } = profile(t);
  const api = open(exam);
  const submit = async () => (await api("answer", { q: "one", held:true, text:"five", attempt:1 })).answer;
  const a = await submit();
  await api("handin", { answers:[a], blank:["two"] });
  await api("reveal", { answer:a });
  await api("self", { answer:a, got:"right" });
  const skill = () => cli("progress", "econ").skills.find(s => s.concept === "cap");
  assert.equal(skill().level, null);
  const saved = JSON.parse(readFileSync(join(home, "history.json")));
  const entry = saved["econ/cap"].log[0];
  assert.deepEqual([entry.source, entry.revealed, entry.points], ["self", true, 4]);
  saved["econ/cap"].due = 0;
  writeFileSync(join(home,"history.json"), JSON.stringify(saved));
  assert.equal(cli("handoff","econ").review[0].reason,"self-checked");
  const b = await submit();
  await api("handin", { answers:[b], blank:[] });
  cli("respond", b, "--points", "4", "--say", "Right", "--evidence", "apply,novel,recall");
  assert.equal(skill().independentChecks, 0);
  assert.equal(skill().level, 3);
});
