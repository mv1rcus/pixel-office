// pixel-office server: zero-dependency Node (>=18). Serves the office page,
// receives normalized agent events from AI CLI hooks, broadcasts state over SSE.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { launchAgent, listLaunches, capabilities } from './launch.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC = path.join(__dirname, '..', 'docs'); // also the GitHub Pages site (demo/ works there standalone)
const PORT = Number(process.env.PORT || 8787);
const HOST = process.env.HOST || '0.0.0.0';

// Data dir: rooms.json, layout.json, history.jsonl and the token file.
// Running from an npx cache (which can be wiped), fall back to ~/.pixel-office.
const DATA_DIR = process.env.PIXEL_OFFICE_DATA ||
  (__dirname.includes(`${path.sep}_npx${path.sep}`) ? path.join(os.homedir(), '.pixel-office') : path.join(__dirname, '..'));
fs.mkdirSync(DATA_DIR, { recursive: true });

// Token: from env, or generated once and persisted in the data dir.
// (instalações antigas guardavam em server/.office-token — respeita se existir)
const OLD_TOKEN_FILE = path.join(__dirname, '.office-token');
const TOKEN_FILE = !process.env.OFFICE_TOKEN && fs.existsSync(OLD_TOKEN_FILE) ? OLD_TOKEN_FILE : path.join(DATA_DIR, '.office-token');
let TOKEN = process.env.OFFICE_TOKEN;
if (!TOKEN) {
  try { TOKEN = fs.readFileSync(TOKEN_FILE, 'utf8').trim(); } catch {}
  if (!TOKEN) {
    TOKEN = crypto.randomBytes(18).toString('base64url');
    fs.writeFileSync(TOKEN_FILE, TOKEN, { mode: 0o600 });
  }
}

// ---- rooms ----------------------------------------------------------------
// Configured in rooms.json (project root). Up to 4 rooms render; extra rooms
// still group agents but share the last slot on screen.
const DEFAULT_ROOMS = [
  { id: 'geral', name: 'Geral', color: '#5a6b8a' },
  { id: 'codigo', name: 'Código', color: '#40618a' },
  { id: 'design', name: 'Design', color: '#8a4061' },
  { id: 'jogos', name: 'Jogos', color: '#6a4a8a', kind: 'games' },
];
const ROOMS_FILE = path.join(DATA_DIR, 'rooms.json');
let rooms = DEFAULT_ROOMS;
const roomIds = new Set(rooms.map(r => r.id));
function setRooms(next) {
  rooms = next;
  roomIds.clear();
  for (const r of rooms) roomIds.add(r.id);
}
function sanitizeRooms(input) {
  if (!Array.isArray(input) || !input.length || input.length > 4) return null;
  const seen = new Set();
  const out = [];
  let anyGames = false;
  for (const [i, r] of input.entries()) {
    const id = String(r.id || r.name || `room${i}`).toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').slice(0, 20) || `room${i}`;
    if (seen.has(id)) return null;
    seen.add(id);
    const name = String(r.name || id).slice(0, 24);
    const color = /^#[0-9a-fA-F]{6}$/.test(String(r.color || '')) ? String(r.color) : DEFAULT_ROOMS[i % 4].color;
    const room = { id, name, color };
    if (r.kind === 'games' && !anyGames) { anyGames = true; room.kind = 'games'; }
    out.push(room);
  }
  return out;
}
try {
  const cfg = JSON.parse(fs.readFileSync(ROOMS_FILE, 'utf8'));
  const clean = sanitizeRooms(cfg.rooms);
  if (clean) setRooms(clean);
  console.log(`rooms: ${rooms.map(r => r.id).join(', ')}`);
} catch {}
const DESKS_PER_ROOM = 2;
const roomCursors = {};
function nextDesk(room) { roomCursors[room] = (roomCursors[room] || 0) + 1; return (roomCursors[room] - 1) % DESKS_PER_ROOM; }

