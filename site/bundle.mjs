// The website distributes the same skill as the GitHub install with --rename whiteboard-tutor.
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { strToU8, zipSync } from "fflate";

export function bundle(skill, out, recordings) {
  const name = "whiteboard-tutor";
  const source = readFileSync(join(skill, "SKILL.md"), "utf8");
  const header = /^---\r?\nname: learnly\r?\ndescription: ([^\r\n]+)\r?\n---/.exec(source);
  if (!header) throw new Error("Check SKILL.md metadata before packaging Learnly");
  const files = {
    "SKILL.md": strToU8(source.replace("name: learnly", "name: " + name)),
    LICENSE: readFileSync(join(skill, "../../LICENSE")),
  };
  // Never sweep a study folder, tool cache or a student's drafts into the package.
  for (const path of ["README.md", "JANE-STREET-LICENSE.md", "references/authoring.md", "references/mastery.md",
    "scripts/mastery.mjs", "agents/openai.yaml", "player/index.html", "scripts/learnly.mjs",
    "scripts/format.mjs", "scripts/handoff.mjs", "scripts/voice.py"]) {
    files[path] = readFileSync(join(skill, path));
  }
  for (const [stem, lines] of recordings) {
    if (!/^(lesson|fixes\/[a-z0-9_-]+)$/.test(stem)) throw new Error("Invalid example path");
    const base = "examples/linking-tables/" + stem;
    for (const suffix of [".txt", ".audio/lines.json", ...lines.map(n => ".audio/" + String(n).padStart(3, "0") + ".mp3")]) {
      files[base + suffix] = readFileSync(join(skill, base + suffix));
    }
  }
  // A fixed local ZIP timestamp makes identical inputs produce identical bytes.
  const bytes = zipSync(files, { mtime: new Date(2000, 0, 1) });
  const hash = createHash("sha256").update(bytes).digest("hex");
  const index = {
    $schema: "https://schemas.agentskills.io/discovery/0.2.0/schema.json",
    skills: [{ name, description: header[1], type: "archive", url: name + ".zip", digest: "sha256:" + hash }],
  };
  const folder = join(out, ".well-known/agent-skills");
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, name + ".zip"), bytes);
  writeFileSync(join(folder, "index.json"), JSON.stringify(index, null, 2) + "\n");
}
