// Compat: a cena da demo pública (docs/demo) é a fonte única do preview e do GIF.
import { demoStateAt, DEMO_ROOMS, DEMO_OBJECTS, DEMO_AGENTS } from '../docs/demo/demo-scene.js';
export { DEMO_ROOMS, DEMO_OBJECTS, DEMO_AGENTS };
export function DEMO_STATE(t) { return demoStateAt(t); }
