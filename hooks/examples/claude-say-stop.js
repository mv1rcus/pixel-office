#!/usr/bin/env node
// Claude Code: balão com as palavras REAIS do agente ao fim de cada turno.
// O hook Stop recebe transcript_path no stdin; lemos a última mensagem do
// assistente e mandamos como evento 'say' pro pixel-office.
// settings.json:
//   "Stop": [{ "hooks": [{ "type": "command", "command": "node /caminho/claude-say-stop.js" }] }]
// Env: OFFICE_URL, OFFICE_TOKEN (e OFFICE_ROOM se quiser).
const fs = require('node:fs');
const OFFICE_URL = process.env.OFFICE_URL || 'http://localhost:8787';
const OFFICE_TOKEN = process.env.OFFICE_TOKEN || '';

let raw = '';
process.stdin.on('data', c => raw += c);
process.stdin.on('end', async () => {
  try {
    const p = JSON.parse(raw || '{}');
    const sessionId = String(p.session_id || 'main');
    let last = '';
    if (p.transcript_path) {
      const lines = fs.readFileSync(p.transcript_path, 'utf8').trim().split('\n');
      for (let i = lines.length - 1; i >= 0 && !last; i--) {
        try {
          const row = JSON.parse(lines[i]);
          if (row.type !== 'assistant') continue;
          const parts = (row.message && row.message.content) || [];
          const text = parts.filter(b => b.type === 'text').map(b => b.text).join(' ').trim();
          if (text) last = text.split('\n')[0].slice(0, 120);
        } catch {}
      }
    }
    if (!last) return process.exit(0);
    await fetch(`${OFFICE_URL}/api/events`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${OFFICE_TOKEN}` },
      body: JSON.stringify({ provider: 'claude', sessionId, kind: 'say', label: sessionId.slice(0, 8), room: process.env.OFFICE_ROOM || '', message: last }),
      signal: AbortSignal.timeout(3000),
    });
  } catch { /* nunca atrapalhar o agente */ }
  process.exit(0);
});