// ---- layout (decorative objects) ------------------------------------------
// Stored in layout.json; edited from the page. x/y in tiles.
const LAYOUT_FILE = path.join(DATA_DIR, 'layout.json');
const FOOTPRINTS = { plant: [2, 2], chair: [2, 2], gamingchair: [2, 2], printer: [2, 2], watercooler: [2, 2], bookshelf: [2, 2], picture: [2, 2], puff: [2, 2], fridge: [2, 2], coffeemachine: [2, 2], arcade: [2, 2], rug: [3, 2], sofa: [3, 2], whiteboard: [3, 2], foosball: [3, 2], tv: [3, 2], neon: [3, 1], pooltable: [4, 2], pingpong: [4, 2] };
const OBJECT_TYPES = Object.keys(FOOTPRINTS);
const DEFAULT_OBJECTS = [
  { id: 'p1', type: 'plant', x: 1, y: 2 },
  { id: 'p2', type: 'plant', x: 22, y: 2 },
  { id: 'p3', type: 'watercooler', x: 10, y: 6 },
  { id: 'p4', type: 'arcade', x: 13, y: 8 },
  { id: 'p5', type: 'pooltable', x: 15, y: 10 },
  { id: 'p6', type: 'sofa', x: 20, y: 10 },
];
let objects = DEFAULT_OBJECTS;
try {
  const cfg = JSON.parse(fs.readFileSync(LAYOUT_FILE, 'utf8'));
  const clean = sanitizeObjects(cfg.objects);
  if (clean) objects = clean;
  else console.log('layout.json inválido, usando o layout padrão');
} catch {}
function sanitizeObjects(input) {
  if (!Array.isArray(input) || input.length > 100) return null;
  const out = [];
  for (const [i, o] of input.entries()) {
    const type = String(o.type);
    if (!OBJECT_TYPES.includes(type)) return null;
    const [fw, fh] = FOOTPRINTS[type];
    const x = Number(o.x), y = Number(o.y);
    if (!Number.isFinite(x) || !Number.isFinite(y) || x < 0 || y < 2 || x + fw > 24 || y + fh > 14) return null;
    out.push({ id: String(o.id || `o${Date.now()}${i}`), type, x: Math.round(x), y: Math.round(y) });
  }
  return out;
}

// ---- agent state ----------------------------------------------------------
// agent: { id, provider, label, status, tool, room, desk, born, lastEvent, doneUntil, stats }
const agents = new Map();
const clients = new Set();
const IDLE_TIMEOUT_MS = 30 * 60 * 1000; // drop agents with no sessionEnd after 30min silent

// ---- session history (stats survive the session ending) --------------------
// One JSON line per finished session in history.jsonl (data dir).
const HISTORY_FILE = path.join(DATA_DIR, 'history.jsonl');
const HISTORY_KEEP_DAYS = 90;
const WORK_STATUSES = new Set(['typing', 'reading', 'running', 'working']);
function trackTime(a) {
  const now = Date.now();
  if (!a.stats) return;
  if (WORK_STATUSES.has(a.status)) a.stats.workMs += now - a.statusSince;
  else if (a.status === 'waiting') a.stats.blockedMs += now - a.statusSince;
}
function archiveSession(a, reason) {
  trackTime(a);
  const rec = {
    date: new Date(a.born).toLocaleDateString('sv'),
    endDate: new Date().toLocaleDateString('sv'),
    id: a.id, provider: a.provider, label: a.label, room: a.room,
    start: a.born, end: Date.now(), reason,
    workMs: Math.round(a.stats.workMs), blockedMs: Math.round(a.stats.blockedMs),
    tasks: a.stats.tasks, tools: a.stats.tools,
  };
  try {
    fs.appendFileSync(HISTORY_FILE, JSON.stringify(rec) + '\n');
    // prune: reescreve só com registros recentes, 1x por dia
    const cutoff = Date.now() - HISTORY_KEEP_DAYS * 86400000;
    if (!archiveSession.pruned || Date.now() - archiveSession.pruned > 86400000) {
      archiveSession.pruned = Date.now();
      const keep = fs.readFileSync(HISTORY_FILE, 'utf8').split('\n').filter(Boolean)
        .map(l => { try { return JSON.parse(l); } catch { return null; } })
        .filter(r => r && r.end > cutoff);
      fs.writeFileSync(HISTORY_FILE, keep.map(r => JSON.stringify(r)).join('\n') + (keep.length ? '\n' : ''));
    }
  } catch {}
}

function liveAgent(a, now) {
  const out = a.sayUntil ? { ...a, sayTtl: Math.max(0, a.sayUntil - now) } : { ...a };
  // stats ao vivo: acumula o tempo do status atual sem gravar no objeto
  out.stats = { ...a.stats };
  if (WORK_STATUSES.has(a.status)) out.stats.workMs += now - a.statusSince;
  else if (a.status === 'waiting') out.stats.blockedMs += now - a.statusSince;
  out.stats.workMs = Math.round(out.stats.workMs);
  out.stats.blockedMs = Math.round(out.stats.blockedMs);
  return out;
}
function statePayload() {
  const now = Date.now();
  const list = [...agents.values()].map(a => liveAgent(a, now));
  return JSON.stringify({ type: 'state', agents: list, rooms, objects });
}

