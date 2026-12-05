// Detector YOLO11n treinado (pasta model/), executado no próprio aparelho com ONNX Runtime Web.
const SIZE = 960;
let session;

async function load() {
  const ort = await import('../vendor/ort.wasm.min.mjs');
  ort.env.wasm.wasmPaths = new URL('../vendor/', import.meta.url).href;
  ort.env.wasm.numThreads = 1;
  const s = await ort.InferenceSession.create(new URL('../model/grao.onnx', import.meta.url).href);
  return { ort, s };
}

// Redimensiona (bilinear) mantendo a proporção e completa com cinza, como no treino.
export function letterbox(img) {
  const scale = SIZE / Math.max(img.width, img.height);
  const w = Math.round(img.width * scale), h = Math.round(img.height * scale);
  const left = (SIZE - w) >> 1, top = (SIZE - h) >> 1;
  const data = new Float32Array(3 * SIZE * SIZE).fill(114 / 255);
  for (let y = 0; y < h; y++) {
    const sy = Math.max(0, Math.min(img.height - 1, (y + 0.5) / scale - 0.5));
    const y0 = sy | 0, y1 = Math.min(img.height - 1, y0 + 1), fy = sy - y0;
    for (let x = 0; x < w; x++) {
      const sx = Math.max(0, Math.min(img.width - 1, (x + 0.5) / scale - 0.5));
      const x0 = sx | 0, x1 = Math.min(img.width - 1, x0 + 1), fx = sx - x0;
      for (let c = 0; c < 3; c++) {
        const p = (X, Y) => img.data[(Y * img.width + X) * 4 + c];
        const v = (p(x0, y0) * (1 - fx) + p(x1, y0) * fx) * (1 - fy) + (p(x0, y1) * (1 - fx) + p(x1, y1) * fx) * fy;
        data[c * SIZE * SIZE + (y + top) * SIZE + x + left] = v / 255;
      }
    }
  }
  return { data, scale, left, top };
}

// Saída [cx, cy, w, h, confiança] x N: filtra por confiança e remove caixas sobrepostas (NMS).
export function decode(out, n, minScore) {
  const boxes = [];
  for (let i = 0; i < n; i++) {
    const score = out[4 * n + i];
    if (score >= minScore) boxes.push({ x: out[i], y: out[n + i], w: out[2 * n + i], h: out[3 * n + i], score });
  }
  boxes.sort((a, b) => b.score - a.score);
  const iou = (a, b) => {
    const ow = Math.max(0, Math.min(a.x + a.w / 2, b.x + b.w / 2) - Math.max(a.x - a.w / 2, b.x - b.w / 2));
    const oh = Math.max(0, Math.min(a.y + a.h / 2, b.y + b.h / 2) - Math.max(a.y - a.h / 2, b.y - b.h / 2));
    return ow * oh / (a.w * a.h + b.w * b.h - ow * oh);
  };
  return boxes.reduce((kept, b) => (kept.some(k => iou(k, b) > 0.5) ? kept : [...kept, b]), []);
}

/** img: interior do gabarito já retificado. Devolve os centros dos grãos em pixels de img. */
export async function detectWithModel(img, minScore) {
  session ??= load().catch(e => { session = undefined; throw e; });
  const { ort, s } = await session;
  const box = letterbox(img);
  const result = await s.run({ [s.inputNames[0]]: new ort.Tensor('float32', box.data, [1, 3, SIZE, SIZE]) });
  const out = result[s.outputNames[0]];
  return decode(out.data, out.dims[2], minScore).map(b => [(b.x - box.left) / box.scale, (b.y - box.top) / box.scale]);
}
