import { components } from './blobs.js';

// Procura a abertura de um gabarito CLARO (branco) e devolve os 4 cantos internos, ou null.
export function findFrame(img) {
  const step = Math.max(1, Math.round(Math.max(img.width, img.height) / 640));
  const W = Math.floor(img.width / step), H = Math.floor(img.height / step);
  const white = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * step * img.width + x * step) * 4;
    const r = img.data[i], g = img.data[i + 1], b = img.data[i + 2];
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    white[y * W + x] = min > 120 && (max - min) / max < 0.22 ? 1 : 0;
  }
  const ring = components(white, W, H).sort((a, b) => b.length - a.length)[0];
  if (!ring || ring.length < W * H * 0.02) return null;
  const outside = new Uint8Array(W * H).fill(1);
  for (const p of ring) outside[p] = 0;
  // A abertura é a maior região cercada pela moldura que não toca a borda da foto.
  let best = null;
  for (const c of components(outside, W, H)) {
    if (c.length < W * H * 0.08 || (best && c.length <= best.length)) continue;
    const touches = c.some(p => { const x = p % W, y = (p / W) | 0; return !x || !y || x === W - 1 || y === H - 1; });
    if (!touches) best = c;
  }
  if (!best) return null;
  const score = [(x, y) => -x - y, (x, y) => x - y, (x, y) => x + y, (x, y) => y - x];
  return score.map(f => {
    let top = -Infinity, pt;
    for (const p of best) {
      const x = p % W, y = (p / W) | 0, v = f(x, y);
      if (v > top) { top = v; pt = [(x + 0.5) * step, (y + 0.5) * step]; }
    }
    return pt;
  });
}