function broadcast() {
  const payload = statePayload();
  for (const res of clients) {
    try { res.write(`data: ${payload}\n\n`); } catch {}
  }
}

const KNOWN = new Set(['sessionStart','toolStart','toolEnd','turnEnd','permissionRequest','sessionEnd','subagentStart','subagentEnd','progress','error','say']);

// atualiza status marcando desde quando ele vale (a página mostra "há Xmin")
function setStatus(a, s) { if (a.status !== s) { trackTime(a); a.status = s; a.statusSince = Date.now(); } }

function applyEvent(ev) {
  const { provider = 'unknown', sessionId, kind, tool = '', category = '', label = '', room = '', file = '' } = ev;
  if (!sessionId || !KNOWN.has(kind)) return false;
  const id = `${provider}:${sessionId}`;
  let a = agents.get(id);
  if (kind === 'sessionStart' || kind === 'subagentStart') {
    if (!a) {
      const reqRoom = rooms.find(r => r.id === room);
      const r = reqRoom && reqRoom.kind !== 'games' ? room : (rooms.find(r => r.kind !== 'games') || rooms[0]).id;
      a = { id, provider, label: label || shortId(sessionId), status: 'walk', statusSince: Date.now(), tool: '', file: '', room: r, desk: nextDesk(r), born: Date.now(), lastEvent: Date.now(), doneUntil: 0, stats: { workMs: 0, blockedMs: 0, tasks: 0, tools: 0 } };
      agents.set(id, a);
    }
    setStatus(a, 'walk');
  } else if (kind === 'sessionEnd' || kind === 'subagentEnd') {
    if (a) archiveSession(a, kind);
    agents.delete(id);
  } else {
    if (!a) return false; // ignore events for unknown sessions
    a.lastEvent = Date.now();
    if (kind === 'toolStart') {
      a.stats.tools++;
      a.tool = tool;
      if (file) a.file = String(file).slice(0, 80);
      setStatus(a, category === 'read' ? 'reading' : category === 'run' ? 'running' : 'typing');
    } else if (kind === 'toolEnd') {
      setStatus(a, 'typing');
    } else if (kind === 'permissionRequest') {
      setStatus(a, 'waiting'); a.tool = tool;
    } else if (kind === 'turnEnd') {
      a.stats.tasks++;
      setStatus(a, 'done'); a.doneUntil = Date.now() + 4000;
    } else if (kind === 'progress') {
      setStatus(a, 'working'); a.tool = tool || a.tool;
    } else if (kind === 'error') {
      setStatus(a, 'error');
    } else if (kind === 'say') {
      const msg = String(ev.message || '').replace(/\s+/g, ' ').trim().slice(0, 120);
      if (!msg) return false;
      a.say = msg;
      a.sayUntil = Date.now() + 6500;
    }
  }
  return true;
}

function shortId(s) { return String(s).replace(/[^a-zA-Z0-9]/g, '').slice(0, 6) || 'agent'; }

const __tick = setInterval(() => {
  const now = Date.now();
  let changed = false;
  for (const [id, a] of agents) {
    if (a.status === 'done' && now > a.doneUntil) { setStatus(a, 'idle'); changed = true; }
    if (a.sayUntil && now > a.sayUntil) { delete a.say; delete a.sayUntil; changed = true; }
    if (now - a.lastEvent > IDLE_TIMEOUT_MS && a.status !== 'walk') { archiveSession(a, 'timeout'); agents.delete(id); changed = true; }
  }
  // expira sessões de cookie vencidas
  for (const [id, exp] of sessions) if (exp < now) sessions.delete(id);
  if (changed) broadcast();
}, 5000);
__tick.unref(); // não segura o processo aberto (ex.: ao importar nos testes)

// ---- http -----------------------------------------------------------------
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml' };

