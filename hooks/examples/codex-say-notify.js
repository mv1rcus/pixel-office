#!/usr/bin/env node
// Codex CLI: balão com as palavras REAIS do agente ao fim de cada turno.
// O Codex roda o programa de `notify` após cada turno e passa um JSON
// descrevendo o turno como último argumento (inclui "last-assistant-message").
// ~/.codex/config.toml:
//   notify = ["node", "/caminho/codex-say-notify.js"]
// Env: OFFICE_URL, OFFICE_TOKEN (e OFFICE_ROOM se quiser).
const OFFICE_URL = process.env.OFFICE_URL || 'http://localhost:8787';
const OFFICE_TOKEN = process.env.OFFICE_TOKEN || '';

(async () => {
  try {
    const arg = process.argv[process.argv.length - 1];
    const p = JSON.parse(arg || '{}');
    const last = String(p['last-assistant-message'] || '').split('\n')[0].trim().slice(0, 120);
    if (!last) return process.exit(0);
    const sessionId = String(p.session_id || p.thread_id || p['thread-id'] || 'codex');
    await fetch(`${OFFICE_URL}/api/events`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${OFFICE_TOKEN}` },
      body: JSON.stringify({ provider: 'codex', sessionId, kind: 'say', label: sessionId.slice(0, 8), room: process.env.OFFICE_ROOM || '', message: last }),
      signal: AbortSignal.timeout(3000),
    });
  } catch {}
  process.exit(0);
})();
