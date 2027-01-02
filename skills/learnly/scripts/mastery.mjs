// Teaching policy adapted from Jane Street's socratic-tutor. See ../JANE-STREET-LICENSE.md.
// Only the tutor describes the work. This reducer decides which observations count.
import { createHash } from "node:crypto";

const flags = new Set(["unfamiliar", "recognize", "explain", "apply", "novel", "recall", "transfer", "edge", "assisted"]);

export function assessment(evidence, misconception) {
  const tags = evidence === undefined ? [] : [...new Set(String(evidence).split(","))];
  if (tags.some(t => !flags.has(t)) || (tags.includes("unfamiliar") && tags.length !== 1))
    throw new Error("Invalid evidence. Use unfamiliar alone, or combine recognize,explain,apply,novel,recall,transfer,edge,assisted.");
  if (misconception !== undefined && (typeof misconception !== "string" || !/^[a-z0-9][a-z0-9_-]{0,63}$/.test(misconception)))
    throw new Error("Use a short lowercase misconception ID.");
  return { tags, misconception };
}

export function fingerprint(prompt) {
  return createHash("sha256").update(prompt.normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " ")).digest("hex");
}

export function independent(e) {
  return e.source === "tutor" && e.verdict === "right" && e.outcome === "right" &&
    e.attempt === 1 && !e.helped && !e.hints && !e.revealed && e.sure !== "guess" &&
    !e.tags?.includes("assisted") && (e.worth == null || e.points === e.worth);
}

// Keep a compact checkpoint when raw observations age out of the 50-entry window.
// Fingerprints never leave local storage. Replaying a familiar prompt is practice.
export function advance(state, e) {
  if (e.outcome === "skipped") return state;
  const s = state ?? { level: null, checks: 0, recall: false, transfer: false, edge: false, explain: false, seen: [] };
  const item = e.item ?? (typeof e.prompt === "string" ? fingerprint(e.prompt) : undefined);
  const fresh = item && !s.seen.includes(item);
  if (fresh) s.seen.push(item);
  if (e.source !== "tutor") return s;
  const tags = new Set(e.tags);
  if (e.verdict === "wrong" || e.verdict === "partly") {
    if (tags.has("unfamiliar")) s.level = 0;
    // Reopen the skill until the student has demonstrated independence again.
    if (s.level >= 4) s.level = 3;
    Object.assign(s, { checks: 0, recall: false, transfer: false, edge: false, explain: false });
    return s;
  }
  if (e.verdict !== "right" || e.revealed || e.sure === "guess") return s;
  const floor = tags.has("apply") ? 3 : tags.has("explain") ? 2 : tags.has("recognize") ? 1 : null;
  if (floor !== null) s.level = Math.max(s.level ?? 0, floor);
  if (!fresh || !independent(e) || !tags.has("novel")) return s;
  if (tags.has("apply")) {
    s.checks++;
    s.recall ||= tags.has("recall");
    s.transfer ||= tags.has("transfer");
    s.edge ||= tags.has("edge");
  }
  s.explain ||= tags.has("explain");
  if (s.checks >= 2 && s.recall) s.level = s.transfer && s.edge && s.explain ? 5 : 4;
  return s;
}

export function mastery(idea) {
  const s = idea.log.reduce(advance, structuredClone(idea.checkpoint)) ?? {};
  return { level: s.level ?? null, independentChecks: s.checks ?? 0, uncuedRecall: !!s.recall,
    transfer: !!s.transfer, edgeCase: !!s.edge, explanation: !!s.explain };
}
