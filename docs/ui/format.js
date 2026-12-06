// format.js — textos e formatação puros da UI (sem DOM, sem estado).

export const STATUS_PT = {
  typing: 'escrevendo código', working: 'trabalhando', running: 'rodando comando',
  reading: 'lendo / pesquisando', waiting: 'esperando sua aprovação',
  done: 'terminou agora', idle: 'descansando', walk: 'chegando',
  error: 'deu erro', gone: 'fora do escritório',
};
export const STYLE_PT = { short: 'curto', long: 'longo', bun: 'coque', curly: 'cacheado', spiky: 'espetado' };
export const ACC_PT = { none: 'nenhum', cap: 'boné', headphones: 'fone', glasses: 'óculos' };

export function fmtDur(ms) {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}min`;
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}min`;
}
export function fmtTotal(sec) {
  const m = Math.floor(sec / 60);
  if (m < 60) return `${m}min`;
  return `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}`;
}

export function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
