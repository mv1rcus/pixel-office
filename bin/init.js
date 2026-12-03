#!/usr/bin/env node
// pixel-office init — configura os hooks das IAs sozinho.
//
// Uso:
//   npx github:mv1rcus/pixel-office init            (sem clonar nada)
//   npx github:mv1rcus/pixel-office start           (sobe o servidor, sem clonar nada)
//   node bin/init.js                                (num clone do repo)
//
// Flags: --url <office-url> --token <token> --yes --all --claude --gemini --codex --cursor --qwen --copilot --crush --opencode
// Sem flags, pergunta interativamente. Idempotente: rodar de novo só atualiza
// as entradas do pixel-office, sem tocar no resto das configs.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.join(__dirname, '..'); // onde está hooks/hook.js
const HOOK = path.join(REPO, 'hooks', 'hook.js');

const args = process.argv.slice(2);
const has = (f) => args.includes(f);
const opt = (f) => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : null; };
if (has('init')) args.splice(args.indexOf('init'), 1); // `npx ... init` pode passar o arg

// `npx github:mv1rcus/pixel-office start` sobe o servidor direto (um comando só).
if (has('start')) {
  await import(path.join(REPO, 'server', 'index.js'));
  // o servidor segue rodando; não cai no fluxo do instalador
  await new Promise(() => {});
}

const EVENTS = {
  claude: ['SessionStart', 'PreToolUse', 'PostToolUse', 'PermissionRequest', 'Stop', 'SessionEnd', 'SubagentStart', 'SubagentStop', 'Notification'],
  gemini: ['SessionStart', 'BeforeTool', 'AfterTool', 'Notification', 'AfterAgent', 'SessionEnd'],
  codex:  ['SessionStart', 'PreToolUse', 'PostToolUse', 'PermissionRequest', 'Stop', 'SessionEnd', 'SubagentStart', 'SubagentStop'],
  cursor: ['sessionStart', 'preToolUse', 'postToolUse', 'beforeSubmitPrompt', 'stop', 'sessionEnd', 'subagentStart', 'subagentStop'],
  qwen:   ['SessionStart', 'PreToolUse', 'PostToolUse', 'PermissionRequest', 'Stop', 'SessionEnd', 'SubagentStart', 'SubagentStop', 'Notification'],
  copilot: ['sessionStart', 'preToolUse', 'postToolUse', 'permissionRequest', 'agentStop', 'sessionEnd', 'userPromptSubmitted'],
  crush:  ['SessionStart', 'PreToolUse', 'PostToolUse', 'PermissionRequest', 'TurnStart', 'TurnEnd', 'StopFailure', 'SessionEnd'],
  opencode: [], // plugin JS próprio (hooks/examples/opencode.pixel-office.js)
};
const TARGETS = {
  claude: () => path.join(os.homedir(), '.claude', 'settings.json'),
  gemini: () => path.join(os.homedir(), '.gemini', 'settings.json'),
  codex:  () => path.join(os.homedir(), '.codex', 'hooks.json'),
  cursor: () => path.join(process.cwd(), '.cursor', 'hooks.json'), // Cursor: hooks do projeto
  qwen: () => path.join(os.homedir(), '.qwen', 'settings.json'),
  copilot: () => path.join(os.homedir(), '.copilot', 'hooks', 'pixel-office.json'), // arquivo próprio por integração
  crush: () => path.join(os.homedir(), '.config', 'crush', 'crush.json'),
  opencode: () => path.join(os.homedir(), '.config', 'opencode', 'plugins', 'pixel-office.js'),
};

function commandFor(provider, event, url, token) {
  const env = [url && `OFFICE_URL=${url}`, token && `OFFICE_TOKEN=${token}`].filter(Boolean).join(' ');
  return `${env ? env + ' ' : ''}node "${HOOK}" ${provider} ${event}`;
}

function loadJson(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return {}; }
}
function isOurs(entry) {
  const s = JSON.stringify(entry);
  return s.includes('pixel-office') || s.includes('hook.js');
}

