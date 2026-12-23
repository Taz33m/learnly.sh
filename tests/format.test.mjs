import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parse, OPS, equation } from "../skills/learnly/scripts/format.mjs";
import { schedule } from "../skills/learnly/scripts/learnly.mjs";

const HEAD = "# T | S | course=c\n";
const problems = (body, o) => parse(o?.fix ? body : HEAD + body, o).problems.join("\n");
const Q = '? q type concept=k "Why?"\n= Because.\n';

test("the example lesson is clean", () => {
  const r = parse(readFileSync(new URL("../skills/learnly/examples/linking-tables/lesson.txt", import.meta.url), "utf8"));
  assert.deepEqual([r.problems, r.warnings], [[], []]);
});
test("every board action parses", () => {
  const acts = { page: '"P"', box: 'b "x" 700 10', text: 't "x" 10 400', image: "i pic 10 600 100", entity: 'e "E" 10 10 "a;b"', arrow: "a c go", line: "0 0 5 5 id=l head=1", dot: 'pt 5 5 "here"', axes: "g2 700 100 200 200", curve: 'cu "x^2" on=g', area: 'ar "4" "x" on=g over=0,4', math: 'm "\\frac{1}{2}" 10 700', excalidraw: 'ex [{"type":"diamond","x":1,"y":2}]', rel: "a c v 1 0N",
    link: "a c v", end: "a c 01", circle: "a", highlight: "a", underline: "a", note: 'a "n"', cross: "a", check: "a", dim: "a", erase: "a", zoom: "a" };
  assert.deepEqual(Object.keys(acts).sort(), Object.keys(OPS).sort());
  for (const [op, args] of Object.entries(acts)) assert.equal(problems(`A: hello\n@ box a "a" 300 100\n@ box c "c" 300 300\n@ axes g 900 400 200 200\n@ ${op} ${args}\n${Q}`), "", op);
});
test("the end action keeps its target when synced to a word", () => {
  const cue = parse(HEAD + 'A: one two\n@ box a "a" 0 0\n@ box b "b" 400 0\n@ end a b 1N ^two\n').lesson.steps[0].board[2];
  assert.deepEqual([cue.at, cue.when], ["a", 4]);
});
for (const [name, body, want] of [
  ["unknown action", 'A: hi\n@ blob x "y" 1 2', /line 3: unknown board action/],
  ["pointing at nothing", "A: hi\n@ circle x", /"x" is not on the board/],
  ["a new page clears the board", 'A: hi\n@ box x "y" 1 2\n@ page "P"\n@ circle x', /"x" is not on the board/],
  ["word not spoken", 'A: hi\n@ box x "y" 1 2 ^bye', /"bye" is not in the spoken line/],
  ["symbols the voice cannot say", "A: Qd = 100", /the way it is spoken/],
  ["question with no answer", 'A: hi\n? q type concept=k "Why?"', /has no answer/],
  ["drawing question with no drawn answer", 'A: hi\n? q draw concept=k "Draw"\n= words', /needs its answer drawn/],
  ["open quote", 'A: hi\n@ box x "y 1 2', /quotation mark/],
  ["nonsense", "hello", /line 2: not understood/],
  ["a line with nothing to say", "A: Think.\nA: {4}", /line 3: nothing is said/],
  ["board actions with no line after them", 'A: hi\n---\n@ text t "x" 10 10', /need a spoken line after them/],
]) test("reports " + name, () => assert.match(problems(body), want));
test("answer drawings do not leak onto the lesson board", () => assert.match(problems('A: hi\n@ box a "a" 0 0\n? q draw concept=k "D"\n= w\n=@ box z "z" 400 0\nA: next\n@ circle z'), /"z" is not on the board/));
test("warns about overlap and falling off the board", () => {
  const w = parse(HEAD + 'A: hi\n@ box a "a" 0 0\n@ box b "b" 20 10\n@ box c "c" 1550 0\n').warnings.join("\n");
  assert.match(w, /"b" overlaps "a"/); assert.match(w, /"c" runs off/);
});
test("a fix can point at what is already drawn, and cannot ask", () => {
  assert.equal(problems("A: look here\n@ circle s", { fix: true, ids: ["s"] }), "");
  assert.match(problems("A: hi\n" + Q, { fix: true }), /cannot contain a question/);
  assert.match(problems('A: hi\n@ page "P"', { fix: true }), /cannot start a page/);
});
test("misses come back tomorrow, right answers wait longer each time", () => {
  assert.equal(schedule(null, "missed").days, 1);
  assert.equal(schedule(null, "shaky").days, 2);
  const first = schedule(null, "right"); assert.equal(first.days, 4); assert.equal(schedule(first, "right").days, 10);
  assert.equal(schedule({ days: 60, due: 5 }, "skipped").due, 5); // a skip changes nothing
});
test("getting it right again on the same day does not push it away", () => {
  const DAY = 86400000, noon = new Date(2026, 0, 5, 12).getTime(); let x = null;
  const answer = (outcome, at) => { x = { ...schedule(x, outcome, at), log: [...(x?.log || []), { at: new Date(at).toISOString(), outcome }] }; return x; };
  const first = answer("right", noon).due; for (const m of [1, 2, 3]) assert.equal(answer("right", noon + m * 60000).due, first);
  assert.equal(answer("right", noon + 4 * DAY).days, 10); assert.equal(answer("right", noon + 5 * DAY).days, 10); // a day later is too soon to prove much
  assert.equal(answer("missed", noon + 15 * DAY).days, 1); assert.equal(answer("right", noon + 15 * DAY + 60000).days, 1); // still comes back tomorrow
});

