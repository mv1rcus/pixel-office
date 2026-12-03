// pixel-office plugin para OpenCode — copie para ~/.config/opencode/plugins/pixel-office.js
// (ou .opencode/plugins/ no projeto). O instalador (`npx github:mv1rcus/pixel-office init --opencode`)
// já copia com URL e token preenchidos.
//
// OpenCode roda plugins dentro do próprio processo (Bun): sem shell, o POST vai por fetch.
// Eventos cobertos: sessão, ferramentas, permissão, erro e "idle" (turno terminou).
const OFFICE_URL = process.env.OFFICE_URL || 'http://localhost:8787';
const OFFICE_TOKEN = process.env.OFFICE_TOKEN || '';
const OFFICE_ROOM = process.env.OFFICE_ROOM || '';

export const PixelOffice = async () => {
  const send = async (body) => {
    try {
      await fetch(`${OFFICE_URL}/api/events`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${OFFICE_TOKEN}` },
        body: JSON.stringify({ provider: 'opencode', room: OFFICE_ROOM || undefined, ...body }),
        signal: AbortSignal.timeout(3000),
      });
    } catch { /* escritório offline: nunca atrapalha o agente */ }
  };
  return {
    event: async ({ event }) => {
      const p = event.properties || {};
      const sessionId = p.sessionID || (p.info && p.info.id) || 'main';
      if (event.type === 'session.created') return send({ sessionId, kind: 'sessionStart' });
      if (event.type === 'session.deleted') return send({ sessionId, kind: 'sessionEnd' });
      if (event.type === 'session.idle') return send({ sessionId, kind: 'turnEnd' });
      if (event.type === 'session.error') return send({ sessionId, kind: 'error' });
      if (event.type === 'permission.asked') return send({ sessionId, kind: 'permissionRequest', tool: String(p.permission || p.type || '') });
    },
    'tool.execute.before': async (input, output) => {
      const args = (output && output.args) || {};
      await send({
        sessionId: input.sessionID || 'main',
        kind: 'toolStart',
        tool: input.tool || '',
        file: args.filePath || args.file_path || args.path || '',
      });
    },
    'tool.execute.after': async (input) => {
      await send({ sessionId: input.sessionID || 'main', kind: 'toolEnd' });
    },
  };
};
export default PixelOffice;
