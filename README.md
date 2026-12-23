<p align="center"><img src="site/img/logo.svg" width="360" alt="Learnly"></p>

**Learnly (learnly.sh) is a free, open-source AI tutor skill for Claude Code and Codex.** Give your agent a syllabus or a textbook, and it teaches you. Two hosts talk you through it on a live whiteboard, stop to make you answer, look at what you wrote or drew, and help you fix what you missed.

[**Play the example lesson**](https://taz33m.github.io/learnly.sh/demo/) in your browser, or see [the website](https://taz33m.github.io/learnly.sh/).

[![A student marks the wrong gap on a graph. Adam circles the mistake on the student's own line, and the student fixes it.](site/img/loop.webp)](https://taz33m.github.io/learnly.sh/#lesson)

## Set up

Paste this to your agent:

```
set up https://taz33m.github.io/learnly.sh/setup.md
```

Or install it yourself, either way:

```bash
npx skills add Taz33m/learnly.sh                 # Claude Code, Codex and other agents
claude plugin marketplace add Taz33m/learnly.sh && claude plugin install learnly@learnly-sh
```

You need [Node](https://nodejs.org) 20 or later and [uv](https://docs.astral.sh/uv/), on Mac, Windows or Linux. Then ask:

> Here's my syllabus. Teach me what's due this week.

The first lesson downloads a voice model once, about 340 MB.

## Say what you need

| You say | You get |
|---|---|
| "Teach me price ceilings." | **A lesson.** Two hosts talk it through while they draw, and stop to make you answer. |
| "Quiz me, I've got ten minutes." | **A review.** The ideas you are about to forget, mixed up, in situations you have not seen. |
| "Midterm's Tuesday. Test me." | **A practice exam.** Your course's kind of questions, silent until you hand it in, then marked on your own drawings. |

All three share one memory of what you missed and what you wrote, so each one makes the next one fit you better.

## How it works

Learnly is a skill. Your agent writes each session as a text file, and Learnly gives it everything else:

- **A player** with two voices and a live Excalidraw whiteboard
- **Things to draw with**: graphs from equations, LaTeX math, diagrams, and any Excalidraw shape
- **A way to see its own boards**, so it can fix mistakes before you see them
- **Your answers**, typed or drawn, and a way to reply on the same board
- **A review schedule** that brings back what you missed

Lessons, recordings and progress stay on your computer. Your agent's provider sees the files and answers you give it. The whiteboard and math code load from the internet.

AI makes mistakes. If a lesson disagrees with your textbook, trust the book.

## Work on it

```bash
npm install
npm test         # the file format and the voice script
npm run smoke    # plays lessons, a review and exams in a silent Chrome, as both student and tutor
npm run site     # builds the website into _site
```

## Credits

Whiteboard by [Excalidraw](https://github.com/excalidraw/excalidraw) (MIT). Math by [MathJax](https://www.mathjax.org) (Apache 2.0). Voices by [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M) (Apache 2.0) through [kokoro-onnx](https://github.com/thewh1teagle/kokoro-onnx) (MIT). Website type is [Hanken Grotesk](https://github.com/marcologous/hanken-grotesk) (OFL 1.1). Learnly is [MIT licensed](LICENSE).
