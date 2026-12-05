// Botão de instalação. Chrome/Edge abrem o diálogo; nos demais mostramos o passo a passo.
const $ = id => document.getElementById(id);
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
let prompt = null;

function help(text) { $('installHelp').textContent = text; $('installHelp').hidden = false; }

if (standalone) $('install').hidden = true;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt = e; });
addEventListener('appinstalled', () => { $('install').hidden = true; help('App instalado. Abra pelo ícone AgroPerda.'); });

$('install').addEventListener('click', async () => {
  if (prompt) {
    const p = prompt;
    prompt = null;
    await p.prompt();
  } else if (!isSecureContext) {
    help('Para instalar, abra o app por um endereço https.');
  } else if (ios) {
    help('No iPhone: abra no Safari, toque em Compartilhar e depois em "Adicionar à Tela de Início".');
  } else {
    help('Abra o menu do navegador (⋮) e toque em "Instalar app" ou "Adicionar à tela inicial".');
  }
});

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.ready.then(() => { $('offline').textContent = '✅ Pronto para usar sem internet.'; });
} else {
  $('offline').textContent = 'Este endereço não permite uso sem internet.';
}
