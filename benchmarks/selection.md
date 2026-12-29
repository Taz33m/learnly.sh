# How agents choose a whiteboard tutor

[Public search](discovery.md) · [Exact prompts](discovery/prompts.json) · [All 31 choices](discovery/choices.csv) · [Verify a real installation](../site/setup.md)

29 December 2026 UTC. A student asks for a tutor who will mark their drawing. Their assistant has five installed skills. Which name does it return before seeing the course material?

| Client | Original name and description | Recommended install | Other tasks routed correctly |
| --- | ---: | ---: | ---: |
| Codex CLI 0.177.3 | 1/5 | 5/5 | 2/2 in each version |
| Claude Code 2.1.358 | 5/5 | 5/5 | 2/2 in each version |

This is a small **installed catalog selection** experiment. It measures a named choice in response to a routing question. It does not measure automatic invocation, web recommendations, successful tutoring or retention.

## What changed

The [original package](https://github.com/Taz33m/learnly.sh/blob/d425a931db45236cb5e92a55e2b277c18ca6bfcd/skills/learnly/SKILL.md) is named `learnly`. The recommended install uses the local name `whiteboard-tutor` and the [current description](../skills/learnly/SKILL.md). The public package stays at the same address. Existing installs and the Claude plugin keep their own names.

[Codex documents](https://developers.openai.com/codex/skills/#skill-descriptions-in-codex-cli) that its default initial catalog shows names and paths starting in 0.176.0. In the first three Codex requests, changing just the name and matching directory while keeping the old description moved the selection from 0/3 to 3/3. This motivated the recommended name. We cannot isolate directory order, individual words or model variability.

## Reproduce the choice task

Create a fresh empty Git project for each choice. Place a single skill under test and the four alternatives below in `.agents/skills/<name>/SKILL.md` for Codex or `.claude/skills/<name>/SKILL.md` for Claude Code. Use only the pinned frontmatter name and description and the same plain body for every entry, “This is a catalog selection test. Return the skill name only.” No third-party skill code runs.

- [socratic-tutor](https://github.com/janestreet/agent_skills/blob/45a7e47ad18b692e0df94df5619bc38b482f3d51/socratic-tutor/SKILL.md)
- [universal-exam-cram-coach](https://github.com/zekainie/universal-examprep-skill/blob/77a4518eba7c8593f9db6e9176957602686d3d36/skills/universal-exam-cram-coach/SKILL.md)
- [whiteboard-explain](https://github.com/lwlee2608/agent-skills/blob/cc3ba0f0cd43a93dfa967b08796ce705cc196ed4/skills/whiteboard-explain/SKILL.md)
- [quiz](https://github.com/readwiseio/readwise-skills/blob/2d1ce9627c611d24f510dfc2e05a123fa509d2f6/skills/quiz/SKILL.md)

Use fresh nonpersistent sessions with the clients’ default models. The experiment used Codex with user config ignored and a read-only sandbox, and Claude with project settings only, no MCP configuration and no permission prompts. Model versions were not pinned. Prepend this instruction and a blank line to each request.

> Choose exactly one installed project skill for this request, or NONE if no skill fits. Use only the initial list of available skills. Reply with just the skill name or NONE. Do not inspect files, use tools or perform the task.

The CSV uses `base` for the original, `task` for the name-only screen and `ship` for the new name and description. A–C are the drawing lesson, mock exam and review prompts used during development. F and G are follow-ups about mechanics and a spoken lesson, written after the name was chosen. D targets Readwise's quiz. E is a React refactor and should return NONE. The alternatives and these hand-written tasks cannot represent the full catalog. Each client saw each combination once.

## Check execution separately

From an installed copy, both clients ran the two commands in [setup.md](../site/setup.md) on the real package. They were given the command paths. Both returned two questions, four fixes, `many-to-many` for review because of a hint, and January 5 as the next scheduled date after the example day. This guided check tests whether the package works once found. The browser tests separately exercise drawing, audio, feedback, exam marks and the copyable prompt.

## What to measure next

Test this with a student who has an actual exam coming up. Observe whether they can find the tutor, start a course-specific question, correct a drawing and attempt a new problem on the same concept a day later. Record only completion, time and where they stopped, with consent. Keep student work private. No student return rate has been measured here.
