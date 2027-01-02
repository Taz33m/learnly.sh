import test from "node:test";
import assert from "node:assert/strict";
import { advance, assessment, mastery } from "../skills/learnly/scripts/mastery.mjs";
import { summarize } from "../skills/learnly/scripts/handoff.mjs";

const check = (item, tags = "apply,novel", fields = {}) => ({
  source: "tutor", outcome: "right", verdict: "right", attempt: 1, item, ...assessment(tags), ...fields,
});
const a = check("a", "apply,novel,recall,transfer");
const b = check("b", "apply,novel,edge,explain");
const miss = { source: "tutor", verdict: "wrong", outcome: "missed" };
const state = (...log) => mastery({ log });

test("placement distinguishes no evidence, unfamiliarity, recognition, reasoning and application", () => {
  assert.equal(state().level, null);
  assert.equal(state(miss).level, null);
  assert.equal(state({ ...miss, tags: ["unfamiliar"] }).level, 0);
  assert.equal(state(check("a", "recognize")).level, 1);
  assert.equal(state(check("a", "explain")).level, 2);
  assert.equal(state(check("a", "apply", { hints: 1, outcome: "shaky" })).level, 3);
  assert.equal(state(check("a", "apply", { sure: "guess" })).level, null);
  assert.equal(state(a).level, 3);
});

test("promotion needs distinct novel applications, recall, transfer, a defense and an edge case", () => {
  assert.equal(state(a, a).independentChecks, 1);
  assert.equal(state(b, check("c")).level, 3);
  assert.equal(state(a, check("c", "apply")).level, 3);
  assert.equal(state(a, check("c")).level, 4);
  for (const missing of ["edge", "transfer", "explain"]) {
    const log = [a, b].map(e => ({ ...e, tags: e.tags.filter(t => t !== missing) }));
    assert.equal(state(...log).level, 4);
  }
  assert.equal(state(a, b).level, 5);
  assert.equal(state(a, b, miss).level, 3);
  assert.equal(state(a, b, { ...miss, verdict: "partly" }).independentChecks, 0);
  assert.equal(state(a, miss, a, b).independentChecks, 1);
  for (const source of ["self", "blank", "skip", "shown"]) assert.equal(state(a, b, { ...miss, source }).level, 5);
});

test("unverified, assisted and partial checks cannot count, even with strong tags", () => {
  for (const patch of [{ source: "self" }, { source: undefined }, { attempt: 2 }, { hints: 1 },
    { helped: true }, { revealed: true }, { sure: "guess" }, { tags: [...b.tags, "assisted"] },
    { worth: 10, points: 9 }, { outcome: "shaky" }, { attempt: undefined }]) {
    assert.equal(state(a, { ...b, ...patch }).independentChecks, 1, JSON.stringify(patch));
  }
  assert.equal(state({ ...a, source: "self" }, a, b).independentChecks, 1);
});

test("rolling checkpoint retains earned levels across skips and replay without mutating history", () => {
  const checkpoint = [a, b].reduce(advance, undefined);
  const idea = { checkpoint, log: Array(50).fill({ outcome: "skipped" }) };
  assert.equal(mastery(idea).level, 5);
  assert.equal(mastery({ checkpoint, log: [miss, a] }).independentChecks, 0);
  assert.equal(mastery(idea).level, 5);
  assert.equal(mastery({ checkpoint, log: [b] }).independentChecks, 2);
});

test("handoff distinguishes provenance without leaking evidence or treating legacy data as verified", () => {
  const review = e => summarize({ "a/b": { course: "a", concept: "b", due: 0, log: [e] } }, "a").review[0];
  assert.equal(review({ outcome: "right" }).reason, "unverified");
  assert.equal(review(a).reason, "independent");
  const self = review({ ...a, source: "self", revealed: true, misconception: "private", wrote: "private" });
  assert.equal(self.reason, "self-checked");
  assert.equal(self.level, null);
  assert.doesNotMatch(JSON.stringify(self), /private|transfer|tags|wrote|item/);
});

test("evidence flags cannot specify levels or embed arbitrary misconceptions", () => {
  for (const tag of ["mastered", "5", "unfamiliar,apply", "novel,", "level=4"]) assert.throws(() => assessment(tag));
  for (const id of ["Name Here", "../", "", "a".repeat(65)]) assert.throws(() => assessment("apply", id));
  assert.deepEqual(assessment("apply,apply", "one-end"), { tags: ["apply"], misconception: "one-end" });
});
