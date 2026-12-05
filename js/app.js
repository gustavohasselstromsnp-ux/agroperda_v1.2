import { CROPS, FRAMES } from './config.js';
import { sampleLoss, fieldAverage, fmt } from './calc.js';
import { rectify, homography, project } from './geometry.js';
import { findFrame } from './frame.js';
import { detectGrains, photoWarnings } from './detect.js';
import { detectWithModel } from './model.js';

const $ = id => document.getElementById(id);
const view = $('view'), ctx = view.getContext('2d');
const STORE = 'agroperda.samples';
const MODEL_CROPS = {
  mungoVerde: 'IA em pré-treino (poucas fotos de campo).',
  mungoPreto: 'IA em pré-treino (poucas fotos de campo).',
  soja: 'Soja: modelo EXPERIMENTAL, treinado só com montagens e nunca testado em campo.'
};
let photo = null, pixels = null, corners = null, marks = [], editingCorners = false, dragging = -1;
let samples = load();

function load() {
  try { return JSON.parse(localStorage.getItem(STORE)) || []; } catch { return []; }
}
function save() {
  try { localStorage.setItem(STORE, JSON.stringify(samples)); } catch { warn(['Não foi possível salvar o histórico neste aparelho.']); }
}
function warn(list) {
  $('warnings').replaceChildren(...list.map(t => Object.assign(document.createElement('li'), { textContent: t })));
}

for (const [k, c] of Object.entries(CROPS)) $('crop').add(new Option(c.name, k));
for (const [k, f] of Object.entries(FRAMES)) $('frame').add(new Option(f.name, k));
const crop = () => CROPS[$('crop').value];
const frame = () => FRAMES[$('frame').value];
const areaM2 = () => frame().w * frame().h / 10000;
const current = () => ({
  crop: crop().name, grains: Math.max(0, Math.round(Number($('count').value) || 0)),
  pms: Number($('pms').value), areaM2: areaM2(), yieldKgHa: Number($('yield').value)
});

function showResult() {
  const r = sampleLoss(current());
  $('kg').textContent = fmt(r?.kgHa);
  $('sc').textContent = fmt(r?.sacks);
  $('pc').textContent = r?.percent == null ? '—' : fmt(r.percent) + '%';
}