test("equations", () => {
  const at = (e, x) => equation(e).map((f) => Number(f(x).toFixed(6)));
  assert.deepEqual([at("2/x", 4), at("-x^2 + 3x - 1", 2), at("2(x+1)(x-1)", 3), at("sqrt(x)*e^0", 9), at("cos(t), sin(t)", 0), at("max(1, 2x)", 3), at("2^-1", 0), at("10 - x/2 - 1", 4)],
    [[0.5], [1], [16], [3], [1, 0], [6], [0.5], [7]]);
  for (const bad of ["2 +", "process.exit(1)", "x)", "foo(x)", "constructor(1)", "1,2,3", "x; y"]) assert.throws(() => equation(bad), /cannot read/, bad);
});
test("things placed on axes land in graph units", () => {
  const [, dot, curve, area] = parse(HEAD + 'A: hi\n@ axes g 100 100 300 600 xrange=0,3 yrange=0,6\n@ dot e 2 1 on=g\n@ curve c "2/x" on=g\n@ area a "6-5/(3-x)" "2/x" on=g over=0.5,2\n').lesson.steps[0].board;
  assert.deepEqual([dot.x, dot.y], [300, 600]);
  assert.equal(curve.parts.length, 1); assert.deepEqual(curve.parts[0][0].map(Math.round), [133, 100]); // enters the top edge at x = 1/3
  assert.equal(area.filled, true); assert.deepEqual(area.parts[0][0], area.parts[0].at(-1));
});
test("a curve with a gap is drawn in pieces", () => assert.equal(parse(HEAD + 'A: hi\n@ axes g 0 0 400 400 xrange=-5,5 yrange=-5,5\n@ curve c "1/x" on=g\n').lesson.steps[0].board[1].parts.length, 2));
test("math keeps its backslashes", () => { const s = parse(HEAD + 'A: hi\n@ math m "\\frac{1}{\\nu}" 0 0\n? q type concept=k "Find $\\nu$"\n= $\\nu$\n').lesson.steps; assert.equal(s[0].board[0].latex, "\\frac{1}{\\nu}"); assert.equal(s[1].prompt, "Find $\\nu$"); });
test("a fix can draw on axes that are already there", () => {
  const ask = parse(HEAD + 'A: hi\n@ axes g 0 0 400 400\n' + Q).lesson.steps[1];
  assert.equal(problems('A: look\n@ dot d 5 5 on=g', { fix: true, ids: ask.ids, graphs: ask.graphs }), "");
  assert.match(problems('A: look\n@ dot d 5 5 on=h', { fix: true, ids: ask.ids, graphs: ask.graphs }), /no axes called "h"/);
});

test("pronunciations are accepted and never spoken", () => { assert.equal(problems("A: Giffen goods\n% Giffen /ɡˈɪfən/\n" + Q), ""); assert.match(problems("A: hi\n% Giffen"), /a pronunciation looks like/); });

test("a lesson says which mode it is", () => {
  assert.equal(parse(HEAD + "A: hi\n" + Q).lesson.mode, "lesson");
  const exam = parse("# T | S | course=c mode=exam time=50\nA: Try $x^2$ (again)\n" + Q); assert.deepEqual([exam.lesson.mode, exam.lesson.course, exam.lesson.time, exam.problems], ["exam", "c", 50, []]); // read, not heard, so symbols are fine
  assert.match(parse("# T | S | course=c | mode=party\nA: hi\n" + Q).problems.join(), /unknown mode "party"/);
});
test("a mark can go on a place instead of a thing", () => {
  const [, mark, plain] = parse(HEAD + "A: hi\n@ axes g 100 100 300 600 xrange=0,3 yrange=0,6\n@ circle 1 3 1 2 on=g\n@ cross 10 20 30 40\n" + Q).lesson.steps[0].board;
  assert.deepEqual([mark.x, mark.y, mark.w, mark.h].map(Math.round), [200, 200, 100, 200]); assert.deepEqual([plain.x, plain.y, plain.w, plain.h], [10, 20, 30, 40]);
  assert.match(problems("A: hi\n@ circle"), /circle x y w h/);
});
test("text in quotes is always text", () => {
  const { lesson, problems } = parse(HEAD + 'A: hi\n@ text eq "y=5" 100 200\n@ dot e 40 20 "x=4"\n@ note eq "v=5"\n' + Q), [a, b, c] = lesson.steps[0].board;
  assert.deepEqual([problems, a.text, a.x, a.y, b.label, c.text], [[], "y=5", 100, 200, "x=4", "v=5"]);
  assert.match(parse(HEAD + 'A: hi\n@ text eq "hi" 100 200 colour=red\n' + Q).problems.join(), /no option "colour"/);
});
test("a board can be set up before anybody speaks", () => {
  const { lesson, problems } = parse(HEAD + '@ page "Start"\n@ box a "A" 100 200\nA: hi\n@ circle a\n' + Q);
  assert.deepEqual([problems, lesson.steps[0].board.map((c) => c.op)], [[], ["page", "box", "circle"]]);
});
test("a picture can be named with its ending", () => {
  const { lesson, problems } = parse(HEAD + "A: hi\n@ image p mine.png 40 120 500\n" + Q, { images: ["mine"] });
  assert.deepEqual([problems, lesson.steps[0].board[0].name], [[], "mine"]);
});
test("a part added later draws its board with its own first line", () => {
  const r = parse(HEAD + `A: Old.\n${Q}A: Old end.\n---\n@ page "New"\n@ text t "x" 10 200\nA: New.\n? r type concept=k points=4 "Now?"\n= Yes.\n`), [, , end, fresh, ask] = r.lesson.steps;
  assert.deepEqual([r.problems, end.board.length, fresh.board.map((c) => c.op), ask.points, ask.prompt], [[], 0, ["page", "text"], 4, "Now?"]);
});
