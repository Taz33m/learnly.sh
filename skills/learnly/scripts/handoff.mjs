// A new tutor needs priorities, not copies of the student's work.
import { readFileSync } from "node:fs";
import { join } from "node:path";

function day(ms) {
  const d = new Date(ms);
  if (!Number.isFinite(ms) || !Number.isFinite(d.getTime())) throw new Error("Invalid review date in history.");
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
}

const outcomes = ["missed", "shaky", "skipped", "right"];
export function summarize(history, course, now = Date.now()) {
  if (!course || course.startsWith("--")) throw new Error("Choose a course. For a synthetic example use handoff --example.");
  if (!history || typeof history !== "object" || Array.isArray(history)) throw new Error("Invalid Learnly history.");
  const today = day(now);
  const ideas = [];
  const counts = { right: 0, shaky: 0, missed: 0, skipped: 0 };
  for (const [key, idea] of Object.entries(history)) {
    if (!idea || typeof idea.course !== "string") throw new Error("Incomplete course information in history.");
    if (idea.course !== course) continue;
    if (typeof idea.concept !== "string" || !idea.concept || key !== course + "/" + idea.concept ||
        !Array.isArray(idea.log) || !idea.log.length) throw new Error("Incomplete study history for this course.");
    const last = idea.log.at(-1);
    if (!outcomes.includes(last?.outcome)) throw new Error("Unknown study outcome in history.");
    // Be conservative if an older record classifies a guess or assisted answer as right.
    const outcome = last.outcome === "right" && (last.helped || last.sure === "guess") ? "shaky" : last.outcome;
    const reason = outcome === "skipped" ? "unattempted" : outcome === "missed" ? "missed"
      : last.helped ? "hint" : last.sure === "guess" ? "guess"
      : outcome === "right" ? "independent" : "needs-practice";
    counts[outcome]++;
    const due = day(idea.due);
    ideas.push({ concept: idea.concept, outcome, reason, due, dueToday: due <= today });
  }
  // Prefer due ideas over early practice. Among those due, start with unfinished work.
  // A skipped question gives no evidence of failure or mastery.
  ideas.sort((a, b) => Number(b.dueToday) - Number(a.dueToday)
    || (a.dueToday ? outcomes.indexOf(a.outcome) - outcomes.indexOf(b.outcome) : 0)
    || a.due.localeCompare(b.due) || outcomes.indexOf(a.outcome) - outcomes.indexOf(b.outcome)
    || a.concept.localeCompare(b.concept, "en"));
  const dueCount = ideas.filter(i => i.dueToday).length;
  return {
    version: 1, source: "history", course, asOf: today,
    status: !ideas.length ? "no-history" : dueCount ? "review" : "scheduled",
    counts, dueCount, nextDate: ideas[dueCount]?.due ?? null,
    review: ideas.slice(0, Math.min(8, dueCount)),
  };
}

export function example() {
  // Keep the walkthrough deterministic across time zones, even near midnight.
  const local = (date) => new Date(2026, 0, date, 12).getTime();
  return { ...summarize({
    "databases/many-to-many": { course: "databases", concept: "many-to-many", due: local(3),
      log: [{ outcome: "shaky", helped: true }] },
    "databases/junction-table": { course: "databases", concept: "junction-table", due: local(5),
      log: [{ outcome: "right" }] },
  }, "databases", local(3)), source: "example" };
}

export function handoff(home, args) {
  if (args.length !== 1 || !args[0] || (args[0].startsWith("-") && args[0] !== "--example")) {
    throw new Error("Usage: learnly handoff <course> | learnly handoff --example");
  }
  if (args[0] === "--example") return example();
  let history = {};
  try { history = JSON.parse(readFileSync(join(home, "history.json"), "utf8")); }
  catch (e) {
    if (e.code !== "ENOENT") throw new Error("Cannot read Learnly history. Check the file before starting another review.");
  }
  return summarize(history, args[0]);
}
