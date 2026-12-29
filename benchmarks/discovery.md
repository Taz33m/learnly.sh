# Can a student find Learnly without its name?

[Follow-up with three blind searches, a directory check and the GitHub replay](discovery/requests.md)

29 December 2026 UTC · [Public revision](https://github.com/Taz33m/learnly.sh/tree/d425a931db45236cb5e92a55e2b277c18ca6bfcd) · [Search results](discovery/baseline.json) · [Repeat the check](discovery/search.mjs)

**Lead with the drawing a student gets corrected.** GitHub returned Learnly third of three for [`ai tutor skill whiteboard`](https://github.com/search?q=ai+tutor+skill+whiteboard+is%3Apublic&type=repositories). Learnly fell outside the first 100 results for all four broader tutor queries below. A student who already knows the right combination of words has a much shorter route to the [example lesson](https://taz33m.github.io/learnly.sh/demo/).

## GitHub

The two owner columns test whether Learnly matches within the public repositories of `user:Taz33m`. [GitHub searches names, descriptions and topics by default](https://docs.github.com/en/search-github/searching-on-github/searching-for-repositories). The README column uses `in:readme` alone. The last two columns remove the owner filter and use default ordering and fields.

| Search | Owner default | Owner README | Public matches | Learnly in first 100 |
|---|---|---|---:|---|
| [ai tutor skill](https://github.com/search?q=ai+tutor+skill+is%3Apublic&type=repositories) | Yes | Yes | 814 | No |
| [whiteboard tutor](https://github.com/search?q=whiteboard+tutor+is%3Apublic&type=repositories) | Yes | Yes | 285 | No |
| [syllabus tutor](https://github.com/search?q=syllabus+tutor+is%3Apublic&type=repositories) | Yes | Yes | 271 | No |
| [textbook tutor](https://github.com/search?q=textbook+tutor+is%3Apublic&type=repositories) | Yes | Yes | 532 | No |
| [quiz me](https://github.com/search?q=quiz+me+is%3Apublic&type=repositories) | No | Yes | 9,792 | No |
| [practice exam](https://github.com/search?q=practice+exam+is%3Apublic&type=repositories) | No | Yes | 24,490 | No |
| [spaced review](https://github.com/search?q=spaced+review+is%3Apublic&type=repositories) | No | No | 2,910 | No |
| [mark my graph](https://github.com/search?q=mark+my+graph+is%3Apublic&type=repositories) | No | No | 49 | No |

The eight queries produced **4/8 owner matches, 6/8 README matches and 0/8 public appearances in the first 100 results**. Two separate checks tested narrower paths. The four-word search above found Learnly. The [existing topic pair](https://github.com/search?q=topic%3Aai-tutor+topic%3Aagent-skills+is%3Apublic&type=repositories) missed the first 100 of 149. These handpicked queries test coverage. They cannot tell us how often students use those words.

## skills.sh and web search

The [skills.sh search endpoint used by the CLI](https://github.com/vercel-labs/skills/blob/d39719a60cc463f507bec94c362b15b2bdd08a4e/src/sources/search.ts#L37-L56) returned **0/8 matches** for the exact skill ID `taz33m/learnly.sh/learnly`. We requested up to 100 results per phrase, before any CLI fallback searches.

| Directory queries | Results checked per query |
|---|---:|
| `tutor`, `whiteboard`, `syllabus`, `textbook`, `quiz`, `practice exam`, `spaced repetition` | 100 |
| `mark my graph` | 8 |

Even [searching by name](https://skills.sh/api/search?q=learnly&limit=100) returned 49 fuzzy matches without Learnly. [Restricting the search to the owner](https://skills.sh/api/search?q=learnly&limit=100&owner=Taz33m) returned zero. The [expected listing](https://skills.sh/taz33m/learnly.sh/learnly) returned HTTP 200 with a visible 404 message and a `noindex` tag. Check the page contents before linking students there. [Vercel describes how genuine CLI installs contribute to the leaderboard](https://www.skills.sh/docs/faq). This check performed no installs.

Two separate web searches also missed direct links to the repository and demo in the results reviewed.

- `AI tutor skill Claude Code whiteboard teach me from my syllabus mark my drawings` surfaced [tutor-skill](https://github.com/m-iller/tutor-skill) and [myelinate](https://github.com/baney75/myelinate).
- `practice exam skill Claude Code quiz me on what I missed syllabus` surfaced [certification practice](https://github.com/natsh/claude-developer-foundations-prep/blob/main/practice-exam-quiz.md).

The branded query `"Taz33m" "learnly.sh" AI tutor` surfaced [StudentSuite’s existing entry](https://github.com/StudentSuite/awesome-skills-plugins-for-students/blob/a8d7ab5cba7c3343a1f8349ec3cddfb039c67c3d/README.md#L175). It links straight to `skills/learnly`. Preserve that path and make the first lines there useful to someone who skipped the homepage.

## What an agent might choose

These public skill definitions describe different needs. The links pin the exact versions inspected. We did not run their code.

| Student request | Skill worth considering | When to try Learnly |
|---|---|---|
| Teach me by asking questions | [socratic-tutor](https://github.com/janestreet/agent_skills/blob/45a7e47ad18b692e0df94df5619bc38b482f3d51/socratic-tutor/SKILL.md) diagnoses gaps and schedules review | I want a narrated lesson where I draw the answer |
| Quiz me on my recent reading | [quiz](https://github.com/readwiseio/readwise-skills/blob/2d1ce9627c611d24f510dfc2e05a123fa509d2f6/skills/quiz/SKILL.md) uses Readwise Reader | I want to revisit a mistake from my course |
| Explain a technical idea visually | [whiteboard-explain](https://github.com/lwlee2608/agent-skills/blob/cc3ba0f0cd43a93dfa967b08796ce705cc196ed4/skills/whiteboard-explain/SKILL.md) gives a short explanation and diagram | I want feedback on the diagram I submit |
| Help me study past papers | [universal-exam-cram-coach](https://github.com/zekainie/universal-examprep-skill/blob/77a4518eba7c8593f9db6e9176957602686d3d36/skills/universal-exam-cram-coach/SKILL.md) teaches problem variants and grades each step | I want to see my mistake marked on my own graph |
| Make a timed mock midterm | [practice-exam](https://github.com/huseynalizada/claude-for-students/blob/0c5f01a4f014ec54a3dd2f7f9a166f2e988c7a52/skills/practice-exam/SKILL.md) provides points, a time limit and a marking scheme | I want to hand in drawn answers, see the marks and retry a weak concept |

## After updating the repository description and topics

[Second snapshot](discovery/after-metadata.json) · Same Git revision, same queries and same order. The new description mentions the actions a student might ask for. We also added five topics. This comparison cannot isolate the effect of either edit.

| Check | Original | Updated |
| --- | ---: | ---: |
| Default matches restricted to this account | 4/8 | 8/8 |
| README matches restricted to this account | 6/8 | 6/8 |
| Public results within the first 100 | 0/8 | 1/8 |
| Public position for `mark my graph` | absent | 43 of 50 |
| Public position for `ai tutor skill whiteboard` | 3 of 3 | 3 of 3 |
| Directory results for eight unbranded queries | 0/8 | 0/8 |

The second snapshot predates the README change. All four newly matched phrases were chosen before editing, so they measure coverage on known searches. Ranking still depends on the query and the time. Public search is the weakest step in this test. A working direct installation does not guarantee a directory listing.

[Which skill did agents choose once installed?](selection.md)

## Two independent requests after the README changed

Two fresh agents received different tasks and search tools, with no product or account name. They read public documentation. Neither installed a product. This checks whether Learnly can make a shortlist in those two cases. It cannot compare search engines or estimate adoption.

- **GitHub search.** The student wanted a timed practice exam from course notes, feedback on a graph and a retest. The agent chose Learnly ahead of [Study Guide](https://github.com/rzhang569/study-guide) and [Study Companion Skills](https://github.com/weifengsiew/study-companion-skills). The decisive search was [codex skill exam graph](https://github.com/search?q=codex+skill+exam+graph&type=repositories).
- **Web search.** The student wanted spoken guidance on a diagram from slides, with feedback on their own sketch. The agent chose [Claude Study Agent](https://github.com/dymchenkko/claude-study-agent) and also surfaced [Excalidraw Whiteboard Skill](https://github.com/jimjeffers/excalidraw-whiteboard-skill) and [System Design Coach](https://github.com/kb019/system-design-coach). It missed Learnly. Two searches returned usable results and one failed to display.

The miss prompted a second metadata change at [3c8cccd](https://github.com/Taz33m/learnly.sh/tree/3c8cccd). We named slides, diagrams and sketch feedback explicitly, then tested these public GitHub queries with the same parameters as the baseline. Positions are one-based.

| Search | Before | After |
| --- | ---: | ---: |
| claude code tutor slides | absent | 17 of 17 |
| claude code tutor diagram | absent | 10 of 10 |
| tutor sketch feedback | absent | 3 of 4 |
| codex skill exam graph | 1 of 1 | 1 of 1 |
| ai tutor skill whiteboard | 3 of 3 | 3 of 3 |
| study skill timed exam | 16 of 65 | 17 of 65 |

Two new matches were last in their respective results. That leaves a visibility problem. Repeating the original eight searches now returned 8/8 owner matches in both metadata and README, with 1/8 public appearances in the first 100 and 0/8 in the directory. The web search needs a fresh trial after indexing.

## Repeat the discovery check

From the repository root, use Node 20+ and an authenticated GitHub CLI. The script makes 26 public repository searches, reads public metadata and checks skills.sh. It prints only selected public fields. A null position means the target was absent from the checked results. The web searches above are manual.

```sh
node benchmarks/discovery/search.mjs > /tmp/learnly-search.json
```

On an Apple silicon Mac with two copies of `gh`, prefix the command with `PATH="/opt/homebrew/bin:$PATH"` if Node cannot start the Intel binary.
