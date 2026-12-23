// The Learnly lesson format: parsing, checking and board geometry. Used by the script and the player.

// Positional arguments per board action. "id" names a thing so later actions can point at it.
export const OPS = {
  page: ["title"],
  box: ["id", "text", "x", "y", "w", "h"],
  text: ["id", "text", "x", "y"],
  image: ["id", "name", "x", "y", "w"],
  entity: ["id", "name", "x", "y", "attrs"],
  arrow: ["from", "to", "label"],
  line: ["x1", "y1", "x2", "y2"],
  dot: ["id", "x", "y", "label"],
  axes: ["id", "x", "y", "w", "h"],
  curve: ["id", "f"],
  area: ["id", "f", "g"],
  math: ["id", "latex", "x", "y"],
  excalidraw: ["id", "elements"],
  rel: ["a", "b", "verb", "endA", "endB"],
  link: ["a", "b", "verb"],
  end: ["at", "toward", "code"],
  circle: ["target"], highlight: ["target"], underline: ["target"],
  note: ["target", "text"],
  cross: ["target"], check: ["target"], dim: ["target"], erase: ["target"], zoom: ["target"],
};
const REFS = { arrow: ["from", "to"], rel: ["a", "b"], link: ["a", "b"], end: ["at", "toward"] };
for (const op of ["circle", "highlight", "underline", "note", "cross", "check", "dim", "erase", "zoom"]) REFS[op] = ["target"];
const NEEDS = { page: 1, box: 4, text: 4, image: 5, entity: 5, arrow: 2, line: 4, dot: 3, axes: 5, curve: 2, area: 3, math: 4, excalidraw: 2, rel: 5, link: 2, end: 3, note: 2 };
export const MODES = ["lesson", "review", "exam"];
const SPOTS = new Set(["circle", "highlight", "underline", "cross", "check"]); // these also take a place on the board: x y w h
const OPTIONS = new Set(["on", "color", "size", "w", "h", "side", "align", "dashed", "width", "over", "label", "both", "grid", "fill", "shape", "head", "id", "xrange", "yrange", "xticks", "yticks", "xlabel", "ylabel", ...Object.values(OPS).flat()]);
const SAME = { purple: "violet", gray: "grey" };
const NUMERIC = new Set(["x", "y", "w", "h", "x1", "y1", "x2", "y2", "size"]);
const ENDS = new Set(["1", "01", "1N", "0N"]);
const COLORS = new Set(["black", "red", "green", "blue", "orange", "violet", "pink", "grey", "teal", "yellow", "white"]);
const UNSPEAKABLE = /[()[\]/&*_#<>|~^=+{}$\\]|\be\.g\.|\bi\.e\.|\bvs\.|\betc\./g;

// ---- geometry shared with the player
export const textW = (t, size) => Math.max(...String(t).split("\n").map((l) => l.length)) * size * 0.56;
export const textH = (t, size) => String(t).split("\n").length * size * 1.3;
export function wrap(text, maxChars) {
  const out = [];
  for (const para of String(text).split("\n")) {
    let line = "";
    for (const w of para.split(" ")) {
      if (line && (line + " " + w).length > maxChars) { out.push(line); line = w; } else line = line ? line + " " + w : w;
    }
    out.push(line);
  }
  return out.join("\n");
}
export function layout(op) {
  if (op.op === "box") {
    const size = op.size || 26;
    const text = wrap(op.text, op.w ? Math.max(6, Math.floor((op.w - 36) / (size * 0.56))) : 28);
    return { size, text, bbox: { x: op.x, y: op.y, w: op.w || Math.max(140, textW(text, size) + 48), h: Math.max(op.h || 0, textH(text, size) + 34) } };
  }
  if (op.op === "text") {
    const size = op.size || 30, text = op.w ? wrap(op.text, Math.floor(op.w / (size * 0.56))) : op.text;
    return { size, text, bbox: { x: op.x, y: op.y, w: textW(text, size), h: textH(text, size) } };
  }
  if (op.op === "entity") return { bbox: { x: op.x, y: op.y, w: op.w || 250, h: 60 + op.attrs.length * 28 } };
  return null;
}

// ---- graphs: equations become points here, so the player only ever draws paths
const FN = { sin: Math.sin, cos: Math.cos, tan: Math.tan, asin: Math.asin, acos: Math.acos, atan: Math.atan, sqrt: Math.sqrt, exp: Math.exp, ln: Math.log, log: Math.log10, abs: Math.abs,
  floor: Math.floor, ceil: Math.ceil, sign: Math.sign, min: Math.min, max: Math.max };
/** Compile "2/x" or "cos(t), sin(t)" to a list of functions of one variable. Never runs lesson text as code. */
export function equation(src) {
  const toks = src.replace(/\*\*/g, "^").match(/\d*\.?\d+(?:e[+-]?\d+)?|[a-z]+|[-+*/^(),]|\S/gi) || [];
  let i = 0;
  const bad = () => { throw new Error(`cannot read the equation "${src}"${toks[i] ? ` at "${toks[i]}"` : ""}`); };
  const eat = (t) => (toks[i] === t ? (i++, true) : false);
  const sum = () => { let a = product(); for (;;) { if (eat("+")) { const l = a, r = product(); a = (x) => l(x) + r(x); } else if (eat("-")) { const l = a, r = product(); a = (x) => l(x) - r(x); } else return a; } };
  const product = () => { let a = signed(); for (;;) {
    if (eat("*")) { const l = a, r = signed(); a = (x) => l(x) * r(x); } else if (eat("/")) { const l = a, r = signed(); a = (x) => l(x) / r(x); }
    else if (toks[i] && /^[\da-z(.]/i.test(toks[i])) { const l = a, r = power(); a = (x) => l(x) * r(x); } else return a; } }; // 2x, 3(x+1)
  const signed = () => { if (eat("-")) { const a = signed(); return (x) => -a(x); } eat("+"); return power(); };
  const power = () => { const a = atom(); if (!eat("^")) return a; const b = signed(); return (x) => a(x) ** b(x); };
  const atom = () => {
    if (eat("(")) { const a = sum(); if (!eat(")")) bad(); return a; }
    const t = toks[i];
    if (/^[\d.]/.test(t || "")) { i++; return () => Number(t); }
    if (["x", "t"].includes(t)) { i++; return (x) => x; }
    if (t === "pi") { i++; return () => Math.PI; }
    if (t === "e") { i++; return () => Math.E; }
    if (FN[t] && Object.hasOwn(FN, t)) { i++; if (!eat("(")) bad(); const args = [sum()]; while (eat(",")) args.push(sum()); if (!eat(")")) bad(); return (x) => FN[t](...args.map((a) => a(x))); }
    return bad();
  };
  const out = [sum()];
  while (eat(",")) out.push(sum());
  if (i < toks.length || out.length > 2) bad();
  return out;
}
const pair = (cue, k, fallback) => {
  if (cue[k] === undefined) return fallback;
  const v = String(cue[k]).split(",").map(Number);
  if (v.length !== 2 || v.some((n) => !Number.isFinite(n)) || v[0] >= v[1]) throw new Error(`${k} should be two numbers, low then high, such as ${k}=0,10`);
  return v;
};
const toBoard = (g, x, y) => [g.x + ((x - g.xrange[0]) / (g.xrange[1] - g.xrange[0])) * g.w, g.y + g.h - ((y - g.yrange[0]) / (g.yrange[1] - g.yrange[0])) * g.h];
/** Turn a cue placed with on=graph from graph units into board units. */
function place(cue, g) {
  if (cue.op === "curve" || cue.op === "area") {
    const f = equation(cue.f), over = pair(cue, "over", f.length === 2 ? [0, 2 * Math.PI] : g.xrange), n = 240, [lo, hi] = g.yrange, parts = [[]];
    const at = Array.from({ length: n + 1 }, (_, k) => over[0] + ((over[1] - over[0]) * k) / n);
    if (cue.op === "area") {
      const [top] = f, [bottom] = equation(cue.g), clamp = (v) => Math.min(hi, Math.max(lo, v)), ok = at.filter((x) => !Number.isNaN(top(x)) && !Number.isNaN(bottom(x)));
      parts[0] = [...ok.map((x) => toBoard(g, x, clamp(top(x)))), ...ok.reverse().map((x) => toBoard(g, x, clamp(bottom(x))))];
      parts[0].push(parts[0][0]);
    } else {
      const inside = ([x, y]) => x >= g.xrange[0] - 1e-9 && x <= g.xrange[1] + 1e-9 && y >= lo - 1e-9 && y <= hi + 1e-9;
      const point = (t) => (f.length === 2 ? [f[0](t), f[1](t)] : [t, f[0](t)]);
      let was = null;
      for (const t of at) {
        const p = point(t), now = p.every(Number.isFinite) && inside(p);
        if (was && now !== was.now && was.p.every(Number.isFinite) && p.every(Number.isFinite)) { // find where it crosses the edge
          let a = was.t, b = t;
          for (let k = 0; k < 30; k++) { const m = (a + b) / 2; if (inside(point(m)) === was.now) a = m; else b = m; }
          const e = point(now ? b : a);
          if (inside(e)) { if (now) parts.push([]); parts.at(-1).push(toBoard(g, ...e)); }
        } else if (now && was && !was.now) parts.push([]);
        if (now) parts.at(-1).push(toBoard(g, ...p));
        was = { t, p, now };
      }
    }
    const { f: _f, g: _g, over: _o, ...rest } = cue;
    const drawn = parts.filter((p) => p.length > 1).map((p) => p.map((q) => q.map((v) => Math.round(v * 10) / 10)));
    if (!drawn.length) throw new Error(`"${cue.f}" is never inside this graph's xrange and yrange`);
    return { ...rest, op: "path", filled: cue.op === "area", parts: drawn };
  }
  const out = { ...cue }, sx = g.w / (g.xrange[1] - g.xrange[0]), sy = g.h / (g.yrange[1] - g.yrange[0]);
  for (const [a, b] of [["x", "y"], ["x1", "y1"], ["x2", "y2"]]) if (cue[a] !== undefined) [out[a], out[b]] = toBoard(g, cue[a], cue[b]);
  if ((cue.op === "box" || cue.spot) && cue.w) out.w = cue.w * sx;
  if ((cue.op === "box" || cue.spot) && cue.h) { out.h = cue.h * sy; out.y -= out.h; } // on a graph it covers y up to y + h
  return out;
}

// ---- parsing
function tokens(s, raw) {
  const out = []; out.quoted = new Set(); // a token in quotes is always text, even "y=5"
  const re = /\s*((?:[^\s"]|"(?:[^"\\]|\\.)*")+)/gy;
  let m;
  while ((m = re.exec(s))) { if (m[1][0] === '"') out.quoted.add(out.length); out.push(m[1].replace(/"((?:[^"\\]|\\.)*)"/g, (_, q) => raw ? q.replace(/\\"/g, '"') : q.replace(/\\n/g, "\n").replace(/\\(.)/g, "$1"))); }
  if ((s.match(/(?<!\\)"/g) || []).length % 2) throw new Error("a quotation mark is not closed");
  return out;
}

function parseCue(src) {
  const native = /^excalidraw\s+(\S+)\s+(\[[\s\S]*\])\s*(?:\^(\S+))?$/.exec(src);
  if (native) {
    let elements;
    try { elements = JSON.parse(native[2]); } catch (e) { throw new Error(`excalidraw: not valid JSON (${e.message})`); }
    return { op: "excalidraw", id: native[1], elements, word: native[3] };
  }
  const all = tokens(src, src.startsWith("math")), [op, ...rest] = all; // LaTeX keeps its backslashes
  const names = OPS[op];
  if (!names) throw new Error(`unknown board action "${op}". Known: ${Object.keys(OPS).join(", ")}`);
  const cue = { op }, pos = [];
  rest.forEach((t, i) => {
    const kv = /^([a-z]\w*)=(?!=)([\s\S]*)$/i.exec(t);
    if (all.quoted.has(i + 1)) pos.push(t);
    else if (t.startsWith("^")) cue.word = t.slice(1);
    else if (kv) { if (!OPTIONS.has(kv[1])) throw new Error(`${op} has no option "${kv[1]}". Put text in quotes`); cue[kv[1]] = kv[2]; }
    else pos.push(t);
  });
  if (cue.color) cue.color = SAME[cue.color] || cue.color;
  if (SPOTS.has(op) && pos.length === 4 && pos.every((v) => Number.isFinite(Number(v)))) { [cue.x, cue.y, cue.w, cue.h] = pos.splice(0).map(Number); cue.spot = true; }
  if (pos.length > names.length) throw new Error(`too many arguments for ${op}. Use: ${op} ${names.join(" ")}. Put text in quotes`);
  pos.forEach((v, i) => { cue[names[i]] = v; });
  const missing = names.slice(0, NEEDS[op] ?? names.length).filter((n) => cue[n] === undefined && !cue.spot);
  if (missing.length) throw new Error(`${op} is missing ${missing.join(", ")}. Use: ${op} ${names.join(" ")}${SPOTS.has(op) ? `, or ${op} x y w h` : ""}`);
  for (const k of Object.keys(cue)) if (NUMERIC.has(k)) {
    cue[k] = Number(cue[k]);
    if (!Number.isFinite(cue[k])) throw new Error(`${op}: ${k} must be a number`);
  }
  if (op === "rel" && !(ENDS.has(cue.endA) && ENDS.has(cue.endB))) throw new Error("rel ends must be 1, 01, 1N or 0N");
  if (op === "end" && !ENDS.has(cue.code)) throw new Error("end code must be 1, 01, 1N or 0N");
  if (cue.color && !COLORS.has(cue.color)) throw new Error(`unknown color "${cue.color}". Known: ${[...COLORS].join(", ")}`);
  if (op === "axes") { cue.xrange = pair(cue, "xrange", [0, 10]); cue.yrange = pair(cue, "yrange", [0, 10]); }
  if ((op === "curve" || op === "area") && !cue.on) throw new Error(`${op} needs on=<axes id>`);
  if (op === "excalidraw") throw new Error("use: excalidraw id [ ...elements as JSON... ]");
  if (op === "entity") cue.attrs = String(cue.attrs).split(";").map((a) => a.trim()).filter(Boolean);
  return cue;
}

/**
 * Parse a lesson, or with {fix: true, ids} a short fix that may point at things already on the board.
 * silent: the lines are read, not heard, so they may contain symbols and $LaTeX$.
 * Returns { lesson: {title, summary, course, mode, steps}, problems, warnings }.
 */
export function parse(source, { fix = false, ids = [], graphs: given = {}, placed: there = [], images = null, silent = false } = {}) {
  const problems = [], warnings = [], steps = [], early = [];
  let head = null, graphs = { ...given }, known = new Set(ids), placed = new Map(there), last = null, ask = null, said = 0, from = 0;
  const askIds = new Set();

  const board = (cue, n) => {
    if (cue.op === "page") { known = new Set(); placed = new Map(); graphs = {}; }
    if (cue.op === "axes") graphs[cue.id] = { x: cue.x, y: cue.y, w: cue.w, h: cue.h, xrange: cue.xrange, yrange: cue.yrange };
    if (cue.on) {
      if (!graphs[cue.on]) throw new Error(`there are no axes called "${cue.on}" on the board`);
      const put = place(cue, graphs[cue.on]);
      for (const k of Object.keys(cue)) delete cue[k];
      Object.assign(cue, put);
    }
    for (const k of REFS[cue.op] || []) {
      if (cue[k] !== undefined && !known.has(cue[k]) && !(cue.op === "zoom" && cue[k] === "page"))
        problems.push(`line ${n}: "${cue[k]}" is not on the board at this point`);
    }
    if (cue.op === "image" && images && !images.includes(cue.name)) cue.name = cue.name.replace(/\.\w+$/, "");
    if (cue.op === "image" && images && !images.includes(cue.name)) problems.push(`line ${n}: no image "${cue.name}" in the lesson's img folder`);
    const box = layout(cue)?.bbox;
    if (box) {
      if (box.x < 0 || box.y < 0 || box.x + box.w > 1600 || box.y + box.h > 900)
        warnings.push(`line ${n}: "${cue.id}" runs off the 1600 x 900 board (it ends at ${Math.round(box.x + box.w)}, ${Math.round(box.y + box.h)})`);
      for (const [id, b] of placed) {
        const w = Math.min(box.x + box.w, b.x + b.w) - Math.max(box.x, b.x), h = Math.min(box.y + box.h, b.y + b.h) - Math.max(box.y, b.y);
        if (w > 8 && h > 8) warnings.push(`line ${n}: "${cue.id}" overlaps "${id}"`);
      }
      placed.set(cue.id, box);
    }
    if (cue.op === "erase") { known.delete(cue.target); placed.delete(cue.target); }
    if (cue.id) known.add(cue.id);
  };

  const closeAsk = () => {
    if (ask && !ask.ref) problems.push(`line ${ask.at}: question "${ask.id}" has no answer. Add a line starting with "="`);
    if (ask && ask.kind === "draw" && !ask.refBoard.length) problems.push(`line ${ask.at}: draw question "${ask.id}" needs its answer drawn. Add "=@" lines`);
    if (ask) { known = ask.before; graphs = ask.graphs; }
    ask = null;
  };

  source.split(/\r?\n/).forEach((raw, i) => {
    const n = i + 1, line = raw.trim();
    if (!line) return;
    try {
      if (line === "---" && !fix) { closeAsk(); last = null; from = 0; } // a part that was added later starts here
      else if (line.startsWith("#")) {
        if (head || fix) return;
        const [title, summary, ...more] = line.replace(/^#+\s*/, "").split("|").map((p) => p.trim()), rest = more.flatMap((p) => p.split(/\s+(?=\w+=)/));
        const course = rest.map((p) => /^course=(.+)$/.exec(p)?.[1]).find(Boolean);
        const mode = rest.map((p) => /^mode=(.+)$/.exec(p)?.[1]).find(Boolean) || "lesson";
        const time = Number(rest.map((p) => /^time=(\d+)$/.exec(p)?.[1]).find(Boolean)) || undefined; // minutes, for an exam
        head = { title, summary: summary || "", course, mode, time };
        if (!MODES.includes(mode)) problems.push(`line ${n}: unknown mode "${mode}". Known: ${MODES.join(", ")}`);
        silent ||= mode === "exam";
        if (!summary || !course) problems.push(`line ${n}: the first line should be "# Title | One-sentence summary | course=name"`);
      } else if (line.startsWith("%")) {
        if (!/^%\s*\S.*?\s*\/[^/]+\/$/.test(line)) throw new Error("a pronunciation looks like: % Giffen /ɡˈɪfən/");
      } else if (line.startsWith("@")) {
        if (ask) throw new Error('board actions after a question start with "=@"');
        const cue = parseCue(line.slice(1).trim());
        if (fix && cue.op === "page") throw new Error("a fix is drawn on the board the student is looking at, so it cannot start a page. The drawn answer appears by itself after a second miss");
        if (!last) { // drawn as the first line starts
          if (cue.word) throw new Error(`"^${cue.word}" needs its spoken line above it`);
          board(cue, n); early.push(cue); return;
        }
        if (cue.word) {
          const hay = last.text.toLowerCase(), word = cue.word.toLowerCase().replace(/[.,?!;:]+$/, "");
          let at = hay.indexOf(word, from);
          if (at < 0) at = hay.indexOf(word);
          if (at < 0) problems.push(`line ${n}: the word "${cue.word}" is not in the spoken line above`);
          else { cue.when = at; from = at; }
        }
        board(cue, n);
        last.board.push(cue);
      } else if (line.startsWith("?")) {
        if (fix) throw new Error("a fix cannot contain a question");
        closeAsk();
        if (!steps.length || early.length) throw new Error("a question needs a spoken line before it");
        const [id, kind, ...rest] = tokens(line.slice(1).trim(), true);
        const concept = rest.map((t) => /^concept=(.+)$/.exec(t)?.[1]).find(Boolean), worth = rest.map((t) => /^points=(\d+)$/.exec(t)?.[1]).find(Boolean), prompt = rest.filter((t) => !/^(concept|points)=/.test(t)).join(" ");
        if (!["type", "draw"].includes(kind) || !concept || !prompt) throw new Error('use: ? id type|draw concept=name "What the student should do", and points=4 on an exam');
        if (askIds.has(id)) throw new Error(`question id "${id}" is used twice`);
        askIds.add(id);
        ask = { type: "ask", id, kind, concept, prompt, points: Number(worth) || undefined, ref: "", refBoard: [], mistakes: [], at: n, ids: [...known], graphs: { ...graphs }, placed: [...placed], before: new Set(known) };
        steps.push(ask);
      } else if (line.startsWith("=@")) {
        if (!ask) throw new Error('"=@" belongs under a question');
        const cue = parseCue(line.slice(2).trim());
        const keep = placed; placed = new Map(placed);
        board(cue, n);
        placed = keep;
        ask.refBoard.push(cue);
      } else if (line.startsWith("=")) {
        if (!ask) throw new Error('"=" belongs under a question');
        ask.ref = (ask.ref + " " + line.slice(1).trim()).trim();
      } else if (line.startsWith("~")) {
        if (!ask) throw new Error('"~" belongs under a question');
        ask.mistakes.push(...line.slice(1).split("|").map((m) => m.trim()).filter(Boolean));
      } else {
        const m = /^([AM]):\s+(.*?)\s*(?:\{(\d+(?:\.\d+)?)\})?$/.exec(line);
        if (!m) throw new Error('not understood. Spoken lines start with "A: " or "M: "');
        closeAsk();
        if (!/[\p{L}\p{N}]/u.test(m[2])) throw new Error("nothing is said here. Put the pause at the end of the line above, such as {4}");
        const bad = silent ? null : m[2].match(UNSPEAKABLE);
        if (bad) problems.push(`line ${n}: write "${[...new Set(bad)].join(" ")}" the way it is spoken`);
        last = { type: "say", who: m[1], text: m[2], pause: Number(m[3] || 0), n: ++said, board: early.splice(0) };
        from = 0;
        steps.push(last);
      }
    } catch (e) { problems.push(`line ${n}: ${e.message}`); }
  });
  closeAsk();
  if (early.length && said) problems.push("the last board actions need a spoken line after them");
  for (const s of steps) if (s.type === "ask") { delete s.before; delete s.at; }
  if (!fix) {
    if (!head) problems.unshift('line 1: start with "# Title | One-sentence summary | course=name"');
    if (!askIds.size) warnings.push("no questions yet: a lesson needs the student to do something");
  }
  if (!said) problems.push("nothing is spoken");
  const words = steps.reduce((t, s) => t + (s.text ? s.text.split(/\s+/).length : 0), 0);
  return { lesson: { ...(head || {}), steps, minutes: Math.max(1, Math.round(words / 185)), words }, problems, warnings };
}
