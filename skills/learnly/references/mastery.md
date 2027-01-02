# Evidence guide

Grade against the question's rubric first. Attach observations to that same `respond` command. They describe the student's work before feedback. They never replace the verdict or earned points.

| Observation | When to use it |
| --- | --- |
| `unfamiliar` | Alone, on a wrong answer only if the student explicitly demonstrated unfamiliarity. Silence, a skip or an error cannot establish this. |
| `recognize` | Identified the right concept or relationship. |
| `explain` | Gave a sound reason in their own words, sufficient to teach the idea. |
| `apply` | Produced a solution, construction, calculation or working output. |
| `novel` | A genuinely fresh problem for this student. Exclude reworded repeats, demonstrations and solutions they have already seen. |
| `recall` | The task required retrieval without cues. The answer was neither provided nor just demonstrated. |
| `transfer` | Used the idea in a different setting or representation. Combine with apply. |
| `edge` | Handled a boundary case or counterexample. Combine with apply. |
| `assisted` | Help outside the player's hint counter, including a worked solution, leading cue or external assistance. |

Use only tags supported by what you actually saw. The tutor judges novelty and reasoning. The runtime also rejects repeated normalized prompts within a concept. Include scenario details in the question itself, even for drawings. If novelty is uncertain leave it out. An optional `--misconception` takes a short stable lowercase ID with letters, digits, dashes or underscores. Keep it free of personal information. Use it only for wrong or partial work. Use the same ID on recurrence. Keep free-text specifics in `--mistake`.

## Example sequence

- The learner drew many at only one end. Send `--verdict partly --misconception one-end-only --mistake "Read the relationship in only one direction"` and point to the omitted end. Ask how many students can attend one class.
- After a hint the drawing is correct. Send `--verdict right --evidence apply`. This establishes level 3 at most for a new learner.
- On a fresh orders problem they independently construct the relationship. Send `--verdict right --evidence apply,novel,transfer`. One independent application is insufficient.
- In a later silent assessment they solve a different problem from memory. Send `--points 4 --evidence apply,novel,recall` if the rubric awards four out of four. Now check progress after hand-in.
- On an unfamiliar edge case they handle repeated enrollments and justify their key. Send `--verdict right --evidence apply,novel,edge,explain`. Verify level 5 in progress.

Each fragment accompanies `node SKILL/scripts/learnly.mjs respond <answer-id> --say -` with the reply on standard input. When correcting an earlier grade, restate the full evidence and points. The correction replaces that observation.

## Interpreting progress

`progress <course>` lists observed concepts and qualifying evidence without private answers. Merge with the course outline to show missing skills as unassessed. Use the course handoff for due dates. Use `due` for detailed work only when requested. A right answer without evidence tags can still schedule review. Older records and self-marks cannot certify a level. A tutor-graded miss or partial answer resets the independent checks for that skill and reopens levels 4–5 for practice. Skips, blanks and solution requests do not establish unfamiliarity.

A correct first attempt needs a tutor verdict, full credit where scored, no guesses, hints, reveals or other assistance, and a fresh application to count. At least one qualifying application must include recall. Level 5 also requires transfer and edge-case applications plus an independent explanation on fresh work. These demonstrations may span multiple tasks. An immediate coached repair never qualifies as uncued recall. Confirm retention on a later day.