// ---- sessões (cookie HttpOnly) --------------------------------------------
// O token na URL (?token=...) vaza em logs e histórico do navegador. O caminho
// recomendado é trocar o token por um cookie de sessão: POST /api/session com
// Authorization: Bearer <token> devolve Set-Cookie: po_session=... (HttpOnly).
// O cookie vale 7 dias, só funciona neste servidor e não é enviado pra outros
// sites. O ?token= continua funcionando por compatibilidade.
const SESSION_COOKIE = 'po_session';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const sessions = new Map(); // id -> expiresAt
function createSession() {
  const id = crypto.randomBytes(24).toString('base64url');
  sessions.set(id, Date.now() + SESSION_TTL_MS);
  return id;
}
function parseCookies(req) {
  const out = {};
  for (const part of String(req.headers.cookie || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) { try { out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim()); } catch {} }
  }
  return out;
}
function sessionValid(req) {
  const id = parseCookies(req)[SESSION_COOKIE];
  if (!id) return false;
  const exp = sessions.get(id);
  if (!exp) return false;
  if (exp < Date.now()) { sessions.delete(id); return false; }
  return true;
}
function bearerOk(req) {
  return (req.headers.authorization || '') === `Bearer ${TOKEN}`;
}
function authed(req) {
  if (bearerOk(req)) return true;
  if (sessionValid(req)) return true;
  try {
    const url = new URL(req.url, 'http://x');
    return url.searchParams.get('token') === TOKEN;
  } catch { return false; }
}

