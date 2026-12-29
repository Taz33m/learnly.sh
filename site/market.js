// This one worked example has fixed feedback. The full player handles freehand answers.
const ranges = [
  [54, 314, "That covers everyone who wants to buy. Some of them get a unit. Where does supply run out?"],
  [184, 314, "Yes. Buyers want 40 units and sellers offer 20. The gap is the 20 orders that go unfilled."],
  [184, 444, "You started at supply. Follow the $6 line to the blue demand curve to find where the gap ends."],
];
const options = document.querySelectorAll("[data-range]");
const feedback = document.querySelector(".response");
const reset = document.querySelector("#restart");
const start = feedback.textContent;
function mark(index) {
  const picked = ranges[index];
  options.forEach((b, i) => b.setAttribute("aria-pressed", i === index));
  document.querySelector("#choice-line").setAttribute("d", picked ? `M${picked[0]} 118 H${picked[1]}` : "");
  document.querySelector("#fix-line").setAttribute("d", index === 1 ? "M184 129 v6 H314 v-6 M237 156 l8 8 17-19" : "");
  feedback.textContent = picked ? picked[2] : start;
  reset.hidden = !picked;
}
options.forEach((b, i) => b.addEventListener("click", () => mark(i)));
reset.addEventListener("click", () => { mark(-1); options[0].focus(); });
