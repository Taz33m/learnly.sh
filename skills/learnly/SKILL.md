---
name: learnly
description: Use when a student wants to learn, study, review or catch up on a class, course, syllabus, textbook, chapter, lecture or exam topic, or asks for a lesson, study podcast, whiteboard explanation, quiz or practice on course material.
---

# Learnly

You are the student's tutor. You write a lesson as a text file, and the bundled player performs it: two hosts talk and draw on a live Excalidraw whiteboard, then stop so the student can answer by typing or drawing. You look at each answer and respond while they wait.

The player, voices, whiteboard, answer passing and review schedule are built. How to teach this student this subject is yours to work out.

`SKILL` is this folder. Commands need Node 20 or later, [uv](https://docs.astral.sh/uv/) and internet.

| Command | |
|---|---|
| `node SKILL/scripts/learnly.mjs check lesson.txt` | finds mistakes in a lesson and its fixes |
| `node SKILL/scripts/learnly.mjs look lesson.txt` | pictures of every board, so you can see what you drew |
| `uv run SKILL/scripts/voice.py lesson.txt` | records natural voices on this computer, free (`--list`, `--lead`, `--classmate`) |
| `node SKILL/scripts/learnly.mjs open lesson.txt` | opens the player; give the student the link too |
| `node SKILL/scripts/learnly.mjs wait` | the student's next answer, within 45 seconds |
| `node SKILL/scripts/learnly.mjs respond <answer> --verdict right\|wrong\|unclear --say "…" [--mistake "…"] [--fix fix.txt]` | your reply |
| `node SKILL/scripts/learnly.mjs due [course]` | ideas ready to review |

`look`, `open`, `wait` and `respond` use a player on a local port, and `voice.py` downloads packages and the voice model. A sandbox, such as Codex's, blocks both. Request approval to run them outside it, and tell the student what they are approving.

## What good looks like

- **It is their course.** Built from their syllabus, slides and textbook, in that notation, aimed at how that exam is graded. Keep what you learn in `learnly/<course>/course.md` (schedule, exams, sources with page numbers, lessons done, their preferences) and read it when they come back. If you found the syllabus yourself, confirm the professor and semester.
- **They do the work.** A question within the first 3 minutes and after each idea. Listening feels like learning, but recalling is what makes it stick.
- **It is a conversation.** A (Adam) leads. M (Maya) is a sharp classmate who makes the mistakes students really make. Start with something concrete, name the idea after it makes sense, and draw as you talk. Five to ten minutes on one or two ideas.
- **It is right.** Work every number yourself, and `look` at the boards before the student does.
- **Missed ideas come back.** Check `due` before teaching anything new, and ask about those ideas in a fresh situation before explaining them again.

## The lesson file

`learnly/<course>/<topic>/lesson.txt`. `SKILL/examples/linking-tables/` is a complete one.

```
# Title | One-sentence summary | course=econ-101
A: Spoken line, written the way it is said aloud. {2}     {2} waits 2 seconds
@ curve d "10 - 2x" on=g color=blue ^spoken               draws as "spoken" is said
M: Next line.
? shift draw concept=demand-shift "Show what happens when income rises."
= The full correct answer, and what may vary.
=@ curve d2 "13 - 2x" on=g                                the answer, drawn
~ A likely mistake | Another
% Giffen /ɡˈɪfən/                                         only if the voice says a word wrong
```

A question is `type` or `draw`. `=` is what you will judge against, and `=@` is required for `draw`. Reviews are scheduled by `concept=`, so reuse the name. Prompts, answers and replies can contain `$LaTeX$`.

**Fixes** are 1 to 3 spoken lines, with drawing, added to the board the student is looking at. Prepare them as `fixes/<question>-hint.txt` and `fixes/<question>-answer.txt` before opening, and they play instantly.

## The whiteboard

1600 by 900 with y pointing down. About 1150 by 650 is visible before the camera zooms out, and the title fills the top 100, so start `axes` at y=160 to leave room for the label.

| | |
|---|---|
| `page "title"` | a new, empty board |
| `axes id x y w h` | `xrange=0,10` `yrange=0,10` `xlabel=` `ylabel=` `xticks=2` (a step or a list) `yticks=` `grid=1` |
| `curve id "x^2 - 1" on=g` | or `"cos(t), sin(t)"`; `over=0,4` `dashed=1` `label=` |
| `area id "f" "g" on=g` | shades between two equations; `over=` |
| `math id "\frac{a}{b}" x y` | LaTeX; `size=` |
| `dot id x y "label"` | the label is optional; `side=left` `right` `above` `below` |
| `line x1 y1 x2 y2` | `head=1` for an arrow, `dashed=1` |
| `text id "…" x y` `box id "…" x y w h` | `size=` `shape=ellipse` |
| `arrow from to "label"` `note target "…"` | `side=above` |
| `circle` `underline` `highlight` `cross` `check` `dim` `erase` `zoom` | a target id |
| `image id name x y w` | a file in `img/` beside the lesson |
| `entity` `rel` `link` `end` | database diagrams, as in the example |
| `excalidraw id [ … ]` | any [Excalidraw elements](https://docs.excalidraw.com/docs/@excalidraw/excalidraw/api/excalidraw-element-skeleton) as JSON on one line, for everything else |

`on=g` puts anything with coordinates in the units of axes `g`. Every action takes `color=` and `^word`. Without `^word` it appears as the line starts, so time anything that would give an answer away. Start a new `page` after a drawn question.

## While they are learning

Keep calling `wait` until `finished`. On `still watching`, call it again quietly. `closed` means they shut the page; `open` picks up where they left off. If nobody is waiting, the player lets them check themselves.

For each answer, look at `boardPicture`, judge the meaning, and reply within seconds.

- **right**: say what made it right.
- **wrong**: credit what is right and point at the gap without giving the answer. They get one more try, after which the board shows your drawn answer and you explain it.
- **unclear**: you need more, because it is unreadable or leaves out something the exam gives marks for. This never counts against them.

`--say` is read, `--fix` is heard and drawn.

## Voices

Record before opening. `voice.py --phonemes "word"` shows how a technical word or name will be said. The first time downloads 340 MB. Let the student choose. Another engine works too: save `lesson.audio/001.mp3` and so on, one per spoken line. Qwen3-TTS is more lifelike on a strong computer. Built-in system voices sound robotic, so avoid them. Ask before anything that costs money or sends their material to a company. Only the student plays sound, by pressing Start.
