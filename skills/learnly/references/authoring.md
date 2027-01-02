# Authoring sessions

All paths are relative to the skill or study folder as indicated in SKILL.md.

## The file

`learnly/<course>/<topic>/lesson.txt`, a new one for each session. `SKILL/examples/linking-tables/` is a complete one.

```
# Title | One-sentence summary | course=econ-101 mode=lesson
A: Spoken line, written the way it is said aloud. {2}     {2} waits 2 seconds
@ curve d "10 - 2x" on=g color=blue ^spoken               draws as "spoken" is said
M: Next line.
? shift draw concept=demand-shift "Show what happens when income rises."
= The full correct answer, and what may vary.
=@ curve d2 "13 - 2x" on=g                                the answer, drawn
~ A likely mistake | Another
% Giffen /ɡˈɪfən/                                         only if the voice says a word wrong
```

The title and summary are on the cover, so they should not give the answer away. `@` lines belong to the spoken line above them. Those before the first line are drawn as it starts.

A question is `type` or `draw`: what you expect, since students can always do both. `=` is what you will judge against. `=@` is required for `draw`, and is drawn when they see the answer: after a second miss, or when they compare it themselves. What they know is kept by `concept=`, so reuse the name. Prompts, answers, replies, and the lines of an `exam`, can contain `$LaTeX$`, and "$8 to $10" stays money.

**Fixes** are 1 to 3 spoken lines, with drawing, added to the board the student is looking at. For a lesson, prepare `fixes/<question>-hint.txt` and `fixes/<question>-answer.txt` before opening, and they play instantly, in the recorded voices. The `=@` drawing is already there when the answer fix plays, so point at it. If you are waiting when they ask for a hint, the event gives you your `preparedHint` to send with `--fix`, or write a better one for what they wrote. Keep replies you write during a session outside `fixes/`.

A `--then` part is written like a lesson without its first line, and plays after the last line. Once a session is open, add to it only this way: other edits show after a reload.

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
| `circle` `underline` `highlight` `cross` `check` | a target id, or a place, marked exactly: `circle x y w h`. On a graph that covers x to x+w and y to y+h |
| `dim` `erase` `zoom` | a target id |
| `image id name x y w` | a file in `img/` beside the lesson |
| `entity` `rel` `link` `end` | database diagrams, as in the example |
| `excalidraw id [ … ]` | any [Excalidraw elements](https://docs.excalidraw.com/docs/@excalidraw/excalidraw/api/excalidraw-element-skeleton) as JSON on one line, for everything else |

`on=g` puts anything with coordinates in the units of axes `g`. Every action takes `^word` and `color=` (black, red, green, blue, orange, violet, pink, grey, teal, yellow; the student's pen is purple). Without `^word` it appears as the line starts, so time anything that would give an answer away. Start a new `page` after a drawn question.
