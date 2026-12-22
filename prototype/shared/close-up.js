// Close-up: one leaf, flower or fruit of a plant, still, its longest side as long as asked. It is not an enlargement: the generator builds it again
// at this size, so everything small ones drop (veins, patterns, stamens) is there, in the same 1 px dither.
//   draw(canvas, item, size): item is what PlantView.pick found; the canvas is cut to exactly what is drawn. Classic script; needs the leaf and flower files.
'use strict';
const CloseUp = (() => {
  const LR = LeafRender, FR = FlowerRender, WHITE = 0xffffffff, LEAN = -1.1;      // leaves lean as on the leaf sheet
  // where the pixels of a baked leaf are, turned by a: [x0, y0, x1, y1] around its base
  function bounds(m, a) {
    const c = Math.cos(a), s = Math.sin(a), b = [1e9, 1e9, -1e9, -1e9];
    for (let j = 0; j < m.h; j++) for (let i = 0; i < m.w; i++) if (m.m[j * m.w + i]) { const u = i / 2 - m.back, v = j / 2 - m.H / 2, x = u * c - v * s, y = u * s + v * c; if (x < b[0]) b[0] = x; if (x > b[2]) b[2] = x; if (y < b[1]) b[1] = y; if (y > b[3]) b[3] = y; }
    return b;
  }
  function leaf(px, W, H, box, { l, c }) {
    let L = box * 0.3, m, b;      // measured small first: building a large leaf is slow
    for (let k = 0; k < 5; k++) { m = LeafShade.bake(LeafShape.build(l.v.g, L, l.i + 1), LEAN); b = bounds(m, LEAN); const q = box / Math.max(b[2] - b[0], b[3] - b[1]); if (q >= 1 && q < 1.05) break; L *= q * 0.98; }
    LR.draw(px, W, H, m, (W - b[0] - b[2]) / 2, (H - b[1] - b[3]) / 2, LEAN, LR.ink(c.dark), LR.ink(c.light), true, 1, l.tone);
  }
  function flower(px, W, H, box, { f, spin, open, bud, inks }) {
    let R = 40, v; for (let k = 0; k < 4; k++) { v = FR.bake(f, R, { spin, open, bud, edge: 'full' }); const q = box / Math.max(v.bw, v.bh); if (q >= 1 && q < 1.04) break; R *= q * 0.99; }
    FR.draw(px, W, H, v, W / 2 - v.cx, H / 2 - v.cy, inks);
  }
  function fruit(px, W, H, box, { f, own, grow, inks }) {
    let R = 40, v; for (let k = 0; k < 4; k++) { v = FruitRender.bake(f, R, { own, grow }); const q = box / Math.max(v.bw, v.bh); if (q >= 1 && q < 1.04) break; R *= q * 0.99; }
    FruitRender.draw(px, W, H, v, W / 2 - v.cx, H / 2 - v.cy, inks);
  }
  function draw(canvas, item, size) {
    const W = size + 8, px = new Uint32Array(W * W); px.fill(WHITE); ({ leaf, flower, fruit })[item.kind](px, W, W, size, item);
    let x0 = W, x1 = 0, y0 = W, y1 = 0; for (let o = 0; o < px.length; o++) if (px[o] !== WHITE) { const x = o % W, y = (o - x) / W; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    canvas.width = Math.max(1, x1 - x0 + 1); canvas.height = Math.max(1, y1 - y0 + 1); canvas.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(px.buffer), W, W), -x0, -y0);
  }
  return { draw };
})();
