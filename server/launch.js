// launch.js — "criar agente pela página": abre uma sessão de IA numa pasta.
// DESLIGADO por padrão. Ligue com OFFICE_ALLOW_LAUNCH=1 (quem entra na página
// passa a poder rodar comandos na máquina do servidor, então só ligue em
// servidor seu). Sem shell: a lista de IAs é fixa e o prompt vai como argumento.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';

// Cada IA roda em modo "uma tarefa e sai" (não interativo), com os hooks dela
// já configurados pelo `init`: o agente aparece sozinho no escritório.
export const LAUNCHERS = {
  claude:   { label: 'Claude Code', args: (p) => ['claude', '-p', p] },
  gemini:   { label: 'Gemini CLI',  args: (p) => ['gemini', '-p', p] },
  codex:    { label: 'Codex',       args: (p) => ['codex', 'exec', p] },
  qwen:     { label: 'Qwen Code',   args: (p) => ['qwen', '-p', p] },
  copilot:  { label: 'Copilot CLI', args: (p) => ['copilot', '-p', p] },
  opencode: { label: 'OpenCode',    args: (p) => ['opencode', 'run', p] },
  crush:    { label: 'Crush',       args: (p) => ['crush', 'run', p] },
};

export function launchEnabled() { return process.env.OFFICE_ALLOW_LAUNCH === '1'; }
export function launchRoot() { return path.resolve(process.env.OFFICE_LAUNCH_ROOT || os.homedir()); }

const launched = []; // últimos 20
const MAX_RUNNING = 5;

function inside(root, dir) {
  const rel = path.relative(root, dir);
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
}

// Valida e dispara. Devolve { ok, status, ... } sem lançar exceção.
export function launchAgent(req, { url, token }) {
  if (!launchEnabled()) return { ok: false, status: 403, error: 'launch desligado (defina OFFICE_ALLOW_LAUNCH=1 no servidor)' };
  const l = LAUNCHERS[String(req.provider || '')];
  if (!l) return { ok: false, status: 400, error: 'IA desconhecida' };
  const prompt = String(req.prompt || '').trim();
  if (!prompt || prompt.length > 4000) return { ok: false, status: 400, error: 'prompt vazio ou grande demais (máx. 4000)' };
  const root = launchRoot();
  let dir;
  try { dir = fs.realpathSync(path.resolve(root, String(req.dir || '.'))); } catch { return { ok: false, status: 400, error: 'pasta não existe' }; }
  let rootReal; try { rootReal = fs.realpathSync(root); } catch { rootReal = root; }
  if (!inside(rootReal, dir) || !fs.statSync(dir).isDirectory()) return { ok: false, status: 400, error: `pasta fora de ${root}` };
  if (launched.filter(x => x.running).length >= MAX_RUNNING) return { ok: false, status: 429, error: `no máximo ${MAX_RUNNING} agentes rodando` };

  const [bin, ...args] = l.args(prompt);
  const room = String(req.room || '').replace(/[^a-z0-9-]/gi, '').slice(0, 32);
  const env = { ...process.env, OFFICE_URL: url, OFFICE_TOKEN: token, ...(room ? { OFFICE_ROOM: room } : {}) };
  delete env.OFFICE_ALLOW_LAUNCH;
  const rec = { id: String(Date.now()), provider: req.provider, dir, startedAt: Date.now(), running: true, pid: null, error: null, exitCode: null };
  try {
    const child = spawn(bin, args, { cwd: dir, env, stdio: 'ignore', detached: false });
    rec.pid = child.pid || null;
    child.on('error', (e) => { rec.running = false; rec.error = e.code === 'ENOENT' ? `${bin} não está instalado nesse servidor` : String(e.message); });
    child.on('exit', (code) => { rec.running = false; rec.exitCode = code; });
  } catch (e) { return { ok: false, status: 500, error: String(e.message) }; }
  launched.unshift(rec); launched.length = Math.min(launched.length, 20);
  return { ok: true, status: 200, launch: rec };
}

export function listLaunches() { return launched.slice(); }
export function capabilities() {
  return { launch: launchEnabled(), root: launchEnabled() ? launchRoot() : null, providers: launchEnabled() ? Object.entries(LAUNCHERS).map(([id, v]) => ({ id, label: v.label })) : [] };
}
