// Cena da demo pública (/demo/): salas, decoração e elenco de agentes falsos.
// Também usada pelos testes headless pra gerar o preview e o GIF do README.
// Nada aqui fala com o servidor: é 100% client-side (funciona no GitHub Pages).

export const DEMO_ROOMS = [
  { id: 'geral', name: 'Geral', color: '#5a6b8a' },
  { id: 'codigo', name: 'Código', color: '#40618a' },
  { id: 'design', name: 'Design', color: '#8a4061' },
  { id: 'jogos', name: 'Jogos', color: '#6a4a8a', kind: 'games' },
];

// Layout decorado "cartão de visita". Coordenadas em tiles (frações ok na demo).
export const DEMO_OBJECTS = [
  // geral
  { id: 'g1', type: 'plant', x: 1, y: 2 },
  { id: 'g2', type: 'picture', x: 5, y: 2 },
  { id: 'g3', type: 'watercooler', x: 10, y: 2 },
  { id: 'g4', type: 'chair', x: 1, y: 6 },
  { id: 'g5', type: 'rug', x: 4, y: 6 },
  { id: 'g6', type: 'printer', x: 10, y: 6 },
  // codigo
  { id: 'c1', type: 'bookshelf', x: 13, y: 2 },
  { id: 'c2', type: 'picture', x: 17, y: 2 },
  { id: 'c3', type: 'plant', x: 22, y: 2 },
  { id: 'c4', type: 'chair', x: 13, y: 6 },
  { id: 'c5', type: 'rug', x: 16, y: 6 },
  { id: 'c6', type: 'gamingchair', x: 22, y: 4 },
  // design
  { id: 'd1', type: 'bookshelf', x: 6, y: 8 },
  { id: 'd0', type: 'whiteboard', x: 0, y: 8 },
  { id: 'd2', type: 'picture', x: 10, y: 8 },
  { id: 'd3', type: 'rug', x: 5, y: 10 },
  { id: 'd4', type: 'puff', x: 0.4, y: 11 },
  { id: 'd5', type: 'plant', x: 10, y: 11 },
  // jogos
  { id: 'j1', type: 'neon', x: 15, y: 7.5 },
  { id: 'j2', type: 'picture', x: 18.5, y: 7.5 },
  { id: 'j3', type: 'picture', x: 21.5, y: 7.5 },
  { id: 'j4', type: 'arcade', x: 12.5, y: 8.6 },
  { id: 'j5', type: 'foosball', x: 14.5, y: 8.6 },
  { id: 'j6', type: 'puff', x: 17.5, y: 8.6 },
  { id: 'j7', type: 'fridge', x: 19.4, y: 8.6 },
  { id: 'j8', type: 'coffeemachine', x: 21.5, y: 8.6 },
  { id: 'j9', type: 'pooltable', x: 12.5, y: 10.4 },
  { id: 'j10', type: 'pingpong', x: 17, y: 10.4 },
  { id: 'j11', type: 'tv', x: 21, y: 10.4 },
  { id: 'j12', type: 'neon', x: 13, y: 12.6 },
  { id: 'j13', type: 'puff', x: 18.5, y: 12 },
  { id: 'j14', type: 'sofa', x: 20.5, y: 12 },
];

// Elenco: cada agente tem um roteiro em loop. status 'gone' = fora do escritório.
const S = (status, ms, tool = '', say = '', file = '') => ({ status, ms, tool, say, file });
export const DEMO_AGENTS = [
  {
    id: 'claude:a1b2c3', provider: 'claude', label: 'claude', room: 'codigo', desk: 0, offset: 0,
    script: [
      S('typing', 6000, 'Write', '', 'src/auth.js'), S('reading', 3500, 'Read', '', 'README.md'),
      S('done', 2600, '', 'auth pronta ✅'), S('idle', 9000),
      S('running', 3000, 'Bash'), S('typing', 3000, 'Write', 'alguém revê o #42?', 'src/auth.js'),
    ],
  },
  {
    id: 'gemini:z9y8x7', provider: 'gemini', label: 'gemini', room: 'codigo', desk: 1, offset: 9000,
    script: [
      S('reading', 5000, 'read_file', '', 'api.ts'), S('waiting', 4000, 'run_shell'),
      S('typing', 3500, 'edit', '', 'api.ts'), S('done', 2800, '', 'revisei o #42 👍'),
      S('idle', 9000), S('running', 2600, 'shell'),
    ],
  },
  {
    id: 'codex:q7w8e9', provider: 'codex', label: 'codex', room: 'geral', desk: 0, offset: 4000,
    script: [
      S('running', 5000, 'Bash'), S('typing', 4200, 'apply_patch', '', 'server.js'),
      S('error', 2500, '', 'build quebrou 💥'), S('typing', 2600, 'apply_patch', '', 'server.js'),
      S('done', 3000, '', 'deploy no ar 🚀'), S('idle', 9500), S('reading', 3200, 'grep'),
    ],
  },
  {
    id: 'cursor:m3n4b5', provider: 'cursor', label: 'cursor', room: 'geral', desk: 1, offset: 12000,
    script: [
      S('typing', 5200, 'composer', '', 'App.tsx'), S('waiting', 3600, 'terminal'),
      S('typing', 3000, 'composer', 'quase lá…', 'App.tsx'), S('done', 2400), S('idle', 8800),
    ],
  },
  {
    id: 'claude:rev123', provider: 'claude', label: 'reviewer', room: 'design', desk: 0, offset: 2000,
    script: [
      S('gone', 9000), S('walk', 2400), S('typing', 4600, 'Write'),
      S('done', 3000, '', 'PR aprovado, manda! 🎉'), S('reading', 4000, 'Read'), S('idle', 8500),
    ],
  },
  {
    id: 'gemini:art777', provider: 'gemini', label: 'designer', room: 'design', desk: 1, offset: 6000,
    script: [
      S('typing', 5000, 'generate'), S('done', 2800, '', 'design pronto 🎨'),
      S('idle', 9000), S('reading', 3600), S('waiting', 3200, 'tool'),
    ],
  },
];

// Estado do escritório no instante t (ms), com roteiros em loop.
export function demoStateAt(t) {
  const agents = [];
  for (const a of DEMO_AGENTS) {
    const total = a.script.reduce((s, p) => s + p.ms, 0);
    let tt = ((t + a.offset) % total + total) % total;
    let start = t - tt;
    for (const p of a.script) {
      if (tt < p.ms) {
        if (p.status !== 'gone') {
          const ag = { id: a.id, provider: a.provider, label: a.label, status: p.status, tool: p.tool, room: a.room, desk: a.desk, statusSince: start };
          if (p.file) ag.file = p.file;
          if (p.status === 'walk') ag.walkStart = start;
          if (p.say) { ag.say = p.say; ag.sayUntil = start + p.ms; }
          agents.push(ag);
        }
        break;
      }
      tt -= p.ms;
      start += p.ms;
    }
  }
  return { leisureMs: 2500, rooms: DEMO_ROOMS, objects: DEMO_OBJECTS, agents };
}
