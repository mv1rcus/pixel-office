// constants.js — medidas do mapa, salas e layout das mesas.
// View: top-down. Os personagens SENTAM nas cadeiras atrás das mesas,
// de costas pro monitor; só ficam em pé enquanto caminham.

// office.js - pure drawing. Works on a browser CanvasRenderingContext2D or on
// the recording stub in test/render.js. Uses only fillRect/strokeRect/fillText.
// All art is procedural (drawn from code); no copied asset packs.
// View: top-down office. Characters SIT on chairs behind their desks, facing
// the monitor (we see them from behind); they stand only while walking in.

export const TILE = 16;
export const COLS = 24;
export const ROWS = 14;
export const SCALE = 3;

export const DOOR = { x: 12, y: 13 };

// Up to 4 room slots (2x2). Each slot has 2 desks.
const ROOM_SLOTS = [
  { x: 0,  y: 2.2, w: 12, h: 4.9, desks: [{ x: 3, y: 4 }, { x: 8, y: 4 }] },
  { x: 12, y: 2.2, w: 12, h: 4.9, desks: [{ x: 15, y: 4 }, { x: 20, y: 4 }] },
  { x: 0,  y: 7.3, w: 12, h: 5.2, desks: [{ x: 3, y: 9 }, { x: 8, y: 9 }] },
  { x: 12, y: 7.3, w: 12, h: 5.2, desks: [{ x: 15, y: 9 }, { x: 20, y: 9 }] },
];

export const DEFAULT_ROOMS = [
  { id: 'geral', name: 'Geral', color: '#5a6b8a' },
  { id: 'codigo', name: 'Código', color: '#40618a' },
  { id: 'design', name: 'Design', color: '#8a4061' },
  { id: 'jogos', name: 'Jogos', color: '#6a4a8a', kind: 'games' },
];

// rooms (from the server) merged into screen slots. Max 4 rendered.
export function layoutRooms(rooms) {
  const list = (rooms && rooms.length ? rooms : DEFAULT_ROOMS).slice(0, 4);
  return list.map((r, i) => ({ ...r, ...ROOM_SLOTS[i], desks: r.kind === 'games' ? [] : ROOM_SLOTS[i].desks }));
}

// standing spots + activities inside a games room
const FUN_ACTIVITIES = ['arcade', 'pool', 'foosball', 'tv', 'sofa', 'pingpong'];
export function funSpots(room) {
  const spots = [];
  for (let i = 0; i < 8; i++) {
    spots.push({
      x: (room.x + 1.5 + (i % 4) * 3) * TILE,
      y: (room.y + 2.2 + Math.floor(i / 4) * 1.8) * TILE,
      activity: FUN_ACTIVITIES[i % FUN_ACTIVITIES.length],
    });
  }
  return spots;
}

// desk position for an agent: {room, desk} -> {x, y} in tiles
export function deskPos(laidOut, agent) {
  const room = laidOut.find(r => r.id === agent.room) || laidOut[0];
  const d = room.desks[(agent.desk || 0) % room.desks.length];
  return d;
}
