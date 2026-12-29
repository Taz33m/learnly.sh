# Can you find the tutor from the assignment alone?

Three fresh agents looked for a study tool on December 29, 2026. They got a student request and a search budget. They had no project name, URL, author or local files. Each looked at up to ten results per query. A recommendation here means a documentation match. No student used the recommended tool in this test.

## What led them here?

| Student request | Search tool | First lead |
| --- | --- | --- |
| Teach aloud from lecture slides, then check my drawing in Claude Code | GitHub | A [StudentSuite entry](https://github.com/StudentSuite/awesome-skills-plugins-for-students/blob/a8d7ab5cba7c3343a1f8349ec3cddfb039c67c3d/README.md#L175) in the third result of the first search. The agent shortlisted Learnly but could only verify the directory blurb. |
| Same request | Web | The same directory in result five of the third search. The agent followed the link, verified the capabilities and picked Learnly. One of six searches needed a retry. |
| Give me a timed Codex mock exam from notes, check my graph and retest mistakes | skills.sh, then GitHub | Six directory searches missed. The sixth GitHub query, `exam quiz study skill codex`, put Learnly second of two. The agent verified the instructions and recommended it. |

The web query that surfaced the directory was `site:github.com "Claude Code" "whiteboard" "tutor" voice student skill -video`. The exam agent tried `mock exam`, `exam prep`, `practice exam`, `timed quiz`, `active recall` and `study notes` on skills.sh. Its closest alternative was [Study Guide](https://github.com/rzhang569/study-guide). It found timed practice and review there but could not verify feedback on student drawings.

The two spoken-lesson searches share **one referring link**. That link goes straight to [the skill folder](../../skills/learnly). Its new README shows a corrected graph, links to the freehand question and explains what requires a live agent.

## Replay with the same source revision

We replayed the two GitHub query sets through the repository search API, with public visibility and the original field filters. We used the individual words from the CLI as search terms. The two voice queries differ only in quoting. Broad queries and near duplicates count as attempts, not independent samples. We changed the GitHub description to mention lecture slides, voice narration, drawing and a mock exam in terms the agents used. Both snapshots precede the README changes.

| Direct appearance in first ten repositories | [Before](requests/before.json) | [Description change](requests/metadata.json) |
| --- | ---: | ---: |
| Spoken lessons, six queries | 0 | 1 |
| Timed exams, six queries | 1 | 2 |
| Six earlier control queries | 4 | 4 |

The new matches were seventh of 16 for `"claude code" whiteboard "lecture slides" tutor` when searching names, descriptions and READMEs, and fifth of five for `"mock exam" "codex" skill study`. All six controls stayed in the top 100. The improvement measures a replay of known searches. It cannot predict success on a new assignment.

## Two new prompts

Two additional agents searched public GitHub after the description change. Each could try five searches and see ten results per query.

- An economics student wanted an office-hours session to talk through graphs, draw one and see the mistake. The agent chose Learnly. StudentSuite was the first lead and `"claude code" whiteboard tutor` returned Learnly fourth.
- A student wanted Codex to run a midterm under time pressure, grade diagrams and drill weak spots. The agent chose [Mockdown Exams](https://github.com/kenanwienberg/obsidian-md-study-engine). It could verify handwritten work but could not establish diagram-specific grading. The miss prompted the [worked grading example](../../README.md#how-grading-works-on-a-drawing).

These are two qualitative checks. A link can be in the search results and still lose the recommendation.

## Why skills.sh can still miss it

At the [directory check](requests/directory.json), the named query returned 49 fuzzy results without the exact skill. Filtering by owner returned zero. The listing returned HTTP 200 with a missing-skill message and a noindex tag. A known skill ranked first as a positive control.

The [skills.sh FAQ](https://skills.sh/docs/faq) describes discovery through CLI installations. [Maintainer guidance](https://github.com/vercel-labs/skills/issues/880#issuecomment-6651740812) allows several days for an install to surface. The [CLI source](https://github.com/vercel-labs/skills/blob/v1.13.1/src/commands/add/pipeline.ts#L1515-L1576) distinguishes a site installation from a GitHub source. A local rename [preserves the original name](https://github.com/vercel-labs/skills/blob/v1.13.1/src/commands/add/pipeline.ts#L564-L566) for attribution. The project setup guide uses the GitHub source so that a real install can be attributed to the repository. The site remains independently installable.

The [automated installer checks](../../tests/install.mjs) deliberately disable telemetry. Those checks supply no directory signal. The public API cannot establish the server's internal indexing decision, a minimum install count or what other users installed.

### The listing appeared before the search result

A project installation of [abce009](https://github.com/Taz33m/learnly.sh/tree/abce009) using skills 1.13.1 produced one normal install event for the public repository and skill. The next [direct listing](https://skills.sh/taz33m/learnly.sh/learnly) check showed the install command and skill instructions. The search API still returned no exact result. An event response or a working detail page by itself does not establish search placement.

The [first Snyk audit](https://www.skills.sh/taz33m/learnly.sh/learnly/security/snyk) flagged a private player address in the instructions. Later source revisions launch the browser directly, omit the address from CLI output, and retire old printed addresses. See the [player tests](../../tests/memory.test.mjs). The tutor now works from student-selected material. Setup commands live outside the installed guide. The local server and course history remain part of the tutor. A code change does not establish that an external scanner has reassessed it.

## Repeat without installing

The first command needs Node 20+ and makes only public reads. The second also needs an authenticated GitHub CLI and uses 18 repository searches. Wait for the GitHub search quota to reset before running the [larger baseline](../discovery.md).

```sh
node benchmarks/discovery/search.mjs --listing
node benchmarks/discovery/requests.mjs > /tmp/learnly-requests.json
```
