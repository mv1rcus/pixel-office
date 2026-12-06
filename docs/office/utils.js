// utils.js — helpers puros compartilhados pelos módulos do escritório.
// Sem estado, sem DOM: hash determinístico, cores e geometria.

export function hash(str) { let h = 0; for (const ch of String(str)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; }

export function shade(hexColor, f) { // f<1 darkens, f>1 lightens
  const n = parseInt(hexColor.slice(1), 16);
  const ch = (v) => Math.max(0, Math.min(255, Math.round(v * f)));
  return '#' + [ch(n >> 16), ch((n >> 8) & 255), ch(n & 255)].map(v => v.toString(16).padStart(2, '0')).join('');
}

export function rrect(ctx, x, y, w, h, r, color) { // rounded rect via fillRects (stub-compatible)
  ctx.fillStyle = color;
  ctx.fillRect(x + r, y, w - 2 * r, h);
  ctx.fillRect(x, y + r, w, h - 2 * r);
  ctx.fillRect(x + r / 2, y + r / 2, r, r);
  ctx.fillRect(x + w - 1.5 * r, y + r / 2, r, r);
  ctx.fillRect(x + r / 2, y + h - 1.5 * r, r, r);
  ctx.fillRect(x + w - 1.5 * r, y + h - 1.5 * r, r, r);
}

export function smooth(a, b, x) { const f = Math.min(1, Math.max(0, (x - a) / (b - a))); return f * f * (3 - 2 * f); }

export function mixHex(c1, c2, f) {
  const a = parseInt(c1.slice(1), 16), b = parseInt(c2.slice(1), 16);
  const ch = (sa, sb) => Math.max(0, Math.min(255, Math.round(sa + (sb - sa) * f)));
  return '#' + [ch(a >> 16, b >> 16), ch((a >> 8) & 255, (b >> 8) & 255), ch(a & 255, b & 255)].map(v => v.toString(16).padStart(2, '0')).join('');
}
