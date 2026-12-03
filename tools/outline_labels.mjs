// For trail maps whose run names are drawn as letter outlines rather than as text (Copper Mountain): finds
// the names by their shapes. Used by tools/build_copper.mjs.
//   shapesOf(pdf)        every shape painted on page 1, in PDF points with the origin top-left, plus the
//                        little text that is real text
//   findLabels(shapes)   letters -> words (letters that nearly touch) -> labels (words that follow on from
//                        each other, with the dots and difficulty symbols printed between and after them)
//   hitShape(line, h)    a label's line of letters as the app's tappable shape: one box if the name is
//                        printed straight, a chain of small boxes if it follows a bend
import { readFileSync } from 'node:fs';
import { getDocument, OPS } from 'pdfjs-dist/legacy/build/pdf.mjs';

export async function shapesOf(file) {
  const pdf = await getDocument({ data: new Uint8Array(readFileSync(file)) }).promise;
  const page = await pdf.getPage(1);
  const vp = page.getViewport({ scale: 1 }), pageH = vp.height;
  const ol = await page.getOperatorList();
  const mul = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
  let ctm = [1, 0, 0, 1, 0, 0], st = { stroke: null, fill: null, w: 1, dash: false }, path = [], sub = null;
  const stack = [], shapes = [];
  const P = (x, y) => [ctm[0] * x + ctm[2] * y + ctm[4], pageH - (ctm[1] * x + ctm[3] * y + ctm[5])];
  const add = (...pts) => { if (!sub) { sub = []; path.push(sub); } sub.push(...pts); };
  const emit = kind => {
    const subs = path.filter(s => s.length > 1);
    if (subs.length) {
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (const s of subs) for (const p of s) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }
      const scale = Math.sqrt(Math.abs(ctm[0] * ctm[3] - ctm[1] * ctm[2]));
      shapes.push({ kind, fill: st.fill, stroke: st.stroke, w: +(st.w * scale).toFixed(2), dash: st.dash, subs, box: [x0, y0, x1, y1] });
    }
    path = []; sub = null;
  };
  ol.fnArray.forEach((f, k) => {
    const a = ol.argsArray[k];
    if (f === OPS.save || f === OPS.paintFormXObjectBegin) { stack.push([ctm, { ...st }]); if (f !== OPS.save && a[0]) ctm = mul(ctm, a[0]); }
    else if (f === OPS.restore || f === OPS.paintFormXObjectEnd) { const s = stack.pop(); if (s) [ctm, st] = s; }
    else if (f === OPS.transform) ctm = mul(ctm, a);
    else if (f === OPS.setStrokeRGBColor) st.stroke = [a[0], a[1], a[2]].join(',');
    else if (f === OPS.setFillRGBColor) st.fill = [a[0], a[1], a[2]].join(',');
    else if (f === OPS.setLineWidth) st.w = a[0];
    else if (f === OPS.setDash) st.dash = !!(a[0] && a[0].length);
    else if (f === OPS.constructPath) {
      const [ops, c] = a; let i = 0;
      for (const op of ops) {
        if (op === OPS.moveTo) { sub = [P(c[i], c[i + 1])]; path.push(sub); i += 2; }
        else if (op === OPS.lineTo) { add(P(c[i], c[i + 1])); i += 2; }
        else if (op === OPS.curveTo) { // a few points along the curve, so a shape's outline is followed closely
          const p0 = sub?.[sub.length - 1], p1 = P(c[i], c[i + 1]), p2 = P(c[i + 2], c[i + 3]), p3 = P(c[i + 4], c[i + 5]);
          if (p0) for (const t of [0.25, 0.5, 0.75]) { const u = 1 - t; add([u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0], u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]]); }
          add(p3); i += 6;
        } else if (op === OPS.curveTo2 || op === OPS.curveTo3) { add(P(c[i + 2], c[i + 3])); i += 4; }
        else if (op === OPS.rectangle) { const [x, y, w, h] = c.slice(i, i + 4); path.push([P(x, y), P(x + w, y), P(x + w, y + h), P(x, y + h), P(x, y)]); sub = null; i += 4; }
        else if (op === OPS.closePath && sub) sub.push(sub[0]);
      }
    } else if ([OPS.stroke, OPS.closeStroke].includes(f)) emit('stroke');
    else if ([OPS.fill, OPS.eoFill, OPS.fillStroke, OPS.eoFillStroke, OPS.closeFillStroke].includes(f)) emit('fill');
    else if (f === OPS.endPath) { path = []; sub = null; }
  });
  const seen = new Set();
  const text = (await page.getTextContent()).items.filter(i => i.str.trim()).map(i => {
    const [ta, tb, tc, td, te, tf] = i.transform;
    return { s: i.str.trim(), x: te, y: pageH - tf, h: Math.hypot(tc, td), w: i.width, rot: Math.atan2(tb, ta) * 180 / Math.PI };
  }).filter(i => { const k = i.s + '|' + i.x.toFixed(1) + '|' + i.y.toFixed(1); return seen.has(k) ? false : seen.add(k); }); // printed twice
  return { shapes, text, page, W: vp.width, H: pageH };
}

