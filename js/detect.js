import { components, shape } from './blobs.js';

function hsv(r, g, b) {
  const max = Math.max(r, g, b), d = max - Math.min(r, g, b);
  let h = 0;
  if (d) h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, max ? d / max : 0, max / 255];
}

// Regra de cor por tipo de grão. Ajuste aqui se a luz ou a variedade mudarem.
const PROFILES = {
  green: (h, s, v) => h >= 47 && h <= 100 && s > 0.5 && v > 0.22,
  dark: (h, s, v) => v < 0.42 && (s < 0.45 || v < 0.1),
  yellow: (h, s, v) => h >= 36 && h <= 58 && s > 0.35 && v > 0.62
};

// Diferença em relação à média local (para grãos sem cor característica, como o gergelim).
function contrastMask(img, radius) {
  const { width: W, height: H, data } = img, mask = new Uint8Array(W * H);
  const sum = [0, 1, 2].map(() => new Float64Array((W + 1) * (H + 1)));
  for (let c = 0; c < 3; c++) for (let y = 0; y < H; y++) {
    let row = 0;
    for (let x = 0; x < W; x++) {
      row += data[(y * W + x) * 4 + c];
      sum[c][(y + 1) * (W + 1) + x + 1] = sum[c][y * (W + 1) + x + 1] + row;
    }
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const x0 = Math.max(0, x - radius), x1 = Math.min(W, x + radius + 1);
    const y0 = Math.max(0, y - radius), y1 = Math.min(H, y + radius + 1);
    let d = 0;
    for (let c = 0; c < 3; c++) {
      const s = sum[c], mean = (s[y1 * (W + 1) + x1] - s[y0 * (W + 1) + x1] - s[y1 * (W + 1) + x0] + s[y0 * (W + 1) + x0]) / ((x1 - x0) * (y1 - y0));
      d += (data[(y * W + x) * 4 + c] - mean) ** 2;
    }
    mask[y * W + x] = d > 60 * 60 ? 1 : 0;
  }
  return mask;
}

// Calibração: pixels parecidos com a cor dos grãos que o usuário marcou.
function sampleMask(img, samples) {
  const { width: W, height: H, data } = img, mask = new Uint8Array(W * H);
  const feat = (r, g, b) => { const t = r + g + b + 1; return [r / t * 400, g / t * 400, t / 12]; };
  const refs = samples.map(([x, y]) => {
    const px = [[], [], []];
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const X = Math.max(0, Math.min(W - 1, Math.round(x) + dx)), Y = Math.max(0, Math.min(H - 1, Math.round(y) + dy));
      for (let c = 0; c < 3; c++) px[c].push(data[(Y * W + X) * 4 + c]);
    }
    return feat(...px.map(a => a.sort((p, q) => p - q)[a.length >> 1]));
  });
  for (let i = 0; i < W * H; i++) {
    const f = feat(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]);
    mask[i] = refs.some(r => Math.hypot(f[0] - r[0], f[1] - r[1], f[2] - r[2]) < 16) ? 1 : 0;
  }
  return mask;
}

// Erosão (want = 0) ou dilatação (want = 1) com janela quadrada.
function morph(mask, W, H, r, want) {
  const pass = (src, horizontal) => {
    const out = new Uint8Array(src.length);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let v = 1 - want;
      for (let k = -r; k <= r; k++) {
        const X = horizontal ? x + k : x, Y = horizontal ? y : y + k;
        if (X >= 0 && Y >= 0 && X < W && Y < H && src[Y * W + X] === want) { v = want; break; }
      }
      out[y * W + x] = v;
    }
    return out;
  };
  return pass(pass(mask, true), false);
}

/**
 * Detecta grãos numa imagem já retificada (somente o interior do gabarito).
 * opts: { profile, lengthMm, pxPerMm, sensitivity (0.5 a 1.5), samples: [[x, y]] }
 */
export function detectGrains(img, { profile, lengthMm, pxPerMm, sensitivity = 1, samples = [] }) {
  const { width: W, height: H, data } = img;
  const len = lengthMm * pxPerMm, nominal = Math.PI / 4 * len * len * 0.8;
  let mask;
  if (samples.length >= 3) mask = sampleMask(img, samples);
  else if (PROFILES[profile]) {
    mask = new Uint8Array(W * H);
    for (let i = 0; i < W * H; i++) mask[i] = PROFILES[profile](...hsv(data[i * 4], data[i * 4 + 1], data[i * 4 + 2])) ? 1 : 0;
  } else mask = contrastMask(img, Math.max(4, Math.round(len * 1.5)));

  const r = Math.max(1, Math.min(4, Math.round(len * 0.07)));
  mask = morph(morph(mask, W, H, r, 1), W, H, r, 0); // fecha o reflexo do grão
  mask = morph(morph(mask, W, H, r, 0), W, H, r, 1); // remove ruído fino

  const minArea = Math.max(6, nominal * 0.38 / sensitivity), maxArea = nominal * 2.2 * sensitivity;
  const found = components(mask, W, H)
    .filter(c => c.length >= minArea && c.length <= maxArea * 3)
    .map(c => shape(c, W))
    .filter(s => s.elongation < 1.7 + 0.4 * sensitivity && s.fill > 0.88 - 0.12 * sensitivity);

  const singles = found.filter(s => s.area <= maxArea).map(s => s.area).sort((a, b) => a - b);
  const typical = singles.length ? singles[singles.length >> 1] : nominal;
  const points = [];
  for (const s of found) {
    // Manchas bem maiores que um grão são tratadas como grãos encostados.
    const n = s.area > typical * 1.7 ? Math.round(s.area / typical) : 1;
    if (n > 3) continue;
    for (let k = 0; k < n; k++) points.push([s.x + (k - (n - 1) / 2) * len * 0.6, s.y]);
  }
  return { points, pixelsPerGrain: len };
}

// Avisos sobre a qualidade da foto.
export function photoWarnings(img, lengthPx) {
  const { width: W, height: H, data } = img;
  const gray = i => (data[i] * 3 + data[i + 1] * 6 + data[i + 2]) / 10;
  let mean = 0, edge = 0, n = 0;
  for (let y = 1; y < H - 1; y += 2) for (let x = 1; x < W - 1; x += 2) {
    const i = (y * W + x) * 4;
    mean += gray(i);
    edge += Math.abs(4 * gray(i) - gray(i - 4) - gray(i + 4) - gray(i - W * 4) - gray(i + W * 4));
    n++;
  }
  const out = [];
  if (mean / n < 55) out.push('Foto escura. Fotografe com mais luz.');
  if (mean / n > 215) out.push('Foto muito clara. Evite reflexo direto do sol.');
  if (edge / n < 8) out.push('Foto possivelmente desfocada.');
  if (lengthPx < 9) out.push('Grãos muito pequenos para este gabarito: a contagem automática não é confiável.');
  return out;
}
