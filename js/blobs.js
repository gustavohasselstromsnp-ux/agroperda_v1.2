// Componentes conexos (vizinhança 8) de uma máscara binária.
export function components(mask, width, height) {
  const seen = new Uint8Array(mask.length), stack = new Int32Array(mask.length), out = [];
  for (let i = 0; i < mask.length; i++) {
    if (!mask[i] || seen[i]) continue;
    let top = 0;
    const px = [];
    stack[top++] = i; seen[i] = 1;
    while (top) {
      const p = stack[--top], x = p % width, y = (p / width) | 0;
      px.push(p);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
        const q = ny * width + nx;
        if (mask[q] && !seen[q]) { seen[q] = 1; stack[top++] = q; }
      }
    }
    out.push(px);
  }
  return out;
}

// Centro, área e forma de um componente (elongação pelos momentos; fill = área / elipse equivalente).
export function shape(px, width) {
  let sx = 0, sy = 0;
  for (const p of px) { sx += p % width; sy += (p / width) | 0; }
  const n = px.length, cx = sx / n, cy = sy / n;
  let xx = 0, yy = 0, xy = 0;
  for (const p of px) {
    const dx = p % width - cx, dy = ((p / width) | 0) - cy;
    xx += dx * dx; yy += dy * dy; xy += dx * dy;
  }
  xx /= n; yy /= n; xy /= n;
  const t = (xx + yy) / 2, d = Math.sqrt(((xx - yy) / 2) ** 2 + xy * xy);
  const l1 = t + d, l2 = Math.max(t - d, 0.25);
  return { x: cx, y: cy, area: n, elongation: Math.sqrt(l1 / l2), fill: n / (4 * Math.PI * Math.sqrt(l1 * l2)) };
}
