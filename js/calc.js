export function sampleLoss({ grains, pms, areaM2, yieldKgHa }) {
  if (!(areaM2 > 0) || !(pms > 0) || !(grains >= 0)) return null;
  const kgHa = (grains * (pms / 1000) / areaM2) * 10;
  return { kgHa, sacks: kgHa / 60, percent: yieldKgHa > 0 ? (kgHa / yieldKgHa) * 100 : null };
}

// Média ponderada pela área: soma os pesos e divide pela área total.
export function fieldAverage(samples) {
  if (!samples.length) return null;
  let area = 0, grains = 0, weighted = 0, yieldArea = 0;
  for (const s of samples) {
    area += s.areaM2;
    grains += s.grains;
    weighted += sampleLoss(s).kgHa * s.areaM2;
    yieldArea += s.yieldKgHa * s.areaM2;
  }
  const kgHa = weighted / area, y = yieldArea / area;
  return { count: samples.length, area, grains, kgHa, sacks: kgHa / 60, percent: y > 0 ? (kgHa / y) * 100 : null };
}

export const fmt = (v, d = 2) => v == null ? '—' : v.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
