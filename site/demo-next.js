// Only a fixed topic label and the student's self-assessment cross this boundary.
// Do not read or copy the contents of a drawing, answer, or local storage.
window.learnlyDemoNext = (container, results) => {
  const topics = [
    ["both", "many-to-many relationships"],
    ["qty", "junction tables"],
  ];
  const ratings = topics.map(([id, label]) => {
    const attempt = results.find((r) => r.id === id);
    const status = !attempt ? "not tried" : attempt.outcome === "missed" ? "missed"
      : attempt.hints > 0 ? "used a hint" : attempt.outcome === "right" ? "got it on my own" : "needs practice";
    return { label, status };
  });
  const priority = ["missed", "used a hint", "needs practice", "not tried", "got it on my own"];
  const target = [...ratings].sort((a, b) => priority.indexOf(a.status) - priority.indexOf(b.status))[0];
  const review = target.status === "got it on my own" ? "both ideas together" : target.label;
  const prompt = [
    "Use Learnly to quiz me on " + review + " with a new database example.",
    "Here’s how I marked the example lesson.",
    ...ratings.map(({ label, status }) => "• " + label + " — " + status),
    "Let me draw my answer before you show the solution.",
    "If the skill isn’t installed, check https://taz33m.github.io/learnly.sh/setup.md first.",
  ].join("\n");

  const title = document.createElement("strong");
  title.textContent = "Next, try " + review;
  const instruction = document.createElement("p");
  instruction.textContent = "Paste this into Codex or Claude Code. Your answers and drawings stay out of the prompt.";
  const preview = document.createElement("textarea");
  preview.setAttribute("aria-label", "Your next lesson prompt");
  preview.readOnly = true;
  preview.value = prompt;
  preview.rows = 5;
  preview.style.cssText = "box-sizing:border-box;width:100%;font-size:15px;line-height:1.4;resize:vertical";
  const copy = document.createElement("button");
  copy.type = "button";
  copy.className = "btn main";
  copy.textContent = "Copy next lesson";
  const status = document.createElement("span");
  status.setAttribute("role", "status");
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(prompt);
      status.textContent = "Copied";
    } catch {
      preview.focus();
      preview.select();
      status.textContent = "Select Copy to take the prompt with you.";
    }
  };
  container.replaceChildren(title, instruction, preview, copy, status);
};