function configure(provider, url, token) {
  const file = TARGETS[provider]();
  if (provider === 'opencode') {
    // plugin JS: copia o exemplo com URL/token preenchidos
    let src = fs.readFileSync(path.join(REPO, 'hooks', 'examples', 'opencode.pixel-office.js'), 'utf8');
    if (url) src = src.replace("process.env.OFFICE_URL || 'http://localhost:8787'", `process.env.OFFICE_URL || '${url}'`);
    if (token) src = src.replace("process.env.OFFICE_TOKEN || ''", `process.env.OFFICE_TOKEN || '${token}'`);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, src);
    return file;
  }
  const cfg = loadJson(file);
  cfg.hooks = cfg.hooks || {};
  const cmd = (ev) => commandFor(provider, ev, url, token);
  for (const ev of EVENTS[provider]) {
    if (provider === 'copilot') {
      // Copilot CLI: um arquivo .json por integração, campos bash/powershell
      const arr = (cfg.hooks[ev] || []).filter(e => !isOurs(e));
      arr.push({ type: 'command', bash: cmd(ev), timeoutSec: 10 });
      cfg.hooks[ev] = arr;
      cfg.version = 1;
    } else if (provider === 'cursor') {
      const arr = (cfg.hooks[ev] || []).filter(e => !isOurs(e));
      arr.push({ command: cmd(ev) });
      cfg.hooks[ev] = arr;
      cfg.version = 1;
    } else if (provider === 'crush') {
      const arr = (cfg.hooks[ev] || []).filter(e => !isOurs(e));
      arr.push({ name: 'pixel-office', command: cmd(ev), timeout: 10 });
      cfg.hooks[ev] = arr;
    } else {
      const arr = (cfg.hooks[ev] || []).filter(e => !isOurs(e));
      arr.push({ hooks: [{ type: 'command', command: cmd(ev) }] });
      cfg.hooks[ev] = arr;
    }
  }
  delete cfg._comment;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(cfg, null, 2) + '\n');
  return file;
}

async function ask(rl, q, fallback = '') {
  const a = await new Promise(res => rl.question(q, res));
  return a.trim() || fallback;
}

async function main() {
  if (!fs.existsSync(HOOK)) {
    console.error('não achei hooks/hook.js em', REPO);
    process.exit(1);
  }
  let url = opt('--url') || process.env.OFFICE_URL || '';
  let token = opt('--token') || process.env.OFFICE_TOKEN || '';

  const detected = Object.keys(TARGETS).filter(p =>
    fs.existsSync(path.dirname(TARGETS[p]())) || (p === 'copilot' && fs.existsSync(path.join(os.homedir(), '.copilot'))));
  let picks = ['claude', 'gemini', 'codex', 'cursor', 'qwen', 'copilot', 'crush', 'opencode'].filter(p => has(`--${p}`));
  const yes = has('--yes') || has('-y');
  if (has('--all')) picks = Object.keys(TARGETS);

  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  try {
    if (!yes && !url) url = await ask(rl, 'URL do servidor pixel-office (ex. http://localhost:8787): ', 'http://localhost:8787');
    if (!yes && !token) token = await ask(rl, 'Token (o servidor imprime na URL ao iniciar): ');
    if (!picks.length) {
      if (yes) picks = detected.length ? detected : ['claude'];
      else {
        console.log('\nIAs detectadas:', detected.length ? detected.join(', ') : 'nenhuma pasta de config encontrada');
        const a = await ask(rl, `Configurar quais? [${detected.join(' ') || 'claude'}] (espaço separa): `, detected.join(' ') || 'claude');
        picks = a.split(/\s+/).filter(p => TARGETS[p]);
      }
    }
  } finally { rl.close(); }

  if (!picks.length) { console.log('nada pra configurar.'); return; }
  console.log(`\nhook.js: ${HOOK}`);
  if (url) console.log(`OFFICE_URL=${url}`);
  for (const p of picks) {
    const file = configure(p, url, token);
    console.log(`✔ ${p}: hooks gravados em ${file}`);
  }
  console.log('\nPronto! Reinicie os CLIs pra valer. No Codex, aprove os hooks novos em /hooks.');
  console.log('Aider não tem hook de ciclo de vida; o "esperando sua resposta" dá pra ligar à mão:');
  console.log('  notifications_command: "node ' + HOOK + ' aider Notification"  (no ~/.aider.conf.yml)');
  if (!token) console.log('⚠ sem token: exporte OFFICE_TOKEN no ambiente ou rode de novo com --token.');
}

main().catch(e => { console.error(e.message); process.exit(1); });
