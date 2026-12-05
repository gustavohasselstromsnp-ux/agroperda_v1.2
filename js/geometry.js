// Homografia que leva os pontos src[i] em dst[i] (4 pares).
export function homography(src, dst) {
  const A = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = src[i], [u, v] = dst[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u]);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y, v]);
  }
  for (let c = 0; c < 8; c++) {
    let p = c;
    for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    [A[c], A[p]] = [A[p], A[c]];
    for (let r = 0; r < 8; r++) {
      if (r === c) continue;
      const f = A[r][c] / A[c][c];
      for (let k = c; k < 9; k++) A[r][k] -= f * A[c][k];
    }
  }
  return [...A.map((row, i) => row[8] / row[i]), 1];
}

export function project(H, x, y) {
  const w = H[6] * x + H[7] * y + H[8];
  return [(H[0] * x + H[1] * y + H[2]) / w, (H[3] * x + H[4] * y + H[5]) / w];
}

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

// Recorta o quadrilátero (ordem: sup-esq, sup-dir, inf-dir, inf-esq) em um retângulo sem perspectiva.
export function rectify(img, corners, frame, longSide = 1200) {
  const wide = dist(corners[0], corners[1]) + dist(corners[3], corners[2]) >=
               dist(corners[0], corners[3]) + dist(corners[1], corners[2]);
  const long = Math.max(frame.w, frame.h), short = Math.min(frame.w, frame.h);
  const W = wide ? longSide : Math.round(longSide * short / long);
  const H = wide ? Math.round(longSide * short / long) : longSide;
  const M = homography([[0, 0], [W, 0], [W, H], [0, H]], corners);
  const data = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const [sx, sy] = project(M, x + 0.5, y + 0.5);
      const ix = Math.max(0, Math.min(img.width - 1, sx | 0)), iy = Math.max(0, Math.min(img.height - 1, sy | 0));
      const s = (iy * img.width + ix) * 4, d = (y * W + x) * 4;
      data[d] = img.data[s]; data[d + 1] = img.data[s + 1]; data[d + 2] = img.data[s + 2]; data[d + 3] = 255;
    }
  }
  return { data, width: W, height: H, toImage: M, pxPerMm: longSide / (long * 10) };
}