// families: { 'r,g,b': 'black' | 'blue' | ... } the fill colors names are drawn in; h: the height of a capital letter
export function findLabels(shapes, { families, h, wordLink = 0.5, chainGap = 2.0, maxGlyph = 2.4 }) {
  const size = s => Math.max(s.box[2] - s.box[0], s.box[3] - s.box[1]);
  let glyphs = shapes.filter(s => s.kind === 'fill' && families[s.fill] && size(s) <= maxGlyph * h)
    .map(s => ({ fam: families[s.fill], subs: s.subs, box: s.box, c: [(s.box[0] + s.box[2]) / 2, (s.box[1] + s.box[3]) / 2], size: size(s) }));
  // the same letter drawn twice (a shadow layer under it): keep one
  glyphs = glyphs.filter((g, i) => !glyphs.slice(0, i).some(o => o.fam === g.fam && Math.hypot(o.c[0] - g.c[0], o.c[1] - g.c[1]) < 0.2 * h && Math.abs(o.size - g.size) < 0.3 * h));
  const boxGap = (a, b) => Math.hypot(Math.max(0, a.box[0] - b.box[2], b.box[0] - a.box[2]), Math.max(0, a.box[1] - b.box[3], b.box[1] - a.box[3]));
  const ptGap = (a, b) => { let m = 1e9; for (const s of a.subs) for (const p of s) for (const t of b.subs) for (const q of t) { const d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (d < m) m = d; } return m; };
  const union = n => { const p = Array.from({ length: n }, (_, i) => i); const f = i => (p[i] === i ? i : (p[i] = f(p[i]))); return { f, join: (a, b) => { p[f(a)] = f(b); } }; };
  const U = union(glyphs.length);
  for (let i = 0; i < glyphs.length; i++) for (let j = i + 1; j < glyphs.length; j++) {
    const a = glyphs[i], b = glyphs[j];
    if (a.fam === b.fam && boxGap(a, b) <= wordLink * h && ptGap(a, b) <= wordLink * h) U.join(i, j);
  }
  const byRoot = {};
  glyphs.forEach((g, i) => (byRoot[U.f(i)] ||= []).push(g));
  // Put a group of letters in order: start at the one furthest from the middle, then always the nearest one left
  const order = gs => {
    if (gs.length < 2) return gs;
    const m = [gs.reduce((t, g) => t + g.c[0], 0) / gs.length, gs.reduce((t, g) => t + g.c[1], 0) / gs.length];
    let cur = gs.reduce((a, b) => (Math.hypot(a.c[0] - m[0], a.c[1] - m[1]) > Math.hypot(b.c[0] - m[0], b.c[1] - m[1]) ? a : b));
    const left = new Set(gs); left.delete(cur); const out = [cur];
    while (left.size) { let best = null, bd = 1e9; for (const g of left) { const d = Math.hypot(g.c[0] - cur.c[0], g.c[1] - cur.c[1]); if (d < bd) { bd = d; best = g; } } out.push(best); left.delete(best); cur = best; }
    return out;
  };
  const words = Object.values(byRoot).map(order);
  // Words (and lone dots or symbols) whose ends are close and in line belong to one label
  const unit = (a, b) => { const v = [a[0] - b[0], a[1] - b[1]], l = Math.hypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; };
  const endsOf = w => (w.length === 1 ? [{ p: w[0].c, d: null }] : [{ p: w[0].c, d: unit(w[0].c, w[Math.min(2, w.length - 1)].c) }, { p: w[w.length - 1].c, d: unit(w[w.length - 1].c, w[Math.max(0, w.length - 3)].c) }]);
  const inLine = (e, q) => { if (!e.d) return true; const v = unit(q, e.p); return e.d[0] * v[0] + e.d[1] * v[1] > Math.cos(40 * Math.PI / 180); };
  const V = union(words.length);
  for (let i = 0; i < words.length; i++) for (let j = i + 1; j < words.length; j++) {
    const a = words[i], b = words[j];
    if (a[0].fam !== b[0].fam || (a.length === 1 && b.length === 1)) continue;
    for (const ea of endsOf(a)) for (const eb of endsOf(b)) {
      if (Math.hypot(ea.p[0] - eb.p[0], ea.p[1] - eb.p[1]) <= chainGap * h && inLine(ea, eb.p) && inLine(eb, ea.p)) V.join(i, j);
    }
  }
  const byLabel = {};
  words.forEach((w, i) => (byLabel[V.f(i)] ||= []).push(...w));
  return Object.values(byLabel).filter(gs => gs.filter(g => g.size > 0.55 * h).length >= 2).map(gs => {
    const o = order(gs);
    const sizes = o.map(g => g.size).filter(s => s > 0.55 * h).sort((a, b) => a - b);
    return { fam: o[0].fam, line: o.map(g => g.c), h: sizes[sizes.length >> 1], letters: o.length };
  });
}