function draw() {
  if (!photo) return;
  ctx.drawImage(photo, 0, 0);
  const u = view.width / 400;
  ctx.lineWidth = u * 1.5;
  ctx.strokeStyle = '#00e5ff';
  ctx.beginPath();
  corners.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.closePath();
  ctx.stroke();
  if (editingCorners) for (const [x, y] of corners) {
    ctx.fillStyle = '#ffb300';
    ctx.beginPath(); ctx.arc(x, y, u * 9, 0, 7); ctx.fill();
  }
  ctx.font = `bold ${u * 7}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  marks.forEach(([x, y], i) => {
    ctx.strokeStyle = '#fff';
    ctx.fillStyle = '#d50000';
    ctx.beginPath(); ctx.arc(x, y, u * 6, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.fillText(i + 1, x, y);
  });
}

function setMarks(list) {
  marks = list;
  $('count').value = marks.length;
  draw();
  showResult();
}

function locateFrame() {
  const found = findFrame(pixels);
  const w = view.width, h = view.height;
  corners = found || [[w * .1, h * .1], [w * .9, h * .1], [w * .9, h * .9], [w * .1, h * .9]];
  warn(found ? [] : ['Gabarito não encontrado. Toque em "Ajustar cantos" e arraste os 4 pontos.']);
  setCornerMode(!found);
}

function setCornerMode(on) {
  editingCorners = on;
  $('mode').textContent = on ? '✔ Concluir cantos' : 'Ajustar cantos';
  $('mode').classList.toggle('on', on);
  view.classList.toggle('corners', on);
  draw();
}

function openImage(url) {
  const img = new Image();
  img.onload = () => {
    // Reduz fotos grandes para não travar celulares simples.
    const s = Math.min(1, 1600 / Math.max(img.width, img.height));
    view.width = Math.round(img.width * s);
    view.height = Math.round(img.height * s);
    photo = document.createElement('canvas');
    photo.width = view.width;
    photo.height = view.height;
    const c = photo.getContext('2d', { willReadFrequently: true });
    c.drawImage(img, 0, 0, view.width, view.height);
    pixels = c.getImageData(0, 0, view.width, view.height);
    view.hidden = $('tools').hidden = false;
    marks = [];
    locateFrame();
    setMarks([]);
    if (url.startsWith('blob:')) URL.revokeObjectURL(url);
  };
  img.onerror = () => warn(['Não consegui abrir esta imagem. Use JPG ou PNG.']);
  img.src = url;
}

async function detect() {
  setCornerMode(false);
  const rect = rectify(pixels, corners, frame(), 900);
  let refs = [];
  if ($('calibrate').checked) {
    const back = homography(corners, [[0, 0], [rect.width, 0], [rect.width, rect.height], [0, rect.height]]);
    refs = marks.map(([x, y]) => project(back, x, y));
    if (refs.length < 3) return warn(['Marque ao menos 3 grãos antes de procurar pela cor.']);
  }
  const c = crop();
  const sensitivity = Number($('sens').value);
  const key = $('crop').value, size = $('frame').value, source = photo;
  const notes = photoWarnings(rect, c.lengthMm * rect.pxPerMm);
  let points;
  // A IA só vale para o que foi treinado; nos demais casos usa cor e forma.
  if ($('useModel').checked && !refs.length && size === '15x10' && MODEL_CROPS[key] !== undefined) {
    $('detect').disabled = true;
    warn(['Analisando com a IA… pode levar alguns segundos.']);
    try {
      points = await detectWithModel(rect, Math.max(0.05, 0.25 / sensitivity ** 2));
      notes.push(MODEL_CROPS[key]);
    } catch (e) {
      console.error(e);
      notes.push('A IA não carregou neste aparelho. Usei a detecção por cor e forma.');
    }
    $('detect').disabled = false;
    if (source !== photo) return;
  } else if ($('useModel').checked && !refs.length) {
    notes.push('A IA só foi treinada para mungo e soja no gabarito 15 × 10. Usei cor e forma.');
  }
  points ??= detectGrains(rect, { profile: c.profile, lengthMm: c.lengthMm, pxPerMm: rect.pxPerMm, sensitivity, samples: refs }).points;
  setMarks(points.map(([x, y]) => project(rect.toImage, x, y)));
  warn([...notes, `${points.length} grão(s) sugerido(s). É uma estimativa: confira e corrija na foto.`]);
}

function point(e) {
  const b = view.getBoundingClientRect();
  return [(e.clientX - b.left) * view.width / b.width, (e.clientY - b.top) * view.height / b.height];
}
const near = (list, p, radius) => list.findIndex(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < radius);

view.addEventListener('pointerdown', e => {
  if (!editingCorners) return;
  dragging = near(corners, point(e), view.width / 10);
  if (dragging >= 0) view.setPointerCapture(e.pointerId);
});
view.addEventListener('pointermove', e => {
  if (dragging < 0) return;
  corners[dragging] = point(e);
  draw();
});
view.addEventListener('pointerup', () => { if (dragging >= 0) { dragging = -1; setMarks([]); } });
view.addEventListener('pointercancel', () => { dragging = -1; });
view.addEventListener('click', e => {
  if (editingCorners) return;
  const p = point(e), i = near(marks, p, view.width / 50);
  setMarks(i >= 0 ? marks.filter((_, k) => k !== i) : [...marks, p]);
});

for (const id of ['camera', 'gallery']) $(id).addEventListener('change', e => {
  const file = e.target.files[0];
  if (file) openImage(URL.createObjectURL(file));
  e.target.value = '';
});
$('example').onclick = () => {
  $('crop').value = 'mungoVerde';
  $('frame').value = '15x10';
  $('crop').onchange();
  openImage('exemplo.jpg');
};
$('mode').onclick = () => setCornerMode(!editingCorners);
$('findFrame').onclick = () => { locateFrame(); setMarks([]); };
$('detect').onclick = detect;
$('clear').onclick = () => { warn([]); setMarks([]); };
$('crop').onchange = () => { $('pms').value = crop().pms; showResult(); };
$('frame').onchange = $('pms').oninput = $('yield').oninput = $('count').oninput = showResult;

function report() {
  const a = fieldAverage(samples);
  const unique = key => [...new Set(samples.map(s => s[key]))].map(v => v.toLocaleString('pt-BR')).join(' / ');
  return [
    '🌱 *Relatório AgroPerda Visão*',
    `• Data: ${new Date().toLocaleDateString('pt-BR')}`,
    `• Cultura: ${unique('crop')}`,
    `• PMS: ${unique('pms')} g | Produtividade: ${unique('yieldKgHa')} kg/ha`,
    `• Amostras: ${a.count} (área total: ${fmt(a.area, 3)} m²)`,
    `• Total de grãos: ${a.grains}`,
    `• *Perda média:* ${fmt(a.kgHa)} kg/ha (${fmt(a.sacks)} sc/ha)`,
    `• *Porcentagem de perda:* ${a.percent == null ? '—' : fmt(a.percent) + '%'}`
  ].join('\n');
}

function showField() {
  const a = fieldAverage(samples);
  $('empty').hidden = !!a;
  $('field').hidden = !a;
  if (!a) return;
  $('samples').replaceChildren(...samples.map(s => Object.assign(document.createElement('li'), {
    textContent: `${s.crop}: ${s.grains} grãos em ${fmt(s.areaM2, 3)} m²`
  })));
  $('totals').textContent = `Amostras: ${a.count} · Área: ${fmt(a.area, 3)} m² · Grãos: ${a.grains}`;
  $('akg').textContent = fmt(a.kgHa);
  $('asc').textContent = fmt(a.sacks);
  $('apc').textContent = a.percent == null ? '—' : fmt(a.percent) + '%';
  $('report').value = report();
}

$('add').onclick = () => {
  const s = current();
  if (!sampleLoss(s)) return warn(['Preencha o PMS antes de somar.']);
  if (samples.length && samples[0].crop !== s.crop) {
    return alert('O talhão atual é de outra cultura. Zere o histórico antes de misturar.');
  }
  samples.push(s);
  save();
  showField();
};
$('reset').onclick = () => {
  if (!confirm('Apagar todas as amostras do talhão?')) return;
  samples = [];
  save();
  showField();
};
$('copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText($('report').value);
    $('copy').textContent = '✔ Copiado';
  } catch {
    $('report').select();
    $('copy').textContent = 'Copie o texto selecionado abaixo';
  }
  setTimeout(() => { $('copy').textContent = '📋 Copiar relatório'; }, 2500);
};
if (navigator.share) {
  $('share').hidden = false;
  $('share').onclick = () => navigator.share({ text: $('report').value }).catch(() => {});
}

$('crop').onchange();
showField();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
