import test from 'node:test';
import assert from 'node:assert/strict';
import { sampleLoss, fieldAverage } from '../js/calc.js';
import { rectify } from '../js/geometry.js';
import { findFrame } from '../js/frame.js';
import { detectGrains } from '../js/detect.js';

const example = { grains: 28, pms: 3.2, areaM2: 0.015, yieldKgHa: 1000 };

test('exemplo do protótipo anterior', () => {
  const r = sampleLoss(example);
  assert.equal(r.kgHa.toFixed(2), '59.73');
  assert.equal(r.sacks.toFixed(2), '1.00');
  assert.equal(r.percent.toFixed(2), '5.97');
});

test('média ponderada pela área', () => {
  const a = fieldAverage([example, { ...example, grains: 0 }]);
  assert.equal(a.kgHa.toFixed(2), '29.87');
  assert.equal(a.grains, 28);
});

test('entradas inválidas não geram número', () => {
  assert.equal(sampleLoss({ ...example, pms: 0 }), null);
  assert.equal(fieldAverage([]), null);
});

// Imagem sintética: solo marrom, moldura branca e grãos verdes. Não substitui fotos reais.
function synthetic(grains) {
  const width = 1000, height = 750, data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const outer = x >= 80 && x < 920 && y >= 90 && y < 660;
    const inner = x >= 125 && x < 875 && y >= 125 && y < 625;
    let c = outer && !inner ? [235, 238, 245] : [150, 85, 45];
    if (grains.some(([gx, gy]) => ((x - gx) / 18) ** 2 + ((y - gy) / 14) ** 2 < 1)) c = [130, 160, 30];
    data.set([...c, 255], (y * width + x) * 4);
  }
  return { width, height, data };
}

test('acha o gabarito e conta só dentro dele', () => {
  const img = synthetic([[200, 200], [400, 300], [600, 450], [800, 560], [40, 40], [960, 700]]);
  const corners = findFrame(img);
  assert.ok(Math.abs(corners[0][0] - 125) < 5 && Math.abs(corners[2][1] - 625) < 5);
  const r = rectify(img, corners, { w: 15, h: 10 }, 900);
  const found = detectGrains(r, { profile: 'green', lengthMm: 7, pxPerMm: r.pxPerMm });
  assert.equal(found.points.length, 4);
});

test('foto sem gabarito devolve null', () => {
  const width = 200, height = 200, data = new Uint8ClampedArray(width * height * 4).fill(60);
  assert.equal(findFrame({ width, height, data }), null);
});