export const distToLine = (p, line) => Math.min(...line.map(q => Math.hypot(p[0] - q[0], p[1] - q[1])));

// line: points along the middle of the text. Returns the fields the app's labels use (see labelShapes in
// public/app.js): x, y is the left end of the baseline; `pts` the same, step by step, for a name on a bend.
// k: a factor all positions are multiplied by (the app's unit is not always the map's own).
// ends: how much further than its first and last point the text reaches, in letter heights. Half a letter
// when the points are the middles of letters; 0 when the line was drawn from one end of the name to the other.
export function hitShape(line, h, k = 1, ends = 0.55) {
  const r1 = n => +(n * k).toFixed(1);
  let pts = line.map(p => [...p]);
  if (pts.length < 2) pts = [[pts[0][0] - h / 2, pts[0][1]], [pts[0][0] + h / 2, pts[0][1]]];
  const grow = (a, b) => { const l = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; return [a[0] + (a[0] - b[0]) / l * h * ends, a[1] + (a[1] - b[1]) / l * h * ends]; };
  pts = [grow(pts[0], pts[1]), ...pts, grow(pts[pts.length - 1], pts[pts.length - 2])];
  if (pts[0][0] > pts[pts.length - 1][0]) pts.reverse(); // left to right
  const a = pts[0], b = pts[pts.length - 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const off = pts.map(p => Math.abs((p[0] - a[0]) * (b[1] - a[1]) - (p[1] - a[1]) * (b[0] - a[0])) / len);
  // the baseline under a point on the middle line (the app's boxes reach from 0.3 h below it to h above)
  const base = (p, q) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [p[0] - 0.35 * h * (q[1] - p[1]) / l, p[1] + 0.35 * h * (q[0] - p[0]) / l]; };
  if (Math.max(...off) < 0.3 * h) {
    const s = base(a, b);
    return { x: r1(s[0]), y: r1(s[1]), w: r1(len), h: r1(h), rot: +(-Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI).toFixed(1), lines: 1, lead: 0 };
  }
  // a point every letter-height or so along the bend
  const out = []; let next = 0;
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i - 1], q = pts[i], l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    for (; next < l; next += h) out.push([p[0] + (q[0] - p[0]) * next / l, p[1] + (q[1] - p[1]) * next / l]);
    next -= l;
  }
  out.push(b);
  const bl = out.slice(0, -1).map((p, i) => base(p, out[i + 1]).map(r1));
  return { x: bl[0][0], y: bl[0][1], w: r1(h), h: r1(h), rot: 0, lines: 1, pts: bl };
}
