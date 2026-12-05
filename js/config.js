// Valores ajustáveis. PMS: valores TÍPICOS, confirmar com a variedade/lavoura.
export const CROPS = {
  mungoVerde: { name: 'Feijão-mungo verde', pms: 50, lengthMm: 5, profile: 'green' },
  mungoPreto: { name: 'Feijão-mungo preto', pms: 45, lengthMm: 5, profile: 'dark' },
  gergelim: { name: 'Gergelim', pms: 3.2, lengthMm: 3.0, profile: 'contrast' },
  soja: { name: 'Soja', pms: 160, lengthMm: 7.0, profile: 'yellow' },
  milho: { name: 'Milho', pms: 320, lengthMm: 9.5, profile: 'yellow' }
};
// Medidas internas (abertura) do gabarito, em cm.
export const FRAMES = {
  '15x10': { name: '15 × 10 cm', w: 15, h: 10 },
  '50x50': { name: '50 × 50 cm', w: 50, h: 50 },
  '100x100': { name: '1 × 1 m', w: 100, h: 100 }
};
