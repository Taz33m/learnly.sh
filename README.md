<p align="center"><img src="site/img/logo.svg" width="330" alt="Learnly"></p>
<p align="center"><strong>A whiteboard tutor for Claude Code and Codex</strong></p>
<p align="center"><a href="https://taz33m.github.io/learnly.sh/demo/#draw"><strong>Try a drawing question</strong></a> &nbsp; · &nbsp; <a href="https://taz33m.github.io/learnly.sh/">Mark a graph</a> &nbsp; · &nbsp; <a href="https://taz33m.github.io/learnly.sh/demo/">Play a lesson</a> &nbsp; · &nbsp; <a href="site/setup.md">Agent setup</a></p>

Give your agent a syllabus, textbook or lecture slides. Two hosts teach one idea on a live whiteboard with voice narration. They stop for your answer. Draw a line, shade a curve or type your reasoning. Your agent can mark the mistake on your own work and give you another try.

[![A student marks the entire demand for housing. Their tutor circles the missing endpoint on the student's line, and the student corrects the gap.](site/img/loop.webp)](https://taz33m.github.io/learnly.sh/#lesson)

**Try it in under a minute.** [Connect a student to a class](https://taz33m.github.io/learnly.sh/demo/#draw) and mark how many belong at each end. Compare your sketch with the worked answer. The public demo uses self-checks. Finish both questions and you can copy a prompt for a fresh problem, with your ratings and without your drawings or answer text.

## Use it for your class

Paste this into Claude Code or Codex in a study folder.

```text
Set up https://taz33m.github.io/learnly.sh/setup.md
```

Then give it one piece of course material and a task.

| Ask your agent | What happens |
| --- | --- |
| “Teach me price ceilings from these slides. Mark my graph if I draw the wrong gap.” | A narrated lesson pauses so you can draw and get feedback. |
| “Quiz me on what I missed last time. I have ten minutes.” | Spaced review brings back due concepts in new situations. |
| “Make a timed mock exam from these notes. Include a graph I have to draw.” | You work in silence. After hand-in, your agent marks your graph and gives you a new problem to retest a weak concept. |

### How grading works on a drawing

[![A student shades the correct tail but starts at 78. The tutor circles the extra area between 78 and 86 and awards two of four points.](site/img/exam.webp)](site/img/exam.webp)

The student picked the right tail. They started shading one standard deviation above the mean. The question asked for two. Seeing **where the shading starts** tells the tutor which part to retest.

Try this with your own course material in Claude Code or Codex.

> I have a midterm on Friday. Make a timed practice exam from my notes. Include two diagrams I have to draw. Keep the grading rubric hidden until I hand it in. Then give me a new question on each of my weak spots.

Learnly uses your agent for grading. Check disputed marks against the course rubric, especially on handwritten labels. Mock exams are for practice.

### Install it yourself

With Node 22.20 or newer, run this in your study folder. Keep one or both agent names. Append `--list` to preview the skill without installing it.

```sh
npx skills@1.13.1 add https://taz33m.github.io/learnly.sh/ -a codex claude-code
```

The CLI checks the archive against the site index and records its SHA-256 in `skills-lock.json`. Compare it with the [digest in a revision you trust](skill.sha256) before running the skill. A matching download alone cannot establish who published it. [Manual setup and offline checks](site/setup.md#install-in-one-project).

The local name `whiteboard-tutor` helps an agent recognize the task when it sees only skill names. The source skill remains [learnly](skills/learnly/SKILL.md). Keep one copy if you already have it. [See the selection experiment](benchmarks/selection.md).

For Claude Code plugin users, this repository also includes a [marketplace manifest](.claude-plugin/marketplace.json). Review the checkout before adding it as a local marketplace. Skip the CLI install if you use the plugin.

### Check the install without starting a lesson

Run these in the folder containing `SKILL.md`, usually `.agents/skills/whiteboard-tutor` after the recommended install or `skills/learnly` in this repository.

```sh
node scripts/learnly.mjs check examples/linking-tables/lesson.txt
node scripts/learnly.mjs handoff --example
```

Look for two questions, four prepared hints and answers, no warnings and all recordings (19 lesson lines and six feedback lines). A damaged MP3 can trigger a warning even when the text is valid. The second uses a [synthetic course record](https://taz33m.github.io/learnly.sh/handoff.example.json). Both run offline with Node alone.

| Concept | Last attempt | What comes next |
| --- | --- | --- |
| Many-to-many relationships | Needed a hint | Draw a new relationship today |
| Junction tables | Correct independently | Revisit in two days |

## Check what you can do independently

Ask “Help me master linking tables from these notes. Show my progress before we start.” The tutor can place you with a few questions, ask you to defend a drawing, and finish with a mixed assessment. Say “harder”, “easier”, “just tell me” or “show progress” at any time. Quick lessons and silent practice exams still work on their own.

Run `node scripts/learnly.mjs progress databases` from the skill folder for one course's evidence summary. A null level means unassessed. Two distinct, fresh, tutor-checked applications including uncued recall qualify for level 4. Level 5 also needs explanation, transfer and an edge case. The tutor judges those observations. The runtime checks eligibility, repeat prompts and attempts. Self-checks and older grades still guide review but cannot certify mastery. See the [evidence guide](skills/learnly/references/mastery.md) and [Jane Street attribution](skills/learnly/JANE-STREET-LICENSE.md).

## Pick up where you left off

Suppose you drew the whole demand curve correctly but marked the wrong shortage. In your next study session, ask for a question about concert tickets instead of housing. Learnly uses spaced repetition to bring back the idea that cost you marks. You can also ask for a silent practice exam and turn your mistakes into the next review.

Ask your next tutor to run `node scripts/learnly.mjs handoff databases` from the skill folder, replacing `databases` with the course key. It returns up to eight due ideas, total counts and the next scheduled date after today. A blank history and a clear review queue give different results. A skipped question provides no evidence of mastery.

The summary includes course and concept labels. Check them before sharing. The separate `due` command can include your answers, mistakes and paths to drawings. Use it only when you want that context.

## What runs on your computer

- **Lessons and privacy.** Your agent writes lessons and recordings under `learnly/` in your study folder. The local player stores answers and progress under `~/.learnly`. Keep these folders out of public repositories. Your agent provider can see the material you share with it.
- **Playback.** For a terminal-bound player, run `node scripts/learnly.mjs session` in the skill folder and add `--session` to `open` and `look` in another terminal. Ctrl+C ends your session. Without that flag, those commands can start a background player on loopback. It exits after 30 minutes without requests or pending waits. Close unused tabs because they poll the player. The `open` command starts the browser directly and returns a lesson ID and wait command. Keep the address in the browser. If you bookmarked an earlier release, reopen the lesson once to replace the old link. Run `node scripts/learnly.mjs stop` from the skill folder to close the server. It loads Excalidraw from esm.sh and MathJax from jsDelivr. Board previews use Chrome, Edge or Brave with a temporary profile.
- **Voice.** The recorded example works without generating narration. New spoken lessons use [uv](https://docs.astral.sh/uv/), Python packages and a one-time voice model download of about 340 MB. Silent exams need no recording.
- **Limits.** Learnly is free and open source. Your agent may charge for usage. An AI tutor can misread handwriting or get an answer wrong. Check disputed marks against the course material.

## Develop and verify

With Node 22.20 or later, Git, uv and Chrome installed, run these from the repository root.

```sh
npm ci
npm run check
```

After reviewing a change to the packaged skill, run `npm run site` and update `skill.sha256` with `(cd _site/.well-known/agent-skills && shasum -a 256 whiteboard-tutor.zip) > skill.sha256`. CI checks that digest against the rebuilt archive.

The suite builds the site, [installs the packaged tutor](benchmarks/installation.md) into a temporary project, tests review history and runs student and tutor sessions in headless Chrome. [The grading regressions](tests/memory.test.mjs) include an exam where a stale hand-in reported zero points while the student saw five out of six. [The demo checks](tests/demo.mjs) exercise touch drawing, hint use, recording playback, retry and the next-lesson prompt.

[Skill authoring guide](skills/learnly/SKILL.md) · [Example source](skills/learnly/examples/linking-tables/lesson.txt) · [Discovery benchmarks](benchmarks/discovery.md) · [Report a bug](https://github.com/Taz33m/learnly.sh/issues)

When reporting a problem, include your OS, Node version, command and a short invented example. Leave student work and private course materials out.

[MIT license](LICENSE) · [Excalidraw](https://github.com/excalidraw/excalidraw) · [MathJax](https://github.com/mathjax/MathJax) · [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M) via [kokoro-onnx](https://github.com/thewh1teagle/kokoro-onnx) · [Hanken Grotesk](https://github.com/marcologous/hanken-grotesk)

Browser tests default to installed Chrome. Set `LEARNLY_BROWSER` for a local Chromium executable, `LEARNLY_TEST_WORKERS` to limit concurrent mode tests, or `LEARNLY_ASSET_HAR` to replay a trusted Playwright recording of esm.sh and jsDelivr assets. Only external assets are replayed. Missing requests use the live network.