function handleRequest(req, res) {
  const url = new URL(req.url, 'http://x');

  if (url.pathname === '/api/session' && req.method === 'POST') {
    // A troca do token pelo cookie exige o Bearer no header (nunca pela URL).
    if (!bearerOk(req)) { res.writeHead(401); return res.end('unauthorized'); }
    const id = createSession();
    res.writeHead(200, {
      'content-type': 'application/json',
      'set-cookie': `${SESSION_COOKIE}=${id}; HttpOnly; Path=/; Max-Age=${SESSION_TTL_MS / 1000}; SameSite=Lax`,
    });
    return res.end(JSON.stringify({ ok: true, expiresIn: SESSION_TTL_MS / 1000 }));
  }
  if (url.pathname === '/api/events' && req.method === 'POST') {
    if (!authed(req)) { res.writeHead(401); return res.end('unauthorized'); }
    let body = '';
    req.on('data', c => { body += c; if (body.length > 1e6) req.destroy(); });
    req.on('end', () => {
      try {
        const ev = JSON.parse(body || '{}');
        const ok = applyEvent(ev);
        if (ok) broadcast();
        res.writeHead(ok ? 200 : 400, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ ok }));
      } catch { res.writeHead(400); res.end('bad json'); }
    });
    return;
  }

  if (url.pathname === '/healthz') { res.writeHead(200, { 'content-type': 'text/plain' }); return res.end('ok'); }

  if (url.pathname === '/api/capabilities') {
    if (!authed(req)) { res.writeHead(401); return res.end('unauthorized'); }
    res.writeHead(200, { 'content-type': 'application/json' });
    return res.end(JSON.stringify(capabilities()));
  }

  if (url.pathname === '/api/launch') {
    if (!authed(req)) { res.writeHead(401); return res.end('unauthorized'); }
    if (req.method === 'GET') {
      res.writeHead(200, { 'content-type': 'application/json' });
      return res.end(JSON.stringify({ launches: listLaunches() }));
    }
    if (req.method !== 'POST' || !String(req.headers['content-type'] || '').includes('application/json')) { res.writeHead(415); return res.end('json only'); }
    let body = '';
    req.on('data', c => { body += c; if (body.length > 2e4) req.destroy(); });
    req.on('end', () => {
      let r;
      try { r = launchAgent(JSON.parse(body || '{}'), { url: `http://127.0.0.1:${server.address().port}`, token: TOKEN }); }
      catch { r = { ok: false, status: 400, error: 'bad json' }; }
      res.writeHead(r.status, { 'content-type': 'application/json' });
      res.end(JSON.stringify(r.ok ? { ok: true, launch: r.launch } : { ok: false, error: r.error }));
    });
    return;
  }

  if (url.pathname === '/api/stream') {
    if (!authed(req)) { res.writeHead(401); return res.end('unauthorized'); }
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache', connection: 'keep-alive' });
    res.write(`data: ${statePayload()}\n\n`);
    clients.add(res);
    req.on('close', () => clients.delete(res));
    return;
  }

  if (url.pathname === '/api/layout' && req.method === 'POST') {
    if (!authed(req)) { res.writeHead(401); return res.end('unauthorized'); }
    let body = '';
    req.on('data', c => { body += c; if (body.length > 1e5) req.destroy(); });
    req.on('end', () => {
      try {
        const clean = sanitizeObjects(JSON.parse(body || '{}').objects);
        if (!clean) { res.writeHead(400); return res.end('invalid layout'); }
        objects = clean;
        fs.writeFileSync(LAYOUT_FILE, JSON.stringify({ objects: clean }, null, 2));
        broadcast();
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ ok: true, objects }));
      } catch { res.writeHead(400); res.end('bad json'); }
    });
    return;
  }

  if (url.pathname === '/api/rooms' && req.method === 'POST') {
    if (!authed(req)) { res.writeHead(401); return res.end('unauthorized'); }
    let body = '';
    req.on('data', c => { body += c; if (body.length > 1e5) req.destroy(); });
    req.on('end', () => {
      try {
        const clean = sanitizeRooms(JSON.parse(body || '{}').rooms);
        if (!clean) { res.writeHead(400); return res.end('invalid rooms'); }
        setRooms(clean);
        fs.writeFileSync(ROOMS_FILE, JSON.stringify({ rooms: clean }, null, 2));
        const seatable = id => { const r = rooms.find(r => r.id === id); return r && r.kind !== 'games'; };
        const fallback = (rooms.find(r => r.kind !== 'games') || rooms[0]).id;
        for (const a of agents.values()) if (!seatable(a.room)) a.room = fallback;
        broadcast();
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ ok: true, rooms }));
      } catch { res.writeHead(400); res.end('bad json'); }
    });
    return;
  }

  if (url.pathname === '/api/state') {
    if (!authed(req)) { res.writeHead(401); return res.end('unauthorized'); }
    res.writeHead(200, { 'content-type': 'application/json' });
    const now = Date.now();
    const list = [...agents.values()].map(a => liveAgent(a, now));
    return res.end(JSON.stringify({ agents: list, rooms, objects }));
  }

  if (url.pathname === '/api/history') {
    if (!authed(req)) { res.writeHead(401); return res.end('unauthorized'); }
    res.writeHead(200, { 'content-type': 'application/json' });
    const days = {};
    try {
      for (const line of fs.readFileSync(HISTORY_FILE, 'utf8').split('\n')) {
        if (!line.trim()) continue;
        let r; try { r = JSON.parse(line); } catch { continue; }
        const d = days[r.date] || (days[r.date] = { date: r.date, agents: {}, sessions: 0 });
        d.sessions++;
        const g = d.agents[r.label] || (d.agents[r.label] = { label: r.label, provider: r.provider, workMs: 0, blockedMs: 0, tasks: 0, tools: 0, sessions: 0 });
        g.workMs += r.workMs; g.blockedMs += r.blockedMs; g.tasks += r.tasks; g.tools += r.tools; g.sessions++;
      }
    } catch {}
    const list = Object.values(days).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 30);
    return res.end(JSON.stringify({ days: list }));
  }

  // static
  let p = decodeURIComponent(url.pathname);
  if (p === '/') p = '/index.html';
  if (p.endsWith('/')) p += 'index.html'; // /demo/ -> docs/demo/index.html
  const file = path.normalize(path.join(PUBLIC, p));
  if (!file.startsWith(PUBLIC)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('not found'); }
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' });
    res.end(data);
  });
}

// Uma URL malformada (ex.: % inválido) fazia new URL/decodeURIComponent
// explodir sem try/catch e derrubar o processo inteiro. Agora qualquer erro
// no handler vira 400 e o servidor continua vivo.
const server = http.createServer((req, res) => {
  try { handleRequest(req, res); } catch { try { res.writeHead(400); res.end('bad request'); } catch {} }
});
server.on('clientError', (err, socket) => { try { socket.end('HTTP/1.1 400 Bad Request\r\n\r\n'); } catch {} });

// Só sobe sozinho quando executado direto (node server/index.js). Importado
// (ex.: pelos testes), o servidor fica disponível via `server` sem escutar.
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  server.listen(PORT, HOST, () => {
    console.log(`pixel-office on http://${HOST}:${PORT}/?token=${TOKEN}`);
    console.log('hooks should POST to /api/events with Authorization: Bearer <token>');
  });
}

export { sanitizeRooms, sanitizeObjects, applyEvent, authed, bearerOk, createSession, server };
