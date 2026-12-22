# Set up Learnly

Learnly is a skill that lets you, the student's AI agent, teach them on a live whiteboard: https://github.com/Taz33m/learnly.sh

1. Download it and copy `skills/learnly` into your skills folder, replacing any older copy. That is `~/.claude/skills/learnly` for Claude Code and `~/.agents/skills/learnly` for Codex.

   ```bash
   git clone --depth 1 https://github.com/Taz33m/learnly.sh
   ```

2. Check for Node 20 or later (`node --version`) and uv (`uv --version`). If one is missing, ask the student before you install it. They come from https://nodejs.org and https://docs.astral.sh/uv/.

3. Read `SKILL.md` in the folder you just copied. You can use it right away, without a restart.

4. Ask the student for a syllabus, slides or a textbook, and what they want to learn first.
