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
  assert.equal(schedule({ days: 60 }, "skipped").days, 1);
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
