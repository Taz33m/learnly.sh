# Learnly · Whiteboard tutor for Claude Code and Codex

[Try the graph](https://taz33m.github.io/learnly.sh/) · [Draw an answer](https://taz33m.github.io/learnly.sh/demo/#draw) · [Hear the lesson](https://taz33m.github.io/learnly.sh/demo/) · [Read the skill](SKILL.md)

At $6, buyers want 40 units. Sellers have 20. You mark the shortage from 0 to 40. **Which end of your line should move?**

[![A tutor marks the endpoint on the student's own supply and demand graph.](https://raw.githubusercontent.com/Taz33m/learnly.sh/main/site/img/loop.webp)](https://taz33m.github.io/learnly.sh/#lesson)

Give your agent lecture slides or notes. Two voices teach one idea, then stop while you draw. Your agent can mark the misplaced endpoint on your sketch and ask you to try again. The public demo lets you compare your own answer. Live feedback requires the installed skill.

## Try it with your own notes

Run this in a study folder with Node 22.20 or newer. Keep one or both agent names. If you already have Learnly or whiteboard-tutor, use that copy.

```sh
npx skills@1.13.1 add Taz33m/learnly.sh --skill learnly --rename whiteboard-tutor -a codex claude-code
```

> Give me a ten-minute mock exam on price controls from my notes. Include one graph I have to draw. Wait until I hand it in to show my marks. Then retest my weakest idea with different numbers.

The included [database lesson](examples/linking-tables/lesson.txt) has recorded narration. New voice recordings need a one-time model download of about 340 MB. Silent practice exams skip that step. The board uses online libraries. Your agent provider can see the material you share with it.

[Setup and offline checks](https://taz33m.github.io/learnly.sh/setup.md) · [Project and limitations](https://github.com/Taz33m/learnly.sh) · [MIT license](https://github.com/Taz33m/learnly.sh/blob/main/LICENSE)
