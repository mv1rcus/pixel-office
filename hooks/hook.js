#!/usr/bin/env node
// Universal pixel-office hook. Zero deps, Node >=18.
// Usage:  node hook.js <provider> <event>
//   provider: claude | gemini | codex | cursor | qwen | copilot | crush | aider
//   event: the lifecycle event this hook config entry fires for (see ../README.md)
// Reads the CLI's JSON payload on stdin, normalizes it, POSTs to the office server.
// Configure OFFICE_URL and OFFICE_TOKEN in the environment (or edit below).
// Optional: OFFICE_ROOM=<id-da-sala> atribui os agentes deste CLI a uma sala
// (ids em rooms.json; ex.: OFFICE_ROOM=design).
const OFFICE_URL = process.env.OFFICE_URL || 'http://localhost:8787';
const OFFICE_TOKEN = process.env.OFFICE_TOKEN || '';

const [provider, event] = process.argv.slice(2);
if (!provider || !event) process.exit(0);

let raw = '';
process.stdin.on('data', c => raw += c);
process.stdin.on('end', async () => {
  let p = {};
  try { p = JSON.parse(raw || '{}'); } catch {}

  const sessionId = p.session_id || p.sessionId || p.conversation_id || p.thread_id || 'main';
  const tool = p.tool_name || p.toolName || (p.tool && p.tool.name) || '';
  // arquivo alvo da ferramenta (quando o CLI informa) — a página mostra no toque do boneco
  const ti = p.tool_input || p.toolInput || p.input || {};
  const file = ti.file_path || ti.path || ti.notebook_path || ti.filename || ti.target_file || '';

  // event -> normalized kind
  const MAP = {
    claude: { SessionStart: 'sessionStart', PreToolUse: 'toolStart', PostToolUse: 'toolEnd', PermissionRequest: 'permissionRequest', Stop: 'turnEnd', SessionEnd: 'sessionEnd', SubagentStart: 'subagentStart', SubagentStop: 'subagentEnd', Notification: 'progress' },
    gemini: { SessionStart: 'sessionStart', BeforeTool: 'toolStart', AfterTool: 'toolEnd', AfterAgent: 'turnEnd', Notification: 'permissionRequest', SessionEnd: 'sessionEnd' },
    codex:  { SessionStart: 'sessionStart', PreToolUse: 'toolStart', PostToolUse: 'toolEnd', PermissionRequest: 'permissionRequest', Stop: 'turnEnd', SessionEnd: 'sessionEnd', SubagentStart: 'subagentStart', SubagentStop: 'subagentEnd' },
    cursor: { sessionStart: 'sessionStart', preToolUse: 'toolStart', postToolUse: 'toolEnd', beforeSubmitPrompt: 'progress', stop: 'turnEnd', sessionEnd: 'sessionEnd', subagentStart: 'subagentStart', subagentStop: 'subagentEnd' },
    qwen:   { SessionStart: 'sessionStart', PreToolUse: 'toolStart', PostToolUse: 'toolEnd', PermissionRequest: 'permissionRequest', Stop: 'turnEnd', SessionEnd: 'sessionEnd', SubagentStart: 'subagentStart', SubagentStop: 'subagentEnd', Notification: 'progress' },
    copilot: { sessionStart: 'sessionStart', preToolUse: 'toolStart', postToolUse: 'toolEnd', permissionRequest: 'permissionRequest', agentStop: 'turnEnd', sessionEnd: 'sessionEnd', userPromptSubmitted: 'progress', errorOccurred: 'error' },
    crush: { SessionStart: 'sessionStart', PreToolUse: 'toolStart', PostToolUse: 'toolEnd', PermissionRequest: 'permissionRequest', TurnStart: 'progress', TurnEnd: 'turnEnd', StopFailure: 'error', Interrupt: 'turnEnd', SessionEnd: 'sessionEnd' },
    aider: { Notification: 'turnEnd' }, // aider só expõe "esperando sua resposta" (--notifications-command)
  };
  let kind = (MAP[provider] || {})[event];
  if (event === 'say') kind = 'say'; // manual: node hook.js <provider> say  (message via OFFICE_SAY ou stdin {"message": ...})
  if (!kind) process.exit(0);

  // tool category -> animation
  const READ = /read|grep|search|list|ls|glob|view|get_file|codebase/i;
  const RUN = /bash|shell|run|exec|command|terminal/i;
  const category = READ.test(tool) ? 'read' : RUN.test(tool) ? 'run' : 'write';

  const room = p.room || process.env.OFFICE_ROOM || '';
  const message = kind === 'say' ? String(process.env.OFFICE_SAY || p.message || p.text || p['last-assistant-message'] || '').slice(0, 120) : undefined;
  const body = JSON.stringify({ provider, sessionId: String(sessionId), kind, tool: String(tool), category, label: String(sessionId).slice(0, 8), room, message, file: String(file) });
  try {
    await fetch(`${OFFICE_URL}/api/events`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${OFFICE_TOKEN}` },
      body,
      signal: AbortSignal.timeout(3000),
    });
  } catch { /* office offline: never break the agent loop */ }
  // hooks must exit 0 and print nothing to stdout unless they mean it
  process.exit(0);
});
