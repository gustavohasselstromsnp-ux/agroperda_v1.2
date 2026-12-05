// Mede a IA e a detecção por cor nas fotos separadas, usando o código do próprio app num navegador sem tela.
// Uso (na pasta da versão):  node treino/avaliar.mjs   (precisa de Edge ou Chrome no Windows)
import http from 'http'; import fs from 'fs'; import os from 'os'; import path from 'path'; import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
const app = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const types = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.html': 'text/html', '.css': 'text/css', '.jpg': 'image/jpeg' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html';
  fs.readFile(path.join(app, p), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' }); r.end(d); }); });
await new Promise(ok => srv.listen(8125, '127.0.0.1', ok));
const exe = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(fs.existsSync);
const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'agro-'));
const br = spawn(exe, ['--headless=new', '--remote-debugging-port=9334', `--user-data-dir=${prof}`, '--no-first-run', 'about:blank']);
const sleep = ms => new Promise(r => setTimeout(r, ms));
let page; for (let i = 0; i < 40 && !page; i++) { await sleep(300); page = await fetch('http://127.0.0.1:9334/json').then(r => r.json()).then(l => l.find(t => t.type === 'page')).catch(() => null); }
const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
let id = 0; const wait = {}; ws.onmessage = m => { const d = JSON.parse(m.data); wait[d.id]?.(d.result); };
const send = (method, params = {}) => new Promise(r => { wait[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
const ev = async e => { const r = await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception.description); return r.result.value; };
await send('Page.navigate', { url: 'http://127.0.0.1:8125/' }); await sleep(3000);

const marks = fs.readFileSync(path.join(app, 'treino/datasets/campo/marcacoes.txt'), 'utf8').split('\n')
  .filter(l => l && !l.startsWith('#')).map(l => { const [i, color, ...p] = l.trim().split(/\s+/); return { i: +i, color, pts: p.map(q => q.split(',').map(Number)) }; });
const total = {};
for (const m of marks.filter(m => [1, 6, 8, 15, 17, 19].includes(m.i))) {
  const res = await ev(`(async () => {
    const { detectWithModel } = await import('./js/model.js'), { detectGrains } = await import('./js/detect.js');
    const im = new Image(); im.src = 'treino/datasets/campo/imagens/foto_${String(m.i).padStart(2, '0')}.jpg'; await im.decode();
    const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
    const x = c.getContext('2d'); x.drawImage(im, 0, 0); const img = x.getImageData(0, 0, c.width, c.height);
    const t = performance.now(), ia = await detectWithModel(img, 0.25), ms = Math.round(performance.now() - t);
    const cor = detectGrains(img, { profile: '${m.color === 'verde' ? 'green' : 'dark'}', lengthMm: 5, pxPerMm: 6 }).points;
    return { ia, cor, ms };
  })()`);
  for (const k of ['cor', 'ia']) {
    const free = [...m.pts]; let ok = 0;
    for (const [x, y] of res[k]) { const j = free.findIndex(([a, b]) => Math.hypot(a - x, b - y) < 20); if (j >= 0) { free.splice(j, 1); ok++; } }
    const t = total[k] ??= { real: 0, found: 0, ok: 0 };
    t.real += m.pts.length; t.found += res[k].length; t.ok += ok;
    console.log(`foto ${m.i} ${k}: marcados ${m.pts.length} | sugeridos ${res[k].length} | certos ${ok}${k === 'ia' ? ` | ${res.ms} ms` : ''}`);
  }
}
console.log(total);
ws.close(); br.kill(); srv.closeAllConnections(); srv.close();
