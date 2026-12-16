import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { PLANS_EXTRA } from './plans.js';
import { CATALOG, CAT_GROUPS, sizeOf, nameOf, symbol, FABRICS, PAINTS } from './catalog.js';

/* ---------------------------------------------------------------
   Plan data — 1 unit = 1 foot. x → east (right), z → south (down)
   r: [x0, z0, x1, z1]
   sides: n/s/e/w → undefined = solid wall, 'open' = no wall,
          [[a,b], [a,b,'w'], [a,b,'o']] = door / window / open span
          (feet from the side's min x or min z)
   These only seed the default walls; walls are then an editable list.
---------------------------------------------------------------- */
const ROOMS_BROCHURE = [
  { id:'living',  name:'Living',          dims:`15'6" × 18'3"`, area:15.5*18.25, r:[4.5,21,20,39.25], floor:'tile',
    sides:{ n:'open', e:'open', w:[[1,7],[10,15,'w']], s:[[2,8,'w'],[11.5,15]] } },
  { id:'dining',  name:'Dining',          dims:`16'0" × 11'0"`, area:16*11, r:[20,21,36,32], floor:'tile',
    sides:{ n:'open', w:'open', s:'open', e:[[1,7]] } },
  // Kitchen: wall stubs either side of a wide opening to dining, window on the east wall
  { id:'kitchen', name:'Kitchen',         dims:`15'6" × 7'0"`, area:15.5*7, r:[20,32,35.5,39.25], floor:'kitchen',
    sides:{ n:[[2.5,10,'o']], e:[[3,5.5,'w']] } },
  { id:'master',  name:'Master Bedroom',  dims:`14'6" × 10'0"`, area:14.5*10, r:[0,11,14.5,21], floor:'wood',
    sides:{ n:[[8,11]], e:[[5.5,8.5]], w:[[2.5,7.5,'w']] } },
  { id:'closet',  name:'Walk-in Closet',  dims:`10'0" × 10'9"`, area:10*10.75, r:[3,0,13,11], floor:'wood',
    sides:{ n:[[0.5,5,'w']], e:[[1.75,4.25],[6.75,11,'o']], s:[[5,8]] } },
  // wardrobe niche between closet and duct (part of the closet)
  { id:'niche', r:[13,6.75,14.5,11], floor:'wood', type:'hall', sides:{ n:'open', s:'open', e:'open', w:'open' } },
  { id:'t1',      name:'Toilet',          dims:`5'3" × 6'9"`, area:5.25*6.75, r:[13,0,18.25,6.75], floor:'bath',
    note:'Attached to walk-in closet', sides:{ n:[[2.25,4.5,'w']], w:[[1.75,4.25]] } },
  { id:'t2',      name:'Toilet',          dims:`5'3" × 6'9"`, area:5.25*6.75, r:[18.25,0,23.5,6.75], floor:'bath',
    note:'Attached to Bedroom 2', sides:{ n:[[0.75,3,'w']], e:[[1.75,4.25]] } },
  { id:'bed2',    name:'Bedroom 2',       dims:`11'6" × 11'0"`, area:11.5*11, r:[23.5,0,35,11], floor:'wood',
    sides:{ n:[[3,8.5,'w']], e:[[3,8,'w']], w:[[1.75,4.25]], s:[[1,4]] } },
  { id:'t3',      name:'Toilet',          dims:`5'3" × 6'9"`, area:5.25*6.75, r:[18.25,14.25,23.5,21], floor:'bath',
    note:'Common toilet', sides:{ e:[[2.25,4.75]] } },
  { id:'bed1',    name:'Bedroom 1',       dims:`11'0" × 10'0"`, area:11*10, r:[29,11,40,21], floor:'wood',
    sides:{ w:[[1.5,4.5]], e:[[2.5,7.5,'w']] } },
  { id:'balL',    name:'Balcony',         dims:`4'0" × 7'9"`, area:4*7.75, r:[0.5,21,4.5,28.75], floor:'deck', type:'balcony',
    note:'Off living room', sides:{ n:'open', e:'open' } },
  { id:'balR',    name:'Balcony',         dims:`4'0" × 7'9"`, area:4*7.75, r:[36,21,40,28.75], floor:'deck', type:'balcony',
    note:'Off dining area', sides:{ n:'open', w:'open' } },
  // circulation (no labels, no walls of their own)
  { id:'passA', r:[14.5,14.25,18.25,21], floor:'tile', type:'hall', sides:{ n:'open', s:'open', e:'open', w:'open' } },
  { id:'passB', r:[23.5,11,29,21],       floor:'tile', type:'hall', sides:{ n:'open', s:'open', e:'open', w:'open' } },
  // service shafts — single clean rectangles with the X symbol
  { id:'duct',  name:'Duct', r:[14.5,6.75,23.5,14.25], type:'duct' },
  { id:'kshaft', r:[32.5,37.5,35.5,39.25], type:'duct' },
];

/* Video sample flat — rebuilt from the YouTube walkthrough (no plan or dimensions are shown
   in the video, so sizes are estimates; window placement follows the video frame by frame).
   North row: bedroom 1 | open-air cutout + common toilet | master study (corner windows) | master.
   Middle: long living–dining hall with a glass door to a balcony at each end.
   South row: drawing room, entrance foyer, kitchen + utility, bedroom 2 (corner windows). */
const ROOMS_VIDEO = [
  // Master: headboard on the west wall, one window on the north wall; study/wardrobe to the east
  { id:'master',  name:'Master Bedroom', r:[0,0,12,12.5], floor:'wood',
    sides:{ n:[[4,8.5,'w']], e:[[1,5.5,'o']], s:[[8.75,11.25]] } },
  { id:'mdress',  name:'Dressing', note:'Master study & glass wardrobe', r:[12,0,17,7.5], floor:'wood',
    sides:{ n:[[1.5,4.5,'w']], e:[[0.5,3.5,'w']], w:'open' } },
  { id:'mbath',   name:'Toilet', note:'Attached to master bedroom', r:[12,7.5,17,12.5], floor:'bath',
    sides:{ n:[[1,3.25]], w:'open' } },
  { id:'cwash',   name:'Toilet', note:'Common washroom', r:[17,6.5,22,12.5], floor:'bath',
    sides:{ n:[[1.5,3.5,'w']], s:[[1.25,3.75]] } },
  // Bedroom 1: headboard on the west wall, window on the north wall past the bed, door + glass wardrobe on the south wall
  { id:'bed1',    name:'Bedroom 1', r:[22,0,33,12.5], floor:'wood', sides:{ n:[[5,9.5,'w']], s:[[8,10.5]] } },
  { id:'living',  name:'Living', r:[0,12.5,16,25.5], floor:'tile', sides:{ n:'open', e:'open', s:'open', w:[[3.5,9.5,'g']] } },
  { id:'dining',  name:'Dining', r:[16,12.5,33,25.5], floor:'tile', sides:{ n:'open', w:'open', s:'open', e:[[3.5,9.5,'g']] } },
  { id:'balL',    name:'Balcony', note:'Off living room', r:[-5,14,0,24], floor:'deck', type:'balcony', sides:{ e:'open' } },
  { id:'balR',    name:'Balcony', note:'Off dining area', r:[33,14,38,25.5], floor:'deck', type:'balcony', sides:{ w:'open', s:'open' } },
  // Drawing room: door from the foyer, single window on the far (west) wall
  { id:'drawing', name:'Drawing Room', r:[0,25.5,10,38], floor:'wood', sides:{ w:[[5.5,9.5,'w']], e:[[1,4]] } },
  { id:'foyer',   name:'Foyer', note:'Main entrance', r:[10,25.5,14.5,38], floor:'tile', sides:{ n:'open', w:'open', e:'open', s:[[0.75,3.75]] } },
  // Kitchen has no window (as in the video); the window is in the utility behind it
  { id:'kitchen', name:'Kitchen', r:[14.5,25.5,24,33], floor:'kitchen', sides:{ n:[[3.5,9.5,'o']], s:[[7,9]] } },
  { id:'utility', name:'Utility', r:[14.5,33,24,38], floor:'bath', sides:{ n:'open', s:[[2.75,6.75,'w']] } },
  { id:'bath2',   name:'Toilet', note:'Attached to Bedroom 2', r:[24,25.5,28.5,32], floor:'bath', sides:{ s:[[1,3.5]] } },
  { id:'dress2',  name:'Dressing', note:'Bedroom 2 wardrobe area', r:[24,32,28.5,38], floor:'wood', sides:{ n:'open', e:'open', w:'open', s:[[1,3.5,'w']] } },
  // Bedroom 2: headboard on the east wall; corner windows — one beside the bed, one on the south wall
  { id:'bed2',    name:'Bedroom 2', r:[28.5,25.5,38,38], floor:'wood',
    sides:{ n:[[0.5,3]], w:[[6.5,12.5,'o']], s:[[4.75,8.75,'w']], e:[[7.75,11.75,'w']] } },
];
/* Every plan you can start a layout from. `furnish` is called once the furniture helpers exist;
   entry = where the walk-through starts [x, z, yaw] (just inside the front door). */
const PLANS = {
  ...PLANS_EXTRA,
  video:    { name: '3 BHK sample flat', icon: '▦', rooms: ROOMS_VIDEO, furnish: () => furnishVideo(), entry: [12.25, 36.8, 0],
              title: '3 BHK Sample Flat<br>Video Walkthrough', sub: 'Rebuilt from the YouTube sample-flat tour · room sizes are estimates', sba: '~1,799 sq.ft' },
  brochure: { name: '3 BHK Grand', icon: '▣', rooms: ROOMS_BROCHURE, furnish: () => furnishBrochure(), entry: [17.5, 37.5, 0.15] },
};
const STARTERS = ['blank', 'studio', 'onebhk', 'twobhk', 'video', 'brochure', 'loft'];   // gallery order
for (const P of Object.values(PLANS)) for (const r of P.rooms) if (r.name && !r.dims && r.type !== 'duct') {
  const w = r.r[2] - r.r[0], d = r.r[3] - r.r[1];
  const f = v => { const i = Math.round(v * 12); return `${Math.floor(i / 12)}'${i % 12}"`; };
  r.dims = `≈ ${f(w)} × ${f(d)}`; r.area = w * d;
}
/* Storeys: a layout can have several floors stacked up. Index 0 is the ground floor (its plan is the
   layout's plan, `bhk-plan`); each floor above has its own plan, walls, floors and furniture, kept under
   the same keys with an `@<level>` suffix. Only the floor you are on is live (editable, walkable);
   the others are drawn above / below it. Switching floors reloads the page, keeping your view. */
const LEVEL_H = 10;                                      // floor-to-floor height: 9.5 ft walls + slab
const storeyName = i => ['Ground floor', 'First floor', 'Second floor', 'Third floor', 'Fourth floor'][i] || `Floor ${i}`;
const GROUND = Object.hasOwn(PLANS, localStorage.getItem('bhk-plan') || '') ? localStorage.getItem('bhk-plan') : 'video';
const STOREYS = (() => {
  try {
    const s = JSON.parse(localStorage.getItem('bhk-storeys') || 'null');
    if (Array.isArray(s) && s.length) return s.map((x, i) => ({ name: String(x?.name || storeyName(i)).slice(0, 40), ...(i ? { plan: Object.hasOwn(PLANS, String(x?.plan)) ? x.plan : 'blank' } : {}) }));
  } catch {}
  return [{ name: storeyName(0) }];
})();
const LEVEL = Math.min(STOREYS.length - 1, Math.max(0, parseInt(localStorage.getItem('bhk-level'), 10) || 0));
const planOf = k => (k ? STOREYS[k].plan : GROUND);
const SUF = k => (k ? `@${k}` : '');
const PLAN = planOf(LEVEL);
// browser storage for the working copy of each plan (a saved layout is a copy of these)
const KEYS = {
  video:    { walls: 'bhk-video-walls-v2', furn: 'bhk-video-furniture-v2', names: 'bhk-video-room-names' },
  brochure: { walls: 'bhk-grand-walls-v4', furn: 'bhk-grand-furniture-v1', names: 'bhk-brochure-room-names' },
};
for (const id in PLANS) KEYS[id] ||= { walls: `bhk-${id}-walls`, furn: `bhk-${id}-furniture`, names: `bhk-${id}-room-names` };
for (const id in KEYS) KEYS[id].floors ||= `bhk-${id}-floors`;
/* Floors: the plan's rooms are the default floor pieces. Once you edit floors (Edit → Floors) the
   pieces are stored per layout — { id, name, r:[x0,z0,x1,z1], floor, type } — and replace the plan's
   rooms (ducts stay). The plan's own rooms still seed the default walls. */
const PLAN_ROOMS = PLANS[PLAN].rooms;
const keyOf = (k, kind) => KEYS[planOf(k)][kind] + SUF(k);  // storage key of one storey's walls / furn / names / floors
const FLOORS_KEY = keyOf(LEVEL, 'floors');
// area covered by a set of rectangles, counting overlaps once
function unionArea(rects) {
  const xs = [...new Set(rects.flatMap(r => [r[0], r[2]]))].sort((a, b) => a - b);
  let a = 0;
  for (let i = 0; i < xs.length - 1; i++) {
    const mx = (xs[i] + xs[i + 1]) / 2;
    const spans = rects.filter(r => r[0] <= mx && r[2] >= mx).map(r => [r[1], r[3]]).sort((p, q) => p[0] - q[0]);
    let len = 0, cur = null;
    for (const [z0, z1] of spans) { if (!cur || z0 > cur[1]) { if (cur) len += cur[1] - cur[0]; cur = [z0, z1]; } else cur[1] = Math.max(cur[1], z1); }
    if (cur) len += cur[1] - cur[0];
    a += len * (xs[i + 1] - xs[i]);
  }
  return a;
}
const toPiece = r => ({ id: r.id, name: r.defName ?? r.name ?? '', r: [...r.r], floor: r.floor, ...(r.type && r.type !== 'duct' ? { type: r.type } : {}), ...(r.dir ? { dir: r.dir } : {}) });
function readFloors(k) {                                 // a storey's drawn floors, or null = its plan's rooms
  try {
    const f = JSON.parse(localStorage.getItem(keyOf(k, 'floors')) || 'null');
    return Array.isArray(f) ? f.filter(p => Array.isArray(p?.r) && p.r.length === 4 && p.r.every(Number.isFinite) && p.r[2] > p.r[0] && p.r[3] > p.r[1]) : null;
  } catch { return null; }
}
const piecesOf = k => readFloors(k) || PLANS[planOf(k)].rooms.filter(r => r.type !== 'duct').map(toPiece);
const storedFloors = readFloors(LEVEL);
/* stairs are floor pieces of kind 'stairs'; dir = the way you walk going up (n = towards the top of the plan).
   They rise to the storey above, which gets a stairwell cut into its floor. */
const stairsOf = k => (k >= 0 && k < STOREYS.length ? piecesOf(k).filter(p => p.type === 'stairs').map(p => ({ r: p.r.map(Number), dir: 'nsew'.includes(p.dir) && p.dir ? p.dir : 'n' })) : []);
const UP_STAIRS = stairsOf(LEVEL);                       // stairs on this floor, going up
const HOLES = stairsOf(LEVEL - 1);                       // stairwells in this floor (stairs coming up from below)
const HAS_ABOVE = LEVEL < STOREYS.length - 1;            // top floor: its stairs don't lead anywhere yet
// 0 at the bottom of a flight, 1 at the top; null when (x, z) is not on it
function stairT(s, x, z) {
  const [x0, z0, x1, z1] = s.r;
  if (x < x0 || x > x1 || z < z0 || z > z1) return null;
  return s.dir === 'n' ? (z1 - z) / (z1 - z0) : s.dir === 's' ? (z - z0) / (z1 - z0) : s.dir === 'e' ? (x - x0) / (x1 - x0) : (x1 - x) / (x1 - x0);
}
// rectangle a minus the rectangles in `holes` → list of rectangles
function cutRects(a, holes) {
  let out = [a];
  for (const h of holes) {
    const next = [];
    for (const r of out) {
      const ix0 = Math.max(r[0], h[0]), iz0 = Math.max(r[1], h[1]), ix1 = Math.min(r[2], h[2]), iz1 = Math.min(r[3], h[3]);
      if (ix0 >= ix1 - 1e-6 || iz0 >= iz1 - 1e-6) { next.push(r); continue; }
      if (r[1] < iz0) next.push([r[0], r[1], r[2], iz0]);
      if (iz1 < r[3]) next.push([r[0], iz1, r[2], r[3]]);
      if (r[0] < ix0) next.push([r[0], iz0, ix0, iz1]);
      if (ix1 < r[2]) next.push([ix1, iz0, r[2], iz1]);
    }
    out = next;
  }
  return out;
}
const ROOMS = !storedFloors ? PLAN_ROOMS : [
  ...storedFloors.map(p => {
    const o = PLAN_ROOMS.find(r => r.id && r.id === p.id);
    const r = { id: /^[\w-]{1,40}$/.test(p.id || '') ? p.id : `f${Math.random().toString(36).slice(2, 7)}`, name: String(p.name || ''), r: p.r.map(Number), floor: p.floor || 'tile',
      ...(['balcony', 'hall', 'stairs'].includes(p.type) ? { type: p.type } : {}), ...(p.type === 'stairs' ? { dir: 'nsew'.includes(p.dir) && p.dir ? p.dir : 'n' } : {}),
      ...(o ? { note: o.note, sides: o.sides } : {}) };
    if (o && o.dims && o.r.join() === r.r.join()) { r.dims = o.dims; r.area = o.area; }
    else if (r.name) {
      const w = r.r[2] - r.r[0], d = r.r[3] - r.r[1];
      const f = v => { const i = Math.round(v * 12); return `${Math.floor(i / 12)}'${i % 12}"`; };
      r.dims = `≈ ${f(w)} × ${f(d)}`; r.area = w * d;
    }
    return r;
  }),
  ...PLAN_ROOMS.filter(r => r.type === 'duct'),
];
// room names can be changed per layout: { roomId: 'New name' }
const NAMES_KEY = keyOf(LEVEL, 'names');
for (const r of ROOMS) r.defName = r.name;
try { const n = JSON.parse(localStorage.getItem(NAMES_KEY) || '{}'); for (const r of ROOMS) if (r.id && n[r.id]) r.name = n[r.id]; } catch {}

const WALL_T = 0.4, DOOR_H = 7, SILL_H = 3, HEAD_H = 7, FULL_H = 9.5, RAIL_H = 3.5;
const BBOX = !ROOMS.some(r => r.type !== 'duct') ? [0, 0, 32, 25] : ROOMS.reduce((b, r) => [Math.min(b[0], r.r[0]), Math.min(b[1], r.r[1]), Math.max(b[2], r.r[2]), Math.max(b[3], r.r[3])], [1e9, 1e9, -1e9, -1e9]);
const CENTER = new THREE.Vector3((BBOX[0] + BBOX[2]) / 2, 0, (BBOX[1] + BBOX[3]) / 2);
const STORE_KEY = keyOf(LEVEL, 'walls');

/* ---------------- default walls from room data ---------------- */
function generateWalls(planRooms = PLAN_ROOMS) {
  const PRI = { rail: 1, wall: 2, window: 3, slider: 3, door: 4, none: 5 };
  const lines = new Map();
  const getLine = (o, c) => { const k = o + c; if (!lines.has(k)) lines.set(k, { o, c, cells: new Map() }); return lines.get(k); };
  const fill = (L, a, b, type) => {
    for (let i = Math.round(a * 4); i < Math.round(b * 4); i++) {
      const cur = L.cells.get(i);
      if (!cur || PRI[type] > PRI[cur]) L.cells.set(i, type);
    }
  };
  for (const r of planRooms) {
    if (r.type === 'duct' || r.type === 'hall') continue;
    const [x0, z0, x1, z1] = r.r;
    for (const side of ['n', 's', 'e', 'w']) {
      const spec = r.sides?.[side];
      if (spec === 'open') continue;
      const horiz = side === 'n' || side === 's';
      const L = getLine(horiz ? 'h' : 'v', horiz ? (side === 'n' ? z0 : z1) : (side === 'w' ? x0 : x1));
      const s0 = horiz ? x0 : z0, s1 = horiz ? x1 : z1;
      fill(L, s0, s1, r.type === 'balcony' ? 'rail' : 'wall');
      for (const [a, b, k] of spec || []) fill(L, s0 + a, s0 + b, k === 'w' ? 'window' : k === 'o' ? 'none' : k === 'g' ? 'slider' : 'door');
    }
  }
  // no walls inside duct rectangles (keeps shafts clean)
  const inDuct = (x, z) => planRooms.some(r => r.type === 'duct' && x > r.r[0] + 0.01 && x < r.r[2] - 0.01 && z > r.r[1] + 0.01 && z < r.r[3] - 0.01);
  const segs = [];
  for (const L of lines.values()) {
    const idx = [...L.cells.keys()].sort((a, b) => a - b);
    let start = null, prev = null, type = null;
    const flush = () => {
      if (start === null || type === 'none') return;
      const a = start / 4, b = (prev + 1) / 4;
      segs.push(L.o === 'h' ? { x1: a, z1: L.c, x2: b, z2: L.c, type } : { x1: L.c, z1: a, x2: L.c, z2: b, type });
    };
    for (const i of idx) {
      const t = L.cells.get(i);
      const mid = (i + 0.5) / 4;
      if (L.o === 'h' ? inDuct(mid, L.c) : inDuct(L.c, mid)) { flush(); start = null; continue; }
      if (start !== null && i === prev + 1 && t === type) { prev = i; continue; }
      flush(); start = i; prev = i; type = t;
    }
    flush();
  }
  segs.forEach((s, i) => { s.id = i + 1; s.t = s.type === 'rail' ? 0.25 : WALL_T; });
  return segs;
}
function loadWalls(key = STORE_KEY) {
  try {
    const a = JSON.parse(localStorage.getItem(key));
    if (Array.isArray(a) && a.every(w => ['x1', 'z1', 'x2', 'z2', 'id'].every(k => typeof w[k] === 'number'))) return a;
  } catch {}
  return null;
}
let walls = loadWalls() || generateWalls();
const saveWalls = () => localStorage.setItem(STORE_KEY, JSON.stringify(walls));

/* ---------------- renderer / scene ---------------- */
const app = document.getElementById('app');
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x5b4334);
scene.fog = new THREE.Fog(0x5b4334, 120, 260);

const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.1, 600);
camera.position.copy(CENTER).add(new THREE.Vector3(30, 46, 52));

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.copy(CENTER);
controls.enableDamping = true;
controls.maxPolarAngle = Math.PI * 0.47;
controls.minDistance = 8;
controls.maxDistance = 160;

scene.add(new THREE.HemisphereLight(0xfff6ea, 0x6b5546, 1.15));
const sun = new THREE.DirectionalLight(0xfff1dc, 2.1);
sun.position.copy(CENTER).add(new THREE.Vector3(-30, 55, 28));
sun.target.position.copy(CENTER);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
Object.assign(sun.shadow.camera, { left:-38, right:38, top:38, bottom:-38, near:1, far:320 });   // far: room for long morning/evening shadows
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.02;
scene.add(sun, sun.target);

const ground = new THREE.Mesh(new THREE.CircleGeometry(140, 64), new THREE.MeshStandardMaterial({ color: 0x6e5444, roughness: 1 }));
ground.rotation.x = -Math.PI / 2;
ground.position.set(CENTER.x, -0.45 - LEVEL * LEVEL_H, CENTER.z);   // under the ground floor
ground.receiveShadow = true;
scene.add(ground);

/* ---------------- materials ---------------- */
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...o });

function canvasTex(draw, size = 256) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  draw(c.getContext('2d'), size);
  return c;
}
const tiles = (base, light, hue, sat) => (g, s) => {
  g.fillStyle = base; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
    g.fillStyle = `hsl(${hue},${sat}%,${light + Math.random() * 4}%)`; g.fillRect(i * s / 2 + 2, j * s / 2 + 2, s / 2 - 4, s / 2 - 4);
  }
};
const CANVASES = {
  tile: [canvasTex(tiles('#ece6da', 88, 36, 22)), 4],      // 2ft tiles
  kitchen: [canvasTex(tiles('#e9e5dd', 90, 40, 14)), 4],   // light 2ft tiles, as in the brochure kitchen
  wood: [canvasTex((g, s) => {
    const ph = s / 8;
    for (let i = 0; i < 8; i++) {
      g.fillStyle = `hsl(28,${38 + Math.random() * 10}%,${52 + Math.random() * 8}%)`; g.fillRect(0, i * ph, s, ph);
      g.fillStyle = 'rgba(60,35,20,.35)'; g.fillRect(0, i * ph, s, 1.5);
      g.fillRect((i * 97) % s, i * ph, 1.5, ph);
      for (let k = 0; k < 6; k++) { g.fillStyle = 'rgba(90,50,25,.08)'; g.fillRect(0, i * ph + Math.random() * ph, s, 1); }
    }
  }), 4],
  bath: [canvasTex(tiles('#7d8584', 58, 180, 4)), 2],
  carpet: [canvasTex((g, s) => {                               // deep plum home-theatre carpet
    g.fillStyle = '#3d2630'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '255,220,230,.05' : '0,0,0,.18'})`; g.fillRect(Math.random() * s, Math.random() * s, 1.5, 1.5); }
  }), 6],
  deck: [canvasTex((g, s) => {
    const ph = s / 6;
    for (let i = 0; i < 6; i++) {
      g.fillStyle = `hsl(25,30%,${36 + Math.random() * 6}%)`; g.fillRect(i * ph, 0, ph, s);
      g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(i * ph, 0, 2, s);
    }
  }), 3],
};

const wallMat = mat(0xf4efe8, { roughness: 0.9 });
const capMat = mat(0x3b3430, { roughness: 0.9 });
const wallMats = [wallMat, wallMat, capMat, wallMat, wallMat, wallMat];
const selMat = mat(0xe8822a, { roughness: 0.6, emissive: 0xe8822a, emissiveIntensity: 0.25 });
const hovMat = mat(0xf3c08f, { roughness: 0.8 });
const doorMat = mat(0x8a6a4a, { roughness: 0.8 });
const doorGhost = new THREE.MeshStandardMaterial({ color: 0xc9a27a, transparent: true, opacity: 0.35, depthWrite: false });
const glassMat = new THREE.MeshPhysicalMaterial({ color: 0xbfe3ee, transparent: true, opacity: 0.28, roughness: 0.05, depthWrite: false });
const railMat = mat(0x2d2d2d, { metalness: 0.6, roughness: 0.4 });
// Windows: tinted glass + dark aluminium frame, always drawn to full window height so they
// stay visible even when the walls are cut away
const winGlass = new THREE.MeshPhysicalMaterial({ color: 0x5fb4e6, transparent: true, opacity: 0.5, roughness: 0.05, metalness: 0.1, depthWrite: false, side: THREE.DoubleSide });
const winFrame = mat(0x30363c, { metalness: 0.5, roughness: 0.35 });
const slabSide = mat(0x8f8379);

// duct top: dark fill with dashed X, like the brochure symbol
function ductTopMat(w, d) {
  const px = 24, c = document.createElement('canvas');
  c.width = Math.round(w * px); c.height = Math.round(d * px);
  const g = c.getContext('2d');
  g.fillStyle = '#5f5c59'; g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = '#2b2927'; g.lineWidth = 3; g.setLineDash([10, 8]);
  g.beginPath(); g.moveTo(0, 0); g.lineTo(c.width, c.height); g.moveTo(c.width, 0); g.lineTo(0, c.height); g.stroke();
  g.setLineDash([]); g.lineWidth = 5; g.strokeStyle = '#3b3430'; g.strokeRect(0, 0, c.width, c.height);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map: t, roughness: 1 });
}

/* ---------------- helpers ---------------- */
function box(parent, w, h, d, x, y, z, material, { shadow = true, rotY = 0 } = {}) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z);
  m.rotation.y = rotY;
  if (shadow) { m.castShadow = true; m.receiveShadow = true; }
  parent.add(m);
  return m;
}
function cyl(parent, rt, rb, h, x, y, z, material, seg = 20) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), material);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  parent.add(m); return m;
}

/* ---------------- floors ---------------- */
const floorGroup = new THREE.Group(); scene.add(floorGroup);
const floorMeshes = [];
const floorTex = {};                                  // one texture per material, shared by every piece
const slabGeo = new THREE.BoxGeometry(1, 0.4, 1);     // unit slab, scaled to each piece
// Lay one floor slab per piece (cut around stairwells). Later pieces draw on top where they overlap.
function floorSlab(group, r, rect, i) {
  const key = CANVASES[r.floor] ? r.floor : 'tile';
  if (!floorTex[key]) {
    const t = floorTex[key] = new THREE.CanvasTexture(CANVASES[key][0]);
    t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  }
  const top = new THREE.MeshStandardMaterial({ map: floorTex[key].clone(), roughness: ['tile', 'kitchen'].includes(key) ? 0.45 : 0.8, emissive: 0xe8822a, emissiveIntensity: 0,
 });
  top.map.needsUpdate = true;
  const m = new THREE.Mesh(slabGeo, [slabSide, slabSide, top, slabSide, slabSide, slabSide]);
  m.receiveShadow = true; m.castShadow = group !== floorGroup;
  m.userData.room = r; m.userData.rect = rect;
  placeFloor(m);
  group.add(m);
  return m;
}
function placeFloor(m) {                              // size / position a slab from its piece (cheap: used while dragging)
  const r = m.userData.room, [x0, z0, x1, z1] = m.userData.rect || r.r, w = x1 - x0, d = z1 - z0, ft = (CANVASES[r.floor] || CANVASES.tile)[1];
  m.scale.set(w, 1, d);
  m.position.set(x0 + w / 2, -0.2, z0 + d / 2);
  m.material[2].map.repeat.set(w / ft, d / ft);
}
// a flight of 16 open treads on a central stringer, rising LEVEL_H towards s.dir
const stepMat = mat(0xa98058, { roughness: 0.55 }), stringerMat = mat(0x2d2a28, { roughness: 0.5 }), stairRailMat = mat(0x2d2a28, { metalness: 0.6, roughness: 0.35 });
/* The stairs of the floor you're on never stand taller than its walls: a clipping plane cuts them at the
   wall height you're viewing (full 9′6″, the cutaway, …), like the furniture. Floors below keep whole stairs. */
const stairCap = new THREE.Plane(new THREE.Vector3(0, -1, 0), FULL_H);
renderer.localClippingEnabled = true;
const liveStairMats = [stepMat, stringerMat, stairRailMat].map(m => { const c = m.clone(); c.clippingPlanes = [stairCap]; c.clipShadows = true; return c; });
function setStairCap(h) { stairCap.constant = (h > 0 ? Math.min(h, FULL_H) : FULL_H) + 0.02; }
function stairMeshes(group, s, [tMat, sMat, rMat] = [stepMat, stringerMat, stairRailMat]) {
  const [x0, z0, x1, z1] = s.r, n = 16, rise = LEVEL_H / n, alongZ = s.dir === 'n' || s.dir === 's';
  const len = alongZ ? z1 - z0 : x1 - x0, wid = alongZ ? x1 - x0 : z1 - z0, tread = len / n;
  const at = t => (s.dir === 'n' ? [0, z1 - t * len] : s.dir === 's' ? [0, z0 + t * len] : s.dir === 'e' ? [x0 + t * len, 0] : [x1 - t * len, 0]);
  const g = new THREE.Group(); g.userData.stairs = true; group.add(g);
  for (let i = 0; i < n; i++) {
    const [ax, az] = at((i + 0.5) / n), y = (i + 1) * rise - 0.09;
    if (alongZ) box(g, wid - 0.1, 0.18, tread + 0.06, (x0 + x1) / 2, y, az, tMat);
    else box(g, tread + 0.06, 0.18, wid - 0.1, ax, y, (z0 + z1) / 2, tMat);
  }
  const diag = Math.hypot(len, LEVEL_H), ang = Math.atan2(LEVEL_H, len);
  const str = box(g, alongZ ? 0.6 : diag, 0.35, alongZ ? diag : 0.6, (x0 + x1) / 2, LEVEL_H / 2 - 0.35, (z0 + z1) / 2, sMat);
  if (alongZ) str.rotation.x = s.dir === 'n' ? ang : -ang; else str.rotation.z = s.dir === 'e' ? ang : -ang;
  // a slim handrail on one side, 3 ft above the treads
  const rail = box(g, alongZ ? 0.12 : diag, 0.12, alongZ ? diag : 0.12, alongZ ? x1 - 0.1 : (x0 + x1) / 2, LEVEL_H / 2 + 3, alongZ ? (z0 + z1) / 2 : z1 - 0.1, rMat);
  if (alongZ) rail.rotation.x = str.rotation.x; else rail.rotation.z = str.rotation.z;
  return g;
}
const stairGroup = new THREE.Group(); scene.add(stairGroup);
function buildFloors(list) {
  for (const m of floorMeshes) { m.material[2].map.dispose(); m.material[2].dispose(); floorGroup.remove(m); }
  floorMeshes.length = 0;
  stairGroup.traverse(o => o.geometry && o.geometry.dispose()); stairGroup.clear();
  const holes = HOLES.map(h => h.r), pieces = list.filter(r => r.type !== 'duct');
  pieces.forEach((r, i) => {
    const mats = [], cut = [...holes, ...pieces.slice(i + 1).map(o => o.r)];      // later pieces lie on top of earlier ones
    const rects = cutRects(r.r, cut), whole = rects.length === 1 && rects[0].join() === r.r.join();
    for (const rect of rects) { const m = floorSlab(floorGroup, r, whole ? null : rect, i); floorMeshes.push(m); mats.push(m.material[2]); }
    // hover highlight lights up every part of a piece that a stairwell split
    r.topMat = mats.length === 1 ? mats[0] : { set emissiveIntensity(v) { for (const m of mats) m.emissiveIntensity = v; }, get emissiveIntensity() { return mats[0]?.emissiveIntensity || 0; } };
    if (r.type === 'stairs') stairMeshes(stairGroup, { r: r.r, dir: r.dir || 'n' }, liveStairMats);
  });
}
buildFloors(ROOMS);

/* ---------------- walk-through only: ceiling + room lights ----------------
   A white ceiling over every indoor room (it also blocks the sun, so daylight only comes in
   through windows and glass doors), warm ceiling lights with visible downlight fixtures. */
const interior = new THREE.Group(); interior.visible = false; scene.add(interior);
const roomLights = [];
/* light switches (walk-through): every room has one real light whose brightness is the sum of the
   fixtures switched on in it — ceiling downlights, cove strips, lamps, pendants, mirror lights,
   balcony wall lights. Each fixture also glows only while it's switched on. */
const LIGHT_KINDS = {
  ceiling: { icon: '💡', name: 'Ceiling', w: 1.0 },
  cove:    { icon: '〰️', name: 'Cove strip', w: 0.45 },
  lamp:    { icon: '🛏️', name: 'Bedside lamps', w: 0.3 },
  pendant: { icon: '🔆', name: 'Pendant', w: 0.4 },
  mirror:  { icon: '🪞', name: 'Mirror light', w: 0.4 },
  wall:    { icon: '🏮', name: 'Wall light', w: 1.0 },
};
const lightRooms = [];             // { r, L, kinds:Set, mats:{ kind: [materials] } }
const lightRoomById = new Map();
const furnFixtures = [];           // { kind, mat, item } — lamps etc. that move with their furniture
const FIX_ON = 0xfff4dc, FIX_OFF = 0x8d877f;
{
  const ceilMat = new THREE.MeshStandardMaterial({ color: 0xf3eee7, roughness: 0.95, side: THREE.DoubleSide });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xd9d2c8, roughness: 0.5, metalness: 0.3 });
  const discGeo = new THREE.CircleGeometry(0.22, 20), rimGeo = new THREE.RingGeometry(0.22, 0.32, 20);
  const addLight = (r, x, y, z, range, on) => {
    const L = new THREE.PointLight(0xffdcae, 0, range, 1.4);
    L.userData.on = on; L.position.set(x, y, z);
    roomLights.push(L); scene.add(L);
    const lr = { r, L, kinds: new Set(), mats: {} };
    lightRooms.push(lr); lightRoomById.set(r.id, lr);
    return lr;
  };
  for (const r of ROOMS) {
    if (r.type === 'duct') continue;
    const [x0, z0, x1, z1] = r.r, w = x1 - x0, d = z1 - z0, area = w * d;
    if (r.type === 'balcony') {
      // a wall light on the house side of the balcony
      const o = r.sides?.e === 'open' ? 'e' : r.sides?.w === 'open' ? 'w' : r.sides?.n === 'open' ? 'n' : 's';
      const x = o === 'e' ? x1 - 0.25 : o === 'w' ? x0 + 0.25 : (x0 + x1) / 2, z = o === 'n' ? z0 + 0.25 : o === 's' ? z1 - 0.25 : (z0 + z1) / 2;
      const lr = addLight(r, x, 6.6, z, 16, 14);
      const m = new THREE.MeshBasicMaterial({ color: FIX_OFF });
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.7, 0.5), m); s.position.set(x, 6.9, z); scene.add(s);
      lr.kinds.add('wall'); lr.mats.wall = [m];
      continue;
    }
    for (const [cx0, cz0, cx1, cz1] of cutRects(r.r, HAS_ABOVE ? UP_STAIRS.map(s => s.r) : [])) {   // open above stairs going up (if there's a floor to reach)
      const c = new THREE.Mesh(new THREE.PlaneGeometry(cx1 - cx0, cz1 - cz0), ceilMat);
      c.rotation.x = Math.PI / 2;                       // faces down into the room
      c.position.set((cx0 + cx1) / 2, FULL_H, (cz0 + cz1) / 2);
      c.castShadow = true;
      interior.add(c);
    }
    if (!r.name && r.type !== 'hall') continue;
    if (!r.id) r.id = `hall${x0}_${z0}`;
    const lr = addLight(r, x0 + w / 2, FULL_H - 1.2, z0 + d / 2, Math.hypot(w, d) * 1.1 + 4, Math.min(60, 9 + area * 0.18));
    // downlights: a grid of fixtures roughly every 5 ft
    const fixMat = new THREE.MeshBasicMaterial({ color: FIX_ON });
    lr.kinds.add('ceiling'); lr.mats.ceiling = [fixMat];
    const nx = Math.max(1, Math.round(w / 5)), nz = Math.max(1, Math.round(d / 5));
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const fx = x0 + (i + 0.5) * w / nx, fz = z0 + (j + 0.5) * d / nz;
      for (const [geo, m, y] of [[discGeo, fixMat, FULL_H - 0.02], [rimGeo, rimMat, FULL_H - 0.015]]) {
        const f = new THREE.Mesh(geo, m); f.rotation.x = Math.PI / 2; f.position.set(fx, y, fz); interior.add(f);
      }
    }
    // cove: a glowing LED strip around the edge of the ceiling in the bigger rooms
    if (area >= 90) {
      const cm = new THREE.MeshBasicMaterial({ color: FIX_OFF });
      lr.kinds.add('cove'); lr.mats.cove = [cm];
      const y = FULL_H - 0.35, inset = 0.45;
      for (const [cw, cd, cx, cz] of [[w - inset * 2, 0.1, x0 + w / 2, z0 + inset], [w - inset * 2, 0.1, x0 + w / 2, z1 - inset],
                                      [0.1, d - inset * 2, x0 + inset, z0 + d / 2], [0.1, d - inset * 2, x1 - inset, z0 + d / 2]]) {
        const st = new THREE.Mesh(new THREE.BoxGeometry(cw, 0.08, cd), cm); st.position.set(cx, y, cz); interior.add(st);
      }
    }
  }
}
// a material that glows when its fixture is switched on (furniture lamps, pendants, mirror lights)
function fixtureMat(kind, item, color = 0xfff0d8, glow = 0xffc27a) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.6, emissive: glow, emissiveIntensity: 0 });
  if (!itemSink) furnFixtures.push({ kind, mat: m, item });
  return m;
}
const hemi = scene.children.find(o => o.isHemisphereLight);
const outdoor = { hemiSky: hemi.color.clone(), hemiGround: hemi.groundColor.clone(), bg: scene.background.clone(), fog: scene.fog.color.clone(), ground: ground.material.color.clone(), hemi: hemi.intensity, exp: renderer.toneMappingExposure,
  sunPos: sun.position.clone(), sunColor: sun.color.clone(), sunI: sun.intensity };
const bgColor = scene.background;
function setInterior(on) {
  interior.visible = on;
  applyLight();
}

/* ---------------- sun simulator ----------------
   The sun travels along an arc from the east horizon, over the top of the house, to the west horizon.
   a = 0 … 180 (0 = sunrise in the east, 90 = overhead, 180 = sunset in the west), or night.
   Plan orientation: the top of the plan is EAST, the bottom (main entrance) WEST, left NORTH, right SOUTH,
   so east = −z, up = +y, and the sun leans slightly to the south (+x), as it does in Bangalore. */
const SUN_KEY = 'bhk-sun-v1';
var leaving = false;              // set while switching layout / project: nothing may save over the new data
var sunSt = { mode: 'studio', a: 45, roof: true };
try { Object.assign(sunSt, JSON.parse(localStorage.getItem(SUN_KEY) || '{}')); } catch {}
const saveSun = () => localStorage.setItem(SUN_KEY, JSON.stringify({ mode: sunSt.mode, a: Math.round(sunSt.a), roof: sunSt.roof }));
const sunDirOf = a => {
  const r = THREE.MathUtils.degToRad(Math.min(177, Math.max(3, a)));
  return new THREE.Vector3(0.06, Math.sin(r), -Math.cos(r)).normalize();
};
const MOON_DIR = new THREE.Vector3(0.45, 0.72, -0.35).normalize();
// sky dome: a big sphere around the camera with a vertical gradient and a glowing sun disc
const skyU = { top: { value: new THREE.Color() }, horizon: { value: new THREE.Color() }, bottom: { value: new THREE.Color() },
  sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Color() }, disc: { value: 1 }, glow: { value: 0.3 } };
const dome = new THREE.Mesh(new THREE.SphereGeometry(450, 32, 16), new THREE.ShaderMaterial({
  uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false,
  vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform vec3 top, horizon, bottom, sunDir, sunCol; uniform float disc, glow; varying vec3 vDir;
    void main(){ vec3 d = normalize(vDir); float h = d.y;
      vec3 c = h > 0.0 ? mix(horizon, top, pow(min(1.0, h / 0.55), 0.6)) : mix(horizon, bottom, min(1.0, -h * 6.0));
      float s = max(dot(d, sunDir), 0.0);
      c += sunCol * (smoothstep(0.99935, 0.9997, s) * disc + pow(s, 14.0) * glow + pow(s, 180.0) * glow);
      gl_FragColor = vec4(c, 1.0); }`,
}));
dome.renderOrder = -10; dome.frustumCulled = false; dome.visible = false;
scene.add(dome);
// colour keys by sun height (degrees): sky top, horizon, sun colour, sun strength, hemi sky, hemi ground, hemi strength, ground, exposure
const SKY_KEYS = [
  [0,  0x4d5f96, 0xf8a160, 0xff8c42, 1.45, 0xffc9a3, 0x5a4840, 0.58, 0x5e6440, 1.14],
  [12, 0x5d84c6, 0xf4c595, 0xffb877, 1.95, 0xffe2c4, 0x655644, 0.78, 0x667548, 1.08],
  [45, 0x4a8bd6, 0xc5def0, 0xffefdb, 2.45, 0xe6f0ff, 0x6c6050, 0.95, 0x6b8350, 1.03],
  [90, 0x3279d4, 0xb6d7f2, 0xfffbf3, 2.85, 0xeef5ff, 0x706452, 1.05, 0x6f8755, 1.0],
];
const EVENING = { horizon: 0xf37a5a, top: 0x3c4682, sun: 0xff7038 };   // the sunset is pinker than the sunrise
const NIGHT = { top: 0x000000, horizon: 0x01030a, moon: 0x8fa6e8, moonI: 0.16, hemiSky: 0x0a1230, hemiGround: 0x000000, hemiI: 0.1, ground: 0x030405, exp: 1.0 };   // pitch-black sky, faint blue at the horizon
const _ca = new THREE.Color(), _cb = new THREE.Color();
const lerpHex = (out, a, b, t) => out.copy(_ca.setHex(a)).lerp(_cb.setHex(b), t);
const toSky = c => c.convertLinearToSRGB();   // the dome shader writes colours straight to the screen
const sunElev = a => Math.max(3, a <= 90 ? a : 180 - a);
function applyLight() {
  const walkOn = interior.visible, m = sunSt.mode;
  proxyGroup.visible = m !== 'studio' && sunSt.roof && !walkOn;
  if (m === 'studio') {
    dome.visible = false;
    scene.background = bgColor;
    bgColor.copy(walkOn ? new THREE.Color(0xbdd6e6) : outdoor.bg);
    scene.fog.color.copy(walkOn ? new THREE.Color(0xbdd6e6) : outdoor.fog);
    scene.fog.near = 120; scene.fog.far = 260;
    ground.material.color.copy(walkOn ? new THREE.Color(0x7c8c58) : outdoor.ground);
    hemi.color.copy(outdoor.hemiSky);
    hemi.intensity = walkOn ? 0.6 : outdoor.hemi;
    hemi.groundColor.copy(walkOn ? new THREE.Color(0xe6dccf) : outdoor.hemiGround);   // light bouncing off floors onto the ceiling
    renderer.toneMappingExposure = walkOn ? 1.2 : outdoor.exp;
    sun.position.copy(outdoor.sunPos); sun.color.copy(outdoor.sunColor); sun.intensity = outdoor.sunI;
  } else {
    dome.visible = true;
    scene.background = null;
    scene.fog.near = 70; scene.fog.far = 175;           // the ground fades into the horizon
    let dir, exp;
    if (m === 'night') {
      dir = MOON_DIR;
      skyU.top.value.setHex(NIGHT.top); skyU.horizon.value.setHex(NIGHT.horizon);
      sun.color.setHex(NIGHT.moon); sun.intensity = NIGHT.moonI;
      hemi.color.setHex(NIGHT.hemiSky); hemi.groundColor.setHex(NIGHT.hemiGround); hemi.intensity = NIGHT.hemiI;
      ground.material.color.setHex(NIGHT.ground);
      skyU.sunCol.value.setHex(0xc9d4f0); skyU.disc.value = 0.8; skyU.glow.value = 0.015;
      exp = NIGHT.exp;
    } else {
      const e = sunElev(sunSt.a);
      dir = sunDirOf(sunSt.a);
      let i = 0; while (i < SKY_KEYS.length - 2 && e > SKY_KEYS[i + 1][0]) i++;
      const A = SKY_KEYS[i], B = SKY_KEYS[i + 1], t = Math.min(1, Math.max(0, (e - A[0]) / (B[0] - A[0])));
      const n = (j) => A[j] + (B[j] - A[j]) * t;
      lerpHex(skyU.top.value, A[1], B[1], t); lerpHex(skyU.horizon.value, A[2], B[2], t);
      lerpHex(sun.color, A[3], B[3], t); sun.intensity = n(4);
      lerpHex(hemi.color, A[5], B[5], t); lerpHex(hemi.groundColor, A[6], B[6], t); hemi.intensity = n(7);
      lerpHex(ground.material.color, A[8], B[8], t);
      exp = n(9);
      if (sunSt.a > 90) {                                // evening: blend towards a pinker sunset
        const k = Math.max(0, 1 - (e - 3) / 22);
        skyU.horizon.value.lerp(_ca.setHex(EVENING.horizon), k * 0.8);
        skyU.top.value.lerp(_ca.setHex(EVENING.top), k * 0.6);
        sun.color.lerp(_ca.setHex(EVENING.sun), k * 0.6);
      }
      skyU.sunCol.value.copy(sun.color).multiplyScalar(e < 15 ? 1.4 : 1.1); skyU.disc.value = 1.2; skyU.glow.value = e < 20 ? 0.55 : 0.3;
    }
    if (walkOn) { exp += 0.15; hemi.intensity += 0.12; }
    renderer.toneMappingExposure = exp;
    scene.fog.color.copy(skyU.horizon.value);
    skyU.bottom.value.copy(ground.material.color).multiplyScalar(0.8);
    toSky(skyU.top.value); toSky(skyU.horizon.value); toSky(skyU.bottom.value); toSky(skyU.sunCol.value);
    skyU.sunDir.value.copy(dir);
    sun.position.copy(CENTER).addScaledVector(dir, 110);
  }
  applyRoomLights();               // lights are on in the walk-through, and at night everywhere
  updateSunUI();
}

/* shadow-only roof and full-height walls: invisible, but they cast shadows, so with the walls cut
   away the sun still only reaches the rooms through windows, doors and open balconies */
const proxyGroup = new THREE.Group(); proxyGroup.visible = false; scene.add(proxyGroup);
const proxyMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide });
let proxySig = '';
function buildSunProxies() {
  const sig = JSON.stringify(walls);
  if (sig === proxySig) return;
  proxySig = sig;
  proxyGroup.traverse(o => o.geometry && o.geometry.dispose());
  proxyGroup.clear();
  const add = (w, h, d, x, y, z, rotY = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), proxyMat);
    m.position.set(x, y, z); m.rotation.y = rotY; m.castShadow = true; proxyGroup.add(m);
  };
  for (const r of ROOMS) {
    const [x0, z0, x1, z1] = r.r;
    if (r.type === 'balcony') continue;
    if (r.type === 'duct') { add(x1 - x0, FULL_H, z1 - z0, (x0 + x1) / 2, FULL_H / 2, (z0 + z1) / 2); continue; }
    add(x1 - x0 + 0.4, 0.3, z1 - z0 + 0.4, (x0 + x1) / 2, FULL_H + 0.15, (z0 + z1) / 2);   // roof slab
  }
  for (const w of walls) {
    const dx = w.x2 - w.x1, dz = w.z2 - w.z1, L = Math.hypot(dx, dz);
    if (L < 0.05 || w.type === 'rail') continue;
    const T = w.t || WALL_T, rotY = -Math.atan2(dz, dx), mx = (w.x1 + w.x2) / 2, mz = (w.z1 + w.z2) / 2;
    const seg = (y0, y1) => { if (y1 - y0 > 0.01) add(L + T, y1 - y0, T, mx, (y0 + y1) / 2, mz, rotY); };
    if (w.type === 'window') { seg(0, w.sill ?? SILL_H); seg(w.head ?? HEAD_H, FULL_H); }
    else if (w.type === 'door') seg(DOOR_H, FULL_H);
    else if (w.type === 'slider') seg(DOOR_H + 0.5, FULL_H);
    else seg(0, FULL_H);
  }
}

/* ---------------- walls (rebuilt from the `walls` list) ---------------- */
const wallGroup = new THREE.Group(); scene.add(wallGroup);
let pickables = [];
window.__pick = () => pickables;
const edit = { editing: false, selId: null, hoverId: null };
window.__edit = edit;
let wallH = 3.2;
const effH = () => (edit.editing ? Math.max(wallH, 0.35) : wallH);

for (const r of ROOMS) if (r.type === 'duct') {
  const [x0, z0, x1, z1] = r.r;
  r.ductMats = [];
  const top = ductTopMat(x1 - x0, z1 - z0);
  r.ductMats = [wallMat, wallMat, top, wallMat, wallMat, wallMat];
}

/* door leaves: real doors you can show or hide (View tab). They swing into the smaller of the two
   rooms (into bedrooms and toilets, into the flat at the main door) and open as you walk up to them. */
const doorGroup = new THREE.Group(); scene.add(doorGroup);
const doorLeafMat = mat(0x9a7452, { roughness: 0.7 }), handleMat = mat(0xc9ccd0, { metalness: 0.85, roughness: 0.25 });
const doorSwings = [], doorOpen = new Map();
var showDoors = localStorage.getItem('bhk-doors') !== 'hidden';
doorGroup.visible = showDoors;
function addDoorLeaf(w, H) {
  const dx = w.x2 - w.x1, dz = w.z2 - w.z1, L = Math.hypot(dx, dz);
  const h = Math.min(DOOR_H - 0.04, H) - 0.06, leafW = L - 0.16;
  if (h <= 0.05 || leafW < 0.8) return;
  const ux = dx / L, uz = dz / L, nx = -uz, nz = ux, mx = (w.x1 + w.x2) / 2, mz = (w.z1 + w.z2) / 2;
  // swing into the more private room (bedroom, toilet, drawing room…), away from living areas and the
  // outside; between two private rooms (e.g. bedroom → its toilet) into the smaller one
  const pub = r => (!r ? 3 : /living|dining|foyer|hall|lobby|passage|corridor/i.test(`${r.id} ${r.defName}`) ? 2
    : r.floor === 'bath' && /toilet|bath|wc|wash/i.test(`${r.id} ${r.defName}`) ? 0 : 1);   // toilet doors always open inwards
  const size = r => (r ? (r.r[2] - r.r[0]) * (r.r[3] - r.r[1]) : Infinity);
  const rA = roomAt(mx + nx * 1.2, mz + nz * 1.2), rB = roomAt(mx - nx * 1.2, mz - nz * 1.2);
  const side = pub(rA) !== pub(rB) ? (pub(rA) < pub(rB) ? 1 : -1) : size(rA) <= size(rB) ? 1 : -1;
  const hinge = new THREE.Group();
  hinge.position.set(w.x1 + ux * 0.08, 0, w.z1 + uz * 0.08);
  hinge.rotation.y = -Math.atan2(dz, dx);              // local +x runs along the doorway, +z towards side 1
  const swing = new THREE.Group(); hinge.add(swing);
  box(swing, leafW, h, 0.14, leafW / 2, 0.06 + h / 2, 0, doorLeafMat);
  if (h > 3.5) for (const zz of [-0.13, 0.13]) box(swing, 0.45, 0.07, 0.07, leafW - 0.45, 3.35, zz, handleMat, { shadow: false });
  swing.userData = { id: w.id, side, mx, mz };
  swing.rotation.y = -side * (doorOpen.get(w.id) || 0) * THREE.MathUtils.degToRad(95);
  doorSwings.push(swing);
  doorGroup.add(hinge);
}
function setShowDoors(on) {
  showDoors = on; doorGroup.visible = on;
  for (const g of storeyGroups) g?.traverse(o => { if (o.userData.doorLeaf) o.visible = on; });
  localStorage.setItem('bhk-doors', on ? 'shown' : 'hidden');
  document.getElementById('tDoors')?.classList.toggle('on', on);
}

function buildWalls() {
  wallGroup.traverse(o => o.geometry && o.geometry.dispose());
  wallGroup.clear();
  doorGroup.traverse(o => o.geometry && o.geometry.dispose());
  doorGroup.clear(); doorSwings.length = 0;
  pickables = [];
  buildWallsInto({ group: wallGroup, list: walls, H: effH(), ducts: ROOMS.filter(r => r.type === 'duct'), live: true });
  buildSunProxies();
}
/* walls of one storey into a group. live = the floor you're on (editable, door leaves that open,
   clickable); otherwise a still copy for the floors above / below (doors drawn closed). */
function buildWallsInto(C) {
  const H = C.H, wallGroup = C.group, edit = C.live ? window.__edit : { editing: false }, pickables = C.live ? window.__pick() : [];

  for (const r of C.ducts) {
    const [x0, z0, x1, z1] = r.r, h = Math.max(H, 0.6) - 0.03;
    box(wallGroup, x1 - x0, h, z1 - z0, (x0 + x1) / 2, h / 2, (z0 + z1) / 2, r.ductMats || [wallMat, wallMat, ductTopMat(x1 - x0, z1 - z0), wallMat, wallMat, wallMat]);
  }

  const key = (x, z) => `${Math.round(x * 100)},${Math.round(z * 100)}`;
  const ends = new Map();
  for (const w of C.list) for (const [x, z] of [[w.x1, w.z1], [w.x2, w.z2]]) {
    const k = key(x, z); if (!ends.has(k)) ends.set(k, []); ends.get(k).push(w);
  }
  // 1 = extend this end by half a thickness to close the corner, 0 = butt joint
  const extendAt = (w, x, z, dx, dz, L) => {
    let perp = false;
    for (const o of ends.get(key(x, z)) || []) {
      if (o === w) continue;
      const ox = o.x2 - o.x1, oz = o.z2 - o.z1, oL = Math.hypot(ox, oz) || 1;
      if (Math.abs((dx * oz - dz * ox) / (L * oL)) < 0.05) return 0;   // straight continuation
      if (o.type !== 'door') perp = true;
    }
    return perp && Math.abs(dz) > Math.abs(dx) ? 0 : 1;               // corners: horizontal wall owns it
  };

  for (const w of C.list) {
    const dx = w.x2 - w.x1, dz = w.z2 - w.z1, L = Math.hypot(dx, dz);
    if (L < 0.05) continue;
    const rotY = -Math.atan2(dz, dx), mx = (w.x1 + w.x2) / 2, mz = (w.z1 + w.z2) / 2;
    const ux = dx / L, uz = dz / L;
    const sel = edit.editing && w.id === edit.selId, hov = edit.editing && w.id === edit.hoverId && !sel;
    const solid = sel ? selMat : hov ? hovMat : null;
    const mats = solid || C.mats || wallMats;
    const T = w.t || WALL_T;
    const e1 = extendAt(w, w.x1, w.z1, dx, dz, L) * T / 2, e2 = extendAt(w, w.x2, w.z2, dx, dz, L) * T / 2;
    // ext=true: the solid body, stretched into corners; ext=false: exact span (glass, lintels)
    const part = (y0, y1, m = mats, ext = true, thick = T, clip = true) => {
      const h = (clip ? Math.min(y1, H) : y1) - y0;
      if (h <= 0.01) return null;
      const len = ext ? L + e1 + e2 : L, off = ext ? (e2 - e1) / 2 : 0;
      const mesh = box(wallGroup, len, h, thick, mx + ux * off, y0 + h / 2, mz + uz * off, m, { rotY });
      mesh.userData.wallId = w.id;
      pickables.push(mesh);
      return mesh;
    };
    // a dark frame (sill, head, jambs, centre mullion) around a glass pane, not cut by the wall height
    const framed = (y0, y1, mullion = true) => {
      const g = part(y0, y1, solid || winGlass, false, T * 0.25, false);
      if (g) { g.castShadow = false; g.renderOrder = 2; }
      const fm = solid || winFrame, ft = T * 0.55, b = 0.14;
      part(y0, y0 + b, fm, false, ft, false);
      part(y1 - b, y1, fm, false, ft, false);
      const posts = mullion && L > 2.2 ? [-1, 0, 1] : [-1, 1];
      for (const sgn of posts) {
        const o = sgn * (L / 2 - b / 2);
        const m = box(wallGroup, b, y1 - y0, ft, mx + ux * o, (y0 + y1) / 2, mz + uz * o, fm, { rotY });
        m.userData.wallId = w.id; pickables.push(m);
      }
    };
    if (w.type === 'window') {
      const sh = w.sill ?? SILL_H, hh = w.head ?? HEAD_H;   // per-window heights (set in the editor)
      part(0, sh);
      part(hh, H);
      if (H > 0.05) framed(Math.max(sh, 0.02), hh);
    } else if (w.type === 'door') {
      part(DOOR_H, H, mats, false);
      const th = part(0, 0.06, solid || doorMat, false);           // threshold
      if (th) th.castShadow = false;
      if (!edit.editing && C.live) addDoorLeaf(w, H);
      else if (!C.live && H > 3) { const lf = box(wallGroup, L - 0.16, Math.min(DOOR_H, H) - 0.12, 0.14, mx, 0.06 + (Math.min(DOOR_H, H) - 0.12) / 2, mz, doorLeafMat, { rotY }); lf.visible = showDoors; lf.userData.doorLeaf = true; }
      if (edit.editing) {                                          // clickable ghost in edit mode
        const gh = part(0.06, Math.min(H, DOOR_H), solid || doorGhost, false, T * 0.6);
        if (gh) { gh.castShadow = false; gh.renderOrder = 2; }
      }
    } else if (w.type === 'slider') {                                // full-height glass sliding door
      const top = DOOR_H + 0.5;
      part(top, H, mats, false);
      if (H > 0.05) framed(0.02, top);
      else part(0, 0.06, solid || railMat, false);
    } else if (w.type === 'rail') {
      const g = part(0.3, RAIL_H - 0.15, solid || glassMat, false, T * 0.4);
      if (g) { g.castShadow = false; g.renderOrder = 2; }
      part(RAIL_H - 0.15, RAIL_H, solid || railMat);
      part(0, 0.3, mats);
    } else {
      part(0, H);
    }
  }
}

function blocked(x, z) {
  const R = 0.7;
  for (const w of walls) {
    if (w.type === 'door' || w.type === 'slider') continue;
    const dx = w.x2 - w.x1, dz = w.z2 - w.z1, L2 = dx * dx + dz * dz || 1e-9;
    const t = Math.max(0, Math.min(1, ((x - w.x1) * dx + (z - w.z1) * dz) / L2));
    if (Math.hypot(x - (w.x1 + t * dx), z - (w.z1 + t * dz)) < R + (w.t || WALL_T) / 2) return true;
  }
  for (const r of ROOMS) if (r.type === 'duct') {
    const [a, b, c, d] = r.r;
    if (x > a - R && x < c + R && z > b - R && z < d + R) return true;
  }
  return x < BBOX[0] - 1 || x > BBOX[2] + 1 || z < BBOX[1] - 1 || z > BBOX[3] + 1;
}

/* ---------------- furniture ----------------
   Every direct child of `furn` is one movable item (a Group with userData.item). */
const furn = new THREE.Group(); scene.add(furn);
const items = [];
const F = {
  duvet: mat(0xd9b58a, { roughness: 1 }),
  navy: mat(0x2c3e74, { roughness: 1 }),
  grey: mat(0x8a8f96, { roughness: 1 }),
  white: mat(0xfafafa, { roughness: 0.5 }),
  walnut: mat(0x5a3b26, { roughness: 0.6 }),
  oak: mat(0xa77c52, { roughness: 0.6 }),
  dark: mat(0x2a2a2a, { roughness: 0.5 }),
  green: mat(0x234a3c, { roughness: 0.9 }),
  sofa: mat(0x1f4a40, { roughness: 1 }),
  cream: mat(0xeae1d2, { roughness: 1 }),
  leaf: mat(0x4f8a3a, { roughness: 0.9 }),
  pot: mat(0xb9a58f, { roughness: 0.8 }),
  granite: mat(0x0f0f10, { roughness: 0.18, metalness: 0.1 }),
  cabinet: mat(0x1b1b1c, { roughness: 0.45 }),
  slate: mat(0x4b5060, { roughness: 0.35, metalness: 0.2 }),
  steel: mat(0xb8bcc0, { metalness: 0.8, roughness: 0.3 }),
  sinkGrey: mat(0x55585b, { metalness: 0.5, roughness: 0.35 }),
  glassBlack: mat(0x141414, { roughness: 0.08, metalness: 0.2 }),
  rug: mat(0x9a9188, { roughness: 1 }),
  olive: mat(0x7a8a3a, { roughness: 1 }),
  board: mat(0xc28a4e, { roughness: 0.7 }),
  red: mat(0xc0392b, { roughness: 0.6 }),
  yellow: mat(0xe2b33c, { roughness: 0.6 }),
  showerFloor: mat(0x55595a, { roughness: 0.6 }),
  frameDark: mat(0x1c1d1f, { roughness: 0.4 }),
  glassDark: mat(0x2a3136, { roughness: 0.08, metalness: 0.4 }),
  warmLight: new THREE.MeshStandardMaterial({ color: 0xffe0b0, emissive: 0xffc070, emissiveIntensity: 0.9 }),
  marble: mat(0xeeeeec, { roughness: 0.25 }),
  counterTop: mat(0xd8d5cf, { roughness: 0.3 }),
  mirror: mat(0xcfd8dc, { metalness: 0.9, roughness: 0.08 }),
};
let itemSink = null;                 // while drawing another storey: its furniture goes here, not into the live list
function addItem(g, name) {
  if (itemSink) { g.userData.item = { name, idx: itemSink.items.length }; itemSink.items.push(g); itemSink.group.add(g); return g; }
  g.userData.item = { name, idx: items.length }; items.push(g); furn.add(g); return g;
}
// group built in local coordinates around (x, z)
function grp(x, z, rot = 0, name = 'Item') { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot; return addItem(g, name); }
// group built in plan coordinates, then re-centred so it rotates about its own middle
function item(name, build) {
  const g = new THREE.Group(); build(g);
  const c = new THREE.Box3().setFromObject(g).getCenter(new THREE.Vector3());
  for (const ch of g.children) { ch.position.x -= c.x; ch.position.z -= c.z; }
  g.position.set(c.x, 0, c.z);
  return addItem(g, name);
}

function bed(x, z, rot, w = 6, l = 6.75, duvetMat = F.duvet) {
  const g = grp(x, z, rot, 'Bed');
  box(g, w, 1.1, l, 0, 0.55, 0, F.walnut);
  box(g, w - 0.2, 0.7, l - 0.4, 0, 1.45, 0.1, F.white);
  box(g, w - 0.1, 0.25, l * 0.62, 0, 1.925, l * 0.18, duvetMat);
  box(g, w + 0.3, 3.6, 0.35, 0, 1.8, -l / 2, F.walnut);
  box(g, w * 0.4, 0.4, 1.2, -w * 0.24, 2.0, -l / 2 + 1, F.cream);
  box(g, w * 0.4, 0.4, 1.2, w * 0.24, 2.0, -l / 2 + 1, F.cream);
  // bedside tables are their own pieces of furniture (move / rotate / delete them separately)
  const c = Math.cos(rot), sn = Math.sin(rot);
  for (const s of [-1, 1]) {
    const lx = s * (w / 2 + 1), lz = -l / 2 + 0.85;
    const t = grp(x + lx * c + lz * sn, z - lx * sn + lz * c, rot, 'Bedside table');
    box(t, 1.5, 1.8, 1.4, 0, 0.9, 0, F.walnut);
    cyl(t, 0.25, 0.35, 0.9, 0, 2.25, 0, fixtureMat('lamp', t, 0xeae1d2));
  }
}
function wardrobe(x, z, rot, w, d = 2) {
  const g = grp(x, z, rot, 'Wardrobe');
  box(g, w, 7.2, d, 0, 3.6, 0, F.oak);
  const n = Math.max(1, Math.round(w / 2));
  for (let i = 1; i < n; i++) box(g, 0.04, 6.8, 0.05, -w / 2 + i * (w / n), 3.6, d / 2 + 0.02, F.walnut, { shadow: false });
}
function plant(x, z, s = 1, y = 0, keep = false) {
  const g = grp(x, z, 0, 'Plant'); g.position.y = y;
  if (keep) g.userData.noCut = true; // tiny counter-top plant: never cut away
  cyl(g, 0.55 * s, 0.4 * s, 1.1 * s, 0, 0.55 * s, 0, F.pot);
  const leaves = new THREE.Mesh(new THREE.IcosahedronGeometry(1 * s, 1), F.leaf);
  leaves.position.y = 2.1 * s; leaves.castShadow = true; leaves.scale.set(1, 1.25, 1);
  g.add(leaves);
}
function chair(x, z, rot, seatMat = F.grey, name = 'Chair') {
  const g = grp(x, z, rot, name);
  box(g, 1.5, 0.25, 1.5, 0, 1.55, 0, seatMat);
  box(g, 1.5, 1.6, 0.2, 0, 2.4, -0.68, seatMat);
  for (const [a, b] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) box(g, 0.12, 1.45, 0.12, a, 0.72, b, F.dark);
}
function rug(x, z, w, d, name = 'Rug') { const g = grp(x, z, 0, name); box(g, w, 0.05, d, 0, 0.03, 0, F.rug, { shadow: false }); }
function wc(x, z, rot) {
  const g = grp(x, z, rot, 'WC');
  box(g, 1.4, 2.2, 0.6, 0, 1.1, -0.9, F.white);
  cyl(g, 0.65, 0.5, 1.3, 0, 0.65, 0.05, F.white);
}
function basin(x, z, rot, w = 2.4) {
  const g = grp(x, z, rot, 'Basin');
  box(g, w, 0.25, 1.5, 0, 2.725, 0, F.granite);
  box(g, w, 1.8, 1.4, 0, 1.7, 0, F.cabinet);
  cyl(g, 0.55, 0.42, 0.3, 0, 3.0, 0.05, F.white);
  box(g, w * 0.8, 2.0, 0.05, 0, 4.5, -0.66, F.mirror, { shadow: false });              // mirror on the wall
  box(g, w * 0.8, 0.12, 0.12, 0, 5.62, -0.62, fixtureMat('mirror', g, 0xf4efe6, 0xfff2dc), { shadow: false });   // light bar above it
}
// glass screen across the room at glassZ + shower zone (darker floor, drain, head)
function shower(x0, x1, z0, z1, glassZ, head, drain) {
  item('Shower', g => {
    const glass = box(g, x1 - x0, 6.5, 0.06, (x0 + x1) / 2, 3.25, glassZ, glassMat, { shadow: false }); glass.renderOrder = 2;
    box(g, x1 - x0, 0.03, z1 - z0, (x0 + x1) / 2, 0.015, (z0 + z1) / 2, F.showerFloor, { shadow: false });
    box(g, 0.25, 0.02, 0.25, drain[0], 0.035, drain[1], F.steel, { shadow: false });
    cyl(g, 0.35, 0.35, 0.06, head[0], 6.9, head[1], F.steel, 16);
  });
}
function ledge(x0, x1, z0, z1) {
  item('Ledge', g => box(g, x1 - x0, 0.15, z1 - z0, (x0 + x1) / 2, 3.4, (z0 + z1) / 2, F.granite));
}

function furnishBrochure() {
// Master bedroom
bed(7.25, 17.3, Math.PI, 6, 6.75);
rug(7.25, 13.8, 7, 5);
plant(1.4, 19.6, 0.8);
plant(12.8, 19.6, 0.8);

// Walk-in closet: wardrobes on the north and west walls, dresser with mirror on the
// south wall beside the door, pouf in front; wardrobe in the niche by the duct
wardrobe(10.65, 1.2, 0, 4.3);
wardrobe(4.2, 7.4, Math.PI / 2, 6.8);
wardrobe(13.85, 8.9, -Math.PI / 2, 3.6, 1.1);
{ const g = grp(6.7, 10.1, Math.PI, 'Dresser');
  box(g, 2.2, 2.5, 1.4, 0, 1.25, 0, F.white);
  box(g, 1.8, 2.6, 0.08, 0, 4.0, -0.66, F.mirror); }
{ const g = grp(6.7, 8.4, 0, 'Pouf'); cyl(g, 0.7, 0.7, 1.4, 0, 0.7, 0, F.cream); }

// Bedroom 2
bed(29.25, 3.7, 0, 6, 6.75, F.grey);
wardrobe(31.6, 9.8, Math.PI, 6.5);
rug(29.25, 8.2, 6.5, 3);

// Bedroom 1
bed(36.25, 16, -Math.PI / 2, 6, 6.75, F.navy);
wardrobe(30.3, 18.6, Math.PI / 2, 4.2);
rug(32.4, 16, 3, 6.5);

// Living
{ const g = grp(10.5, 22.9, 0, 'Sofa');
  box(g, 8, 1.4, 3, 0, 0.7, 0, F.sofa);
  box(g, 8, 1.8, 0.8, 0, 2.2, -1.1, F.sofa);
  box(g, 0.8, 1.2, 3, -3.6, 1.9, 0, F.sofa);
  box(g, 0.8, 1.2, 3, 3.6, 1.9, 0, F.sofa);
  for (const s of [-1.9, 0, 1.9]) box(g, 1.7, 1.2, 0.5, s, 2.0, -0.5, F.cream); }
rug(10.5, 27.5, 7, 5.5);
{ const g = grp(10.5, 27, 0, 'Coffee table'); box(g, 3.6, 1.3, 2.4, 0, 0.65, 0, F.green); }
chair(15.3, 26, -Math.PI / 2, F.cream, 'Armchair');
chair(15.3, 28.4, -Math.PI / 2, F.cream, 'Armchair');
{ const g = grp(5.4, 33, Math.PI / 2, 'TV unit'); box(g, 6.5, 1.8, 1.5, 0, 0.9, 0, F.walnut); box(g, 5, 2.9, 0.15, 0, 4.2, -0.4, F.dark); }
chair(11, 33, -Math.PI / 2, F.olive, 'Armchair'); chair(11, 35, -Math.PI / 2, F.olive, 'Armchair');
plant(5.6, 21.8, 0.9);
plant(15, 38.2, 1);
{ const g = grp(16.9, 22.2, 0, 'Side table'); cyl(g, 0.6, 0.6, 1.4, 0, 0.7, 0, F.dark); }

// Balconies
chair(2.1, 27.6, Math.PI / 4, F.olive, 'Balcony chair'); plant(1.4, 22.2, 0.7);
chair(38.4, 27.6, -Math.PI / 4, F.olive, 'Balcony chair'); plant(39, 22.2, 0.7);

// Dining
{ const g = grp(28, 26.5, 0, 'Dining table');
  box(g, 3.5, 0.2, 7.5, 0, 2.5, 0, F.green);
  box(g, 0.4, 2.4, 0.4, 0, 1.2, -2.6, F.dark); box(g, 0.4, 2.4, 0.4, 0, 1.2, 2.6, F.dark);
  for (const dz of [-2.4, 0, 2.4]) cyl(g, 0.3, 0.2, 0.7, 0, 2.95, dz, F.cream); }
for (const dz of [-2.4, 0, 2.4]) { chair(25.4, 26.5 + dz, Math.PI / 2); chair(30.6, 26.5 + dz, -Math.PI / 2); }
{ const pm = []; const g = item('Pendant lights', g => { for (const dz of [-2, 2]) { cyl(g, 0.05, 0.05, 2.5, 28, 7.6, 26.5 + dz, F.dark, 6); cyl(g, 0.4, 1.0, 0.9, 28, 5.9, 26.5 + dz, F.dark); pm.push(cyl(g, 0.3, 0.3, 0.06, 28, 5.44, 26.5 + dz, F.white, 16)); } }); const m = fixtureMat('pendant', g, 0xfff6e8, 0xffd8a0); for (const b of pm) b.material = m; }
// sideboard on the dining side of the kitchen wall
item('Sideboard', g => { box(g, 3.6, 2.6, 0.7, 32.5, 1.3, 31.4, F.cabinet); box(g, 3.6, 0.08, 0.75, 32.5, 2.64, 31.4, F.granite); });
plant(35.3, 30.4, 0.8);

/* Kitchen — matches the brochure close-up: slate fridge in the NW corner, white unit below it,
   black L-counter down the west wall and along the south wall (plant · hob · chopping board ·
   double sink), shaft with X in the SE corner, white washing machine in the NE corner. */
{
  const KZ = 39.05; // inner face of the south wall
  item('Fridge', g => {
    box(g, 2.1, 6.4, 2.1, 21.3, 3.2, 33.4, F.slate);
    box(g, 0.06, 2.6, 0.08, 22.36, 4.4, 32.8, F.steel, { shadow: false });
  });
  item('Kitchen counter', g => {
    box(g, 0.85, 3.0, 1.7, 20.63, 1.5, 35.3, F.white);                 // white unit under the fridge
    const run = (x0, x1, z0, z1) => {
      box(g, x1 - x0, 2.85, z1 - z0, (x0 + x1) / 2, 1.425, (z0 + z1) / 2, F.cabinet);
      box(g, x1 - x0, 0.12, z1 - z0, (x0 + x1) / 2, 2.91, (z0 + z1) / 2, F.granite);
    };
    run(21.05, 22.25, 34.45, 36.15);
    run(20.2, 22.25, 36.15, KZ);
    run(22.25, 32.5, KZ - 2.0, KZ);
    box(g, 1.9, 0.04, 1.7, 25.7, 2.99, 38.05, F.glassBlack);            // hob
    for (const [a, b] of [[-0.45, -0.4], [0.45, -0.4], [-0.45, 0.4], [0.45, 0.4]]) cyl(g, 0.22, 0.22, 0.03, 25.7 + a, 3.02, 38.05 + b, F.dark, 16);
    box(g, 2.6, 0.05, 1.6, 30.85, 2.99, 38.05, F.sinkGrey);             // double sink
    box(g, 1.05, 0.06, 1.25, 30.3, 3.0, 38.05, F.dark);
    box(g, 1.05, 0.06, 1.25, 31.45, 3.0, 38.05, F.dark);
    cyl(g, 0.05, 0.05, 0.9, 30.85, 3.4, 37.45, F.steel, 8);
  });
  plant(21.2, 38.1, 0.32, 2.97, true);
  { const g = grp(28.3, 38.0, 0.55, 'Chopping board'); g.position.y = 2.97; g.userData.noCut = true;
    box(g, 1.4, 0.08, 1.0, 0, 0.04, 0, F.board);
    cyl(g, 0.14, 0.14, 0.14, -0.35, 0.15, -0.15, F.red, 10);
    cyl(g, 0.12, 0.12, 0.12, 0.1, 0.14, 0.2, F.leaf, 10);
    cyl(g, 0.13, 0.13, 0.12, 0.4, 0.14, -0.1, F.yellow, 10); }
  { const g = grp(34.25, 33.6, 0, 'Washing machine');
    box(g, 2.0, 2.9, 2.0, 0, 1.45, 0, F.white);
    const d = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.06, 24), F.dark);
    d.rotation.z = Math.PI / 2; d.position.set(-1.02, 1.5, 0); g.add(d); }
}

/* Toilets — laid out as in the brochure close-ups.
   Top pair (mirror images): basin in the outer top corner, black ledge along the top wall,
   WC on the shared middle wall, glass screen with the shower zone at the bottom. */
basin(14.25, 0.95, 0, 2.1);
ledge(15.3, 18.05, 0.2, 0.7);
wc(16.85, 2.95, -Math.PI / 2);
shower(13.2, 18.05, 4.13, 6.55, 4.1, [15.6, 6.35], [17.6, 6.1]);
basin(22.25, 0.95, 0, 2.1);
ledge(18.45, 21.2, 0.2, 0.7);
wc(19.65, 2.95, Math.PI / 2);
shower(18.45, 23.3, 4.13, 6.55, 4.1, [20.9, 6.35], [18.9, 6.1]);
/* Common toilet: shower zone at the top behind glass, WC on the west wall,
   basin in the bottom-right corner, ledge along the lower west wall, door on the east wall. */
shower(18.45, 23.3, 14.45, 16.37, 16.4, [20.9, 14.65], [22.8, 15.0]);
wc(19.65, 17.7, Math.PI / 2);
basin(22.15, 20.05, Math.PI, 2.3);
ledge(18.45, 18.95, 19.2, 20.8);

plant(26.9, 20, 0.7);
plant(17.4, 15.3, 0.7);
}
function glassWardrobe(x, z, rot, w, d = 1.3) {
  const g = grp(x, z, rot, 'Glass wardrobe');
  box(g, w, 7.2, d, 0, 3.6, 0, F.frameDark);
  box(g, w - 0.15, 6.9, 0.04, 0, 3.6, d / 2 + 0.01, F.glassDark, { shadow: false });
  for (const s of [-1, 1]) box(g, 0.06, 6.6, 0.05, s * (w / 2 - 0.12), 3.6, d / 2 + 0.03, F.warmLight, { shadow: false });
  const n = Math.max(2, Math.round(w / 1.6));
  for (let i = 0; i < n; i++) box(g, 0.9, 2.6, 0.35, -w / 2 + (i + 0.5) * (w / n), 4.3, 0, i % 2 ? F.cream : F.grey, { shadow: false });
}

function furnishVideo() {
  // Master bedroom: headboard on the west wall, window on the north wall beside the bed
  bed(3.75, 7.25, Math.PI / 2, 6, 6.75, F.duvet);
  rug(8.9, 7.25, 3, 6);
  plant(10.9, 1.1, 0.7);
  // Master study / dressing: desk under the east window (corner windows), glass wardrobe below it
  item('Study desk', g => {
    box(g, 1.6, 0.12, 3.2, 16.0, 2.5, 2.0, F.oak);
    box(g, 1.5, 2.44, 0.12, 16.0, 1.22, 0.5, F.frameDark); box(g, 1.5, 2.44, 0.12, 16.0, 1.22, 3.5, F.frameDark);
  });
  chair(14.5, 2.0, Math.PI / 2, F.cream, 'Study chair');
  glassWardrobe(16.15, 5.6, -Math.PI / 2, 3.2);
  // Master bath (door from the study)
  basin(16.05, 8.6, -Math.PI / 2, 2.0);
  wc(13.4, 11.3, Math.PI / 2);
  shower(14.6, 16.8, 9.93, 12.3, 9.9, [15.7, 12.1], [16.3, 11.9]);
  // Common washroom (door from the hall, window onto the open-air cutout)
  shower(17.2, 21.8, 6.7, 8.87, 8.9, [19.5, 6.9], [21.3, 7.2]);
  wc(18.4, 10.0, Math.PI / 2);
  basin(21.05, 9.6, -Math.PI / 2, 2.0);
  // Bedroom 1: headboard on the west wall, window on the north wall past the bed
  bed(25.6, 5.0, Math.PI / 2, 5.5, 6.75, F.navy);
  glassWardrobe(26.5, 11.65, Math.PI, 6.5);
  rug(29.5, 5, 3.5, 6);

  // Living: sofa on the north wall, TV wall opposite, glass door to the balcony at the west end
  { const g = grp(5.5, 14.4, 0, 'Sofa');
    box(g, 8, 1.4, 3, 0, 0.7, 0, F.sofa);
    box(g, 8, 1.8, 0.8, 0, 2.2, -1.1, F.sofa);
    box(g, 0.8, 1.2, 3, -3.6, 1.9, 0, F.sofa);
    box(g, 0.8, 1.2, 3, 3.6, 1.9, 0, F.sofa);
    for (const s of [-1.9, 0, 1.9]) box(g, 1.7, 1.2, 0.5, s, 2.0, -0.5, F.cream); }
  rug(5.5, 18.6, 7, 5);
  { const g = grp(5.5, 18.4, 0, 'Coffee table'); box(g, 3.6, 1.3, 2.2, 0, 0.65, 0, F.marble); }
  chair(9.8, 17.6, -Math.PI / 2, F.cream, 'Armchair');
  { const g = grp(5.5, 24.55, Math.PI, 'TV unit'); box(g, 7, 1.6, 1.4, 0, 0.8, 0, F.white); box(g, 5, 2.9, 0.15, 0, 4.2, -0.45, F.dark); }
  item('Display shelf', g => { box(g, 1.6, 6, 1.0, 10.4, 3, 24.6, F.frameDark); });
  plant(1.1, 13.7, 0.8);
  // Balconies: chair + small marble table, as in the video
  chair(-2.4, 16.5, Math.PI / 2, F.cream, 'Balcony chair');
  item('Balcony table', g => { box(g, 2.2, 0.15, 2.2, -2.4, 2.4, 22.2, F.marble); box(g, 0.25, 2.3, 0.25, -2.4, 1.15, 22.2, F.dark); });
  chair(35.6, 16.5, -Math.PI / 2, F.cream, 'Balcony chair');
  item('Balcony table', g => { box(g, 2.2, 0.15, 2.2, 35.6, 2.4, 23.2, F.marble); box(g, 0.25, 2.3, 0.25, 35.6, 1.15, 23.2, F.dark); });

  // Dining: table pointing at the glass door to the east balcony, pendant over it
  { const g = grp(26.5, 19, Math.PI / 2, 'Dining table');
    box(g, 3.5, 0.2, 7.5, 0, 2.5, 0, F.marble);
    box(g, 0.4, 2.4, 0.4, 0, 1.2, -2.6, F.dark); box(g, 0.4, 2.4, 0.4, 0, 1.2, 2.6, F.dark); }
  for (const dx of [-2.4, 0, 2.4]) { chair(26.5 + dx, 16.4, 0); chair(26.5 + dx, 21.6, Math.PI); }
  { let sh; const g = item('Pendant light', g => { cyl(g, 0.04, 0.04, 2.8, 26.5, 7.6, 19, F.dark, 6); sh = cyl(g, 0.12, 0.12, 1.2, 26.5, 5.7, 19, F.yellow, 10); }); sh.material = fixtureMat('pendant', g, 0xe2b33c, 0xffc860); }
  // Pooja unit with lattice (jali) doors on the hall side of the kitchen wall
  item('Pooja unit', g => {
    box(g, 3.3, 7.2, 0.9, 16.25, 3.6, 24.85, F.white);
    for (let i = 0; i < 6; i++) box(g, 3.0, 0.05, 0.05, 16.25, 1.2 + i * 1.0, 24.38, F.oak, { shadow: false });
    for (let i = 0; i < 4; i++) box(g, 0.05, 5.6, 0.05, 14.95 + i * 0.87, 3.7, 24.38, F.oak, { shadow: false });
  });
  plant(16.7, 13.5, 0.8);

  // Drawing room off the foyer: window on the far (west) wall, two armchairs + side table beside it
  chair(1.7, 27.0, Math.PI / 2, F.cream, 'Armchair');
  chair(1.7, 30.0, Math.PI / 2, F.cream, 'Armchair');
  { const g = grp(1.5, 28.5, 0, 'Side table'); cyl(g, 0.45, 0.45, 1.8, 0, 0.9, 0, F.oak); }
  plant(1.3, 36.2, 0.9);
  rug(5, 31.5, 5, 6);
  // Foyer: shoe cabinet
  item('Shoe cabinet', g => box(g, 1.2, 3.2, 4, 10.8, 1.6, 33.5, F.oak));

  // Kitchen (no window): back counter with hob + sink, glass upper cabinets, fridge + microwave counter on the west wall
  { const g = grp(15.85, 27.0, Math.PI / 2, 'Fridge'); box(g, 2.4, 6.2, 2.3, 0, 3.1, 0, F.steel); }
  item('Kitchen counter', g => {
    box(g, 6.5, 2.85, 2.0, 17.95, 1.425, 31.8, F.white);
    box(g, 6.5, 0.12, 2.0, 17.95, 2.91, 31.8, F.counterTop);
    box(g, 2.0, 2.85, 2.4, 15.7, 1.425, 29.6, F.white);
    box(g, 2.0, 0.12, 2.4, 15.7, 2.91, 29.6, F.counterTop);
    box(g, 1.6, 1.0, 1.3, 15.6, 3.47, 29.6, F.dark);          // microwave
    box(g, 1.9, 0.04, 1.5, 18.0, 2.99, 31.7, F.glassBlack);    // hob
    box(g, 1.4, 0.05, 1.2, 20.2, 2.99, 31.7, F.sinkGrey);      // sink
    box(g, 6.5, 2.2, 1.1, 17.95, 6.3, 32.25, F.glassDark);     // glass-front upper cabinets
    box(g, 1.8, 1.4, 1.6, 18.0, 5.6, 32.0, F.dark);            // chimney
  });
  // Utility behind the kitchen
  { const g = grp(16.0, 36.6, 0, 'Washing machine'); box(g, 2.0, 2.9, 2.0, 0, 1.45, 0, F.white);
    const dm = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.06, 24), F.dark); dm.rotation.x = Math.PI / 2; dm.position.set(0, 1.5, -1.02); g.add(dm); }

  // Bedroom 2: headboard on the east wall; corner windows — beside the bed (east) and on the south wall
  bed(34.25, 30.25, -Math.PI / 2, 5.5, 6.75, F.grey);
  rug(30.2, 30.25, 2.6, 5.5);
  plant(29.4, 37.1, 0.7);
  glassWardrobe(24.85, 35, Math.PI / 2, 5.6);
  shower(24.2, 28.3, 25.7, 27.87, 27.9, [26.25, 25.9], [27.9, 26.1]);
  wc(25.4, 28.65, Math.PI / 2);
  basin(27.55, 30.3, -Math.PI / 2, 2.0);
}
const FURNISH_KIT = { THREE, grp, item, box, cyl, mat, bed, wardrobe, glassWardrobe, plant, chair, rug, wc, basin, shower, ledge, fixtureMat, F };
PLANS[PLAN].furnish(FURNISH_KIT);

/* ---------------- added pieces & colours ----------------
   Saved furniture = the plan's own pieces, then the ones you added: { t, v } from the catalog or
   { src } = a copy of one of the plan's pieces. Colours: { index: hex } on the piece's main material. */
const colorInfo = new WeakMap();                       // piece → { orig, mat, hex }
const mainOf = new WeakMap();                          // catalog piece → the material its colour changes
const _sz = new THREE.Vector3();
function pickMain(g) {
  if (mainOf.has(g)) return mainOf.get(g);
  const vol = new Map();
  g.traverse(o => {
    if (!o.isMesh || Array.isArray(o.material) || o.material.transparent) return;
    if (furnFixtures.some(f => f.mat === o.material) || (o.material.emissive?.getHex() && o.material.emissiveIntensity > 0)) return;   // lamps & screens
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    o.geometry.boundingBox.getSize(_sz);
    const v = Math.max(_sz.x, 0.05) * Math.max(_sz.y, 0.05) * Math.max(_sz.z, 0.05) * Math.abs(o.scale.x * o.scale.y * o.scale.z);
    vol.set(o.material, (vol.get(o.material) || 0) + v);
  });
  let best = null, bv = -1;
  for (const [m, v] of vol) if (v > bv) { best = m; bv = v; }
  return best;
}
function setColor(g, hex) {
  let ci = colorInfo.get(g);
  if (hex == null) {
    if (!ci) return;
    g.traverse(o => { if (o.material === ci.mat) o.material = ci.orig; });
    ci.mat.dispose(); colorInfo.delete(g); return;
  }
  if (!ci) {
    const orig = pickMain(g); if (!orig) return;
    ci = { orig, mat: orig.clone() }; colorInfo.set(g, ci);
    g.traverse(o => { if (o.material === orig) o.material = ci.mat; });
  }
  ci.mat.color.setHex(hex); ci.hex = hex;
}
const colorOf = g => colorInfo.get(g)?.hex ?? null;
// a copy of one of the plan's pieces (shares its shapes; lamps get their own glow, cutaway squashing undone)
function cloneItem(src, live) {
  const g = src.clone(true);
  g.userData = src.userData.noCut ? { noCut: true } : {};
  const a = [], b = []; src.traverse(o => a.push(o)); g.traverse(o => b.push(o));
  const cm = live ? cutMeta : null, ci = colorInfo.get(src);
  a.forEach((o, i) => {
    const m = cm?.find(c => c.o === o);
    if (m) { b[i].scale.y = m.sy; b[i].position.y = m.y; b[i].visible = true; }
    if (!o.isMesh) return;
    if (ci && o.material === ci.mat) b[i].material = ci.orig;
    const f = furnFixtures.find(f => f.mat === o.material);
    if (f) b[i].material = fixtureMat(f.kind, g, f.mat.color.getHex(), f.mat.emissive.getHex());
  });
  return g;
}
// build one added piece; it joins the live list, or the storey being drawn (sink)
function buildExtra(desc, sink) {
  let g = null;
  const c = Object.hasOwn(CATALOG, String(desc.t)) ? CATALOG[desc.t] : null;
  if (c) {
    const v = c.sizes[desc.v] ? desc.v : c.def;
    g = c.build(FURNISH_KIT, v, c.sizes[v]);
    if (g.userData.main) { mainOf.set(g, g.userData.main); delete g.userData.main; }
  } else if (desc.src != null) {
    const list = sink ? sink.items : items, src = list[desc.src];
    if (src && !src.userData.add) { g = cloneItem(src, !sink); addItem(g, src.userData.item.name); }
  }
  if (!g) g = grp(0, 0, 0, 'Missing piece');
  g.userData.add = { ...desc };
  if (!sink) cutAdd(g);
  return g;
}
const fitsSaved = (d, list, n) => Array.isArray(d?.names) && Array.isArray(d.s) && d.s.length === d.names.length
  && d.names.length === n + (d.add?.length || 0)
  && d.names.slice(0, n).join('|') === list.slice(0, n).map(o => o.userData.item.name).join('|');
const DEFAULT_PAINT = 0xf4efe8;

/* ---------------- the other storeys ----------------
   Still copies of the floors above and below the one you're on: floors (with stairwells), walls, doors
   (closed) and furniture where it was left. A storey below gets a roof wherever the one above doesn't cover it. */
const roofMat = mat(0xa9a39b, { roughness: 0.95 });
const storeyGroups = [];
var showAbove = localStorage.getItem('bhk-show-above') === '1';
function buildStorey(k) {
  const g = new THREE.Group(); g.position.y = (k - LEVEL) * LEVEL_H; g.userData.level = k; scene.add(g);
  const P = PLANS[planOf(k)], pieces = piecesOf(k), holes = stairsOf(k - 1).map(s => s.r);
  pieces.forEach((p, i) => {
    for (const rect of cutRects(p.r, [...holes, ...pieces.slice(i + 1).map(o => o.r)])) floorSlab(g, p, rect, i);
    if (p.type === 'stairs') stairMeshes(g, { r: p.r, dir: 'nsew'.includes(p.dir) && p.dir ? p.dir : 'n' });
  });
  const list = loadWalls(keyOf(k, 'walls')) || generateWalls(P.rooms);
  let d = null; try { d = JSON.parse(localStorage.getItem(keyOf(k, 'furn')) || 'null'); } catch {}
  const pm = wallMat.clone(); pm.color.setHex(d?.paint ?? DEFAULT_PAINT);
  buildWallsInto({ group: g, list, H: FULL_H, ducts: P.rooms.filter(r => r.type === 'duct'), live: false, mats: [pm, pm, capMat, pm, pm, pm] });
  const sink = { group: g, items: [] };
  itemSink = sink;
  try {
    P.furnish(FURNISH_KIT);
    const n = sink.items.length;
    if (fitsSaved(d, sink.items, n)) {
      for (const a of d.add || []) buildExtra(a, sink);
      d.s.forEach(([x, z, r, del], i) => { const o = sink.items[i]; if (o) { o.position.x = x; o.position.z = z; o.rotation.y = r; o.visible = !del; } });
      for (const [i, hex] of Object.entries(d.col || {})) if (sink.items[i]) setColor(sink.items[i], hex);
    } else if (d?.stored === 'all') sink.items.forEach(o => (o.visible = false));
  } catch (e) { console.warn('storey furniture', k, e); } finally { itemSink = null; }
  if (k < LEVEL) {                                       // roof (a terrace where the floor above doesn't reach)
    const up = stairsOf(k).map(s => s.r);
    for (const p of pieces) if (p.type !== 'balcony') for (const [x0, z0, x1, z1] of cutRects(p.r, up))
      box(g, x1 - x0 + 0.4, 0.08, z1 - z0 + 0.4, (x0 + x1) / 2, FULL_H + 0.04, (z0 + z1) / 2, roofMat);
  }
  return g;
}
for (let k = 0; k < STOREYS.length; k++) if (k !== LEVEL) storeyGroups[k] = buildStorey(k);
function updateStoreyVis() {
  storeyGroups.forEach((g, k) => { if (g) g.visible = k < LEVEL || showAbove || (mode === 'walk' && k === LEVEL + 1); });
}

/* Cutaway: tall furniture is shortened to the cut height (solid, with a real top)
   instead of being sliced open. */
let cutMeta = null;
function cutAdd(g) {                                   // a piece added after the cutaway was set up
  if (!cutMeta) return;
  g.updateMatrixWorld(true);
  g.traverse(o => {
    if (!o.isMesh) return;
    for (let p = o; p && p !== furn; p = p.parent) if (p.userData.noCut) return;
    const b = new THREE.Box3().setFromObject(o);
    cutMeta.push({ o, wb: b.min.y, wt: b.max.y, y: o.position.y, sy: o.scale.y, tilt: o.rotation.x !== 0 || o.rotation.z !== 0 });
  });
  applyCut(wallH);
}
function cutDrop(g) { if (cutMeta) cutMeta = cutMeta.filter(m => { for (let p = m.o; p; p = p.parent) if (p === g) return false; return true; }); }
function applyCut(h) {
  if (!cutMeta) {
    cutMeta = [];
    furn.updateMatrixWorld(true);
    furn.traverse(o => {
      if (!o.isMesh) return;
      for (let p = o; p && p !== furn; p = p.parent) if (p.userData.noCut) return;
      const b = new THREE.Box3().setFromObject(o);
      cutMeta.push({ o, wb: b.min.y, wt: b.max.y, y: o.position.y, sy: o.scale.y, tilt: o.rotation.x !== 0 || o.rotation.z !== 0 });
    });
  }
  const cut = h > 0 ? h + 0.02 : Infinity;
  for (const m of cutMeta) {
    const o = m.o;
    if (cut >= m.wt) { o.visible = true; o.scale.y = m.sy; o.position.y = m.y; }
    else if (m.tilt || cut <= m.wb + 0.05) o.visible = false;
    else {
      const f = (cut - m.wb) / (m.wt - m.wb);
      o.visible = true; o.scale.y = m.sy * f; o.position.y = m.y - (m.wt - m.wb) * (1 - f) / 2;
    }
  }
}

/* ---------------- labels ---------------- */
const labelLayer = document.getElementById('labels');
const labelled = ROOMS.filter(r => r.name);
const escLbl = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
for (const r of labelled) {
  const [x0, z0, x1, z1] = r.r;
  r.center = new THREE.Vector3((x0 + x1) / 2, 0.5, (z0 + z1) / 2);
  const el = document.createElement('div');
  el.className = 'lbl';
  labelLayer.appendChild(el);
  r.label = el;
  el.innerHTML = r.dims ? `${escLbl(r.name)}<small>${r.dims}</small>` : escLbl(r.name);
}
const _v = new THREE.Vector3();
let showLabels = true;
function updateLabels() {
  for (const r of labelled) {
    _v.copy(r.center).project(camera);
    const vis = showLabels && mode !== 'walk' && _v.z < 1 && Math.abs(_v.x) < 1.1 && Math.abs(_v.y) < 1.1;
    r.label.style.display = vis ? 'block' : 'none';
    if (!vis) continue;
    r.label.style.left = `${(_v.x + 1) / 2 * innerWidth}px`;
    r.label.style.top = `${(1 - _v.y) / 2 * innerHeight}px`;
    const dist = camera.position.distanceTo(r.center);
    r.label.style.opacity = mode === 'walk' ? Math.max(0, Math.min(1, (22 - dist) / 10)) : edit.editing ? 0.55 : 1;
  }
}

/* ---------------- room list (with renaming) ---------------- */
const listEl = document.getElementById('roomList');
const listed = ROOMS.filter(r => r.name && r.type !== 'duct');
let total = 0;
for (const r of ROOMS.filter(r => r.dims)) total += r.area;
const escH = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
function paintRoom(r) {
  if (r.label) r.label.innerHTML = r.dims ? `${escH(r.name)}<small>${r.dims}</small>` : escH(r.name);
  if (!r.li || r.li.querySelector('input')) return;
  const note = r.note ? ` <em>· ${escH(r.note.replace(/^Attached to |^Off /, ''))}</em>` : '';
  r.li.innerHTML = `<span class="rn"><b>${escH(r.name)}</b>${note}</span><button class="ren" title="Rename">✎</button><span>${r.dims || ''}</span>`;
  r.li.classList.toggle('renamed', r.name !== r.defName);
  r.li.title = `${r.name}${r.name !== r.defName ? ` (was ${r.defName})` : ''}${r.dims ? ` — ${r.dims} — ${Math.round(r.area)} sq.ft` : ''}${r.note ? ' — ' + r.note : ''}`;
}
function saveNames() {
  const n = {};
  for (const r of ROOMS) if (r.id && r.name !== r.defName) n[r.id] = r.name;
  if (Object.keys(n).length) localStorage.setItem(NAMES_KEY, JSON.stringify(n)); else localStorage.removeItem(NAMES_KEY);
}
function renameRoom(r, name) {
  name = (name || '').trim().slice(0, 40) || r.defName;
  r.name = name;
  saveNames();
  paintRoom(r);
  lastRoom = undefined;                                         // refresh the walk-through room banner
  if (dashReady) {                                             // furniture dashboard shows room names
    furnHome.forEach((h, i) => { itemRoom[i] = roomAt(h.x, h.z)?.name || 'Outside'; });
    if (dashEl.classList.contains('show')) renderDash();
  }
}
function startRename(r) {
  const li = r.li; if (!li || li.querySelector('input')) return;
  const inp = document.createElement('input');
  inp.value = r.name; inp.maxLength = 40; inp.placeholder = r.defName;
  li.innerHTML = ''; li.appendChild(inp);
  inp.focus(); inp.select();
  let done = false;
  const finish = ok => { if (done) return; done = true; inp.remove(); if (ok) renameRoom(r, inp.value); else paintRoom(r); };
  inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') finish(true); if (e.key === 'Escape') finish(false); });
  inp.addEventListener('blur', () => finish(true));
  inp.addEventListener('click', e => e.stopPropagation());
}
for (const r of listed) {
  const li = document.createElement('li');
  li.onmouseenter = () => highlight(r);
  li.onmouseleave = () => highlight(null);
  li.onclick = e => { if (e.target.closest('.ren')) { e.stopPropagation(); startRename(r); } else if (!li.querySelector('input')) focusRoom(r); };
  li.ondblclick = e => { e.preventDefault(); startRename(r); };
  r.li = li;
  paintRoom(r);
  listEl.appendChild(li);
}
document.getElementById('roomTotal').textContent = `· Σ ${Math.round(total).toLocaleString()} sq.ft`;
document.getElementById('roomReset').onclick = () => { for (const r of ROOMS) { r.name = r.defName; } saveNames(); for (const r of ROOMS) paintRoom(r); if (listed[0]) renameRoom(listed[0], listed[0].defName); else lastRoom = undefined; };

let hlRoom = null;
function highlight(r) {
  if (hlRoom === r) return;
  if (hlRoom?.topMat) hlRoom.topMat.emissiveIntensity = 0;
  hlRoom?.li?.classList.remove('hl');
  hlRoom = r;
  if (r?.topMat) r.topMat.emissiveIntensity = 0.28;
  r?.li?.classList.add('hl');
}

/* ---------------- camera moves ---------------- */
let tween = null;
function flyTo(pos, target, dur = 900) {
  tween = { p0: camera.position.clone(), t0: controls.target.clone(), p1: pos, t1: target, start: performance.now(), dur };
}
function focusRoom(r) {
  if (mode === 'walk') setMode('3d');
  const [x0, z0, x1, z1] = r.r;
  const size = Math.max(x1 - x0, z1 - z0);
  const c = new THREE.Vector3((x0 + x1) / 2, 0, (z0 + z1) / 2);
  if (mode === 'top') flyTo(c.clone().add(new THREE.Vector3(0, size * 2 + 14, 0.01)), c);
  else flyTo(c.clone().add(new THREE.Vector3(size * 0.7 + 4, size * 1.3 + 10, size * 1.0 + 8)), c);
}

/* ---------------- modes ---------------- */
let mode = '3d';
updateStoreyVis();
const walkHud = document.getElementById('walkhud');
const WALK_FOV = 72;
const walk = { zoom: Math.min(3, Math.max(0.5, +localStorage.getItem('bhk-walk-zoom') || 1)), yaw: 0, pitch: 0, keys: new Set(), drag: null, vel: new THREE.Vector2(), turnVel: 0, bob: 0, obstacles: [], lift: 0 };
let editor = null, floorEd = null;

function setWallH(h) {
  wallH = h;
  applyCut(h);
  setStairCap(h);
  buildWalls();
  document.querySelectorAll('#walls button').forEach(b => b.classList.toggle('on', +b.dataset.h === h));
}
function setMode(m) {
  if (m === mode && m === 'walk') return;                 // already walking: keep your spot and wall height
  const prev = mode; mode = m;
  updateStoreyVis();
  document.querySelectorAll('#views button').forEach(b => b.classList.toggle('on', b.dataset.view === m));
  walkHud.style.display = m === 'walk' ? 'block' : 'none';
  if (m === 'walk') {
    if (floorEd?.isEditing()) floorEd.exit(true);
    if (editor?.isEditing()) editor.exit();
    if (fm.on) setFurnMode(false);
    controls.enabled = false; tween = null;
    walk.prevWallH = wallH; setWallH(FULL_H);
    walk.obstacles = walkObstacles();
    { let [ex, ez, ey] = PLANS[PLAN].entry;
      if (storedFloors && !(roomAt(ex, ez) && canStand(ex, ez))) {   // floors were redrawn: start in the middle of the biggest one you can stand in
        const spot = ROOMS.filter(r => r.type !== 'duct').sort((a, b) => (b.r[2] - b.r[0]) * (b.r[3] - b.r[1]) - (a.r[2] - a.r[0]) * (a.r[3] - a.r[1]))
          .map(r => [(r.r[0] + r.r[2]) / 2, (r.r[1] + r.r[3]) / 2]).find(([x, z]) => canStand(x, z));
        if (spot) [ex, ez, ey] = [spot[0], spot[1], 0];
      }
      camera.position.set(ex, EYE, ez); walk.yaw = ey; }
    walk.pitch = -0.05; walk.vel.set(0, 0); walk.turnVel = 0; walk.bob = 0; walk.lift = 0; lastRoom = undefined;
    applyWalkZoom();
    walkMap.style.display = 'block';
    setInterior(true);
    lightPanel.classList.add('show'); renderLights();
    return;
  }
  if (prev === 'walk') {
    walkMap.style.display = 'none'; roomHud.classList.remove('show'); walk.keys.clear();
    lightPanel.classList.remove('show');
    setInterior(false);
    controls.enabled = true;
    camera.fov = 42; camera.updateProjectionMatrix();
    setWallH(walk.prevWallH ?? 3.2);
  }
  if (m === 'top') flyTo(CENTER.clone().add(new THREE.Vector3(0, 64, 0.01)), CENTER.clone());
  else flyTo(CENTER.clone().add(new THREE.Vector3(30, 46, 52)), CENTER.clone());
}

document.querySelectorAll('#views button').forEach(b => b.onclick = () => setMode(b.dataset.view));
document.querySelectorAll('#walls button').forEach(b => b.onclick = () => { if (mode === 'walk') setMode('3d'); setWallH(+b.dataset.h); });
document.getElementById('tLabels').onclick = e => { showLabels = !showLabels; e.target.classList.toggle('on', showLabels); };
document.getElementById('tFurn').onclick = e => {
  furn.visible = !furn.visible; e.target.classList.toggle('on', furn.visible);
  if (mode === 'walk') walk.obstacles = walkObstacles();
  if (lightsReady) applyRoomLights();
};

/* walk-through zoom: scroll / pinch, + and − keys, or the slider in the help bar (0 resets) */
const zoomInput = document.getElementById('walkZoom'), zoomVal = document.getElementById('walkZoomVal');
function applyWalkZoom() {
  zoomInput.value = walk.zoom; zoomVal.textContent = walk.zoom.toFixed(1) + '×';
  if (mode !== 'walk') return;
  camera.fov = 2 * Math.atan(Math.tan(WALK_FOV / 2 * Math.PI / 180) / walk.zoom) * 180 / Math.PI;
  camera.updateProjectionMatrix();
}
function setWalkZoom(z) {
  walk.zoom = Math.round(Math.min(3, Math.max(0.5, z)) * 100) / 100;
  localStorage.setItem('bhk-walk-zoom', walk.zoom);
  applyWalkZoom();
}
renderer.domElement.addEventListener('wheel', e => {
  if (mode !== 'walk') return;
  e.preventDefault();
  setWalkZoom(walk.zoom * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)));   // ctrlKey = trackpad pinch
}, { passive: false });
zoomInput.addEventListener('input', () => setWalkZoom(+zoomInput.value));
zoomInput.addEventListener('change', () => zoomInput.blur());         // give the arrow keys back to walking
zoomInput.addEventListener('pointerup', () => zoomInput.blur());
document.querySelectorAll('#walkhud [data-z]').forEach(b => b.onclick = () => {
  const d = b.dataset.z; setWalkZoom(d === '0' ? 1 : walk.zoom * (d === '+' ? 1.15 : 1 / 1.15)); b.blur();
});
applyWalkZoom();

/* ---------------- walk simulation ----------------
   Arrow keys from any view drop you in at the front door. ↑/↓ walk, ←/→ turn, A/D sidestep,
   Shift runs, drag to look around. Walls, windows and furniture block you; doors let you through. */
const EYE = 5.4;
const typing = () => /INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName) || document.activeElement?.isContentEditable;
const WALK_KEYS = new Set(['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd', 'shift', 'q', 'e']);
addEventListener('keydown', e => {
  if (typing()) return;
  const k = e.key.toLowerCase();
  if (k === 'escape' && mode === 'walk') { setMode('3d'); return; }
  if (mode !== 'walk' && k.startsWith('arrow') && !edit.editing && !fm.on && !floorEd?.isEditing() && !editor?.isEditing() && !e.metaKey && !e.ctrlKey && !e.altKey) {
    e.preventDefault();
    setMode('walk');
  }
  if (mode === 'walk' && WALK_KEYS.has(k) && !e.metaKey && !e.ctrlKey) { walk.keys.add(k); if (k.startsWith('arrow')) e.preventDefault(); }
  if (mode === 'walk' && k === 'm') walkMap.classList.toggle('big');
  if (mode === 'walk' && (k === '+' || k === '=')) setWalkZoom(walk.zoom * 1.15);
  if (mode === 'walk' && (k === '-' || k === '_')) setWalkZoom(walk.zoom / 1.15);
  if (mode === 'walk' && k === '0') setWalkZoom(1);
});
// (macOS sends no key-up for keys released while ⌘ is down, and Alt changes the letter: clear them all then)
addEventListener('keyup', e => { if (e.key === 'Meta' || e.key === 'Alt' || e.key === 'Control') walk.keys.clear(); else walk.keys.delete(e.key.toLowerCase()); });
addEventListener('blur', () => walk.keys.clear());
renderer.domElement.addEventListener('pointerdown', e => { if (mode === 'walk') { walk.drag = { x: e.clientX, y: e.clientY }; renderer.domElement.setPointerCapture(e.pointerId); } });
renderer.domElement.addEventListener('pointerup', () => walk.drag = null);

// furniture footprints you can't walk through (rugs, wall-hung and ceiling items are ignored)
function walkObstacles() {
  const out = [];
  if (!furn.visible) return out;
  furn.updateMatrixWorld(true);
  for (const g of items) {
    if (!g.parent || !g.visible || /rug|pendant/i.test(g.userData.item?.name || '')) continue;
    // one box per part (bed, each bedside table, ...) so the gaps between them stay walkable
    g.traverse(o => {
      if (!o.isMesh || !o.visible) return;
      const b = new THREE.Box3().setFromObject(o);
      if (b.isEmpty() || b.min.y > 3 || b.max.y < 0.4) return;
      out.push([b.min.x, b.min.z, b.max.x, b.max.z]);
    });
  }
  return out;
}
const BODY = 0.45;
const hitsFurniture = (x, z) => walk.obstacles.some(([a, b, c, d]) => x > a - BODY && x < c + BODY && z > b - BODY && z < d + BODY);
/* stairs on the top floor have no floor to reach yet: the ceiling stays closed over them, so you can only
   climb until your head would touch it (moving back down is always allowed) */
const HEADROOM = FULL_H - 0.6 - 5.4;                    // the highest a step can lift you under the ceiling
let toldNoAbove = false;
function headHits(x, z, ox, oz) {
  if (HAS_ABOVE) return false;
  for (const st of UP_STAIRS) {
    const t = stairT(st, x, z);
    if (t == null || t * LEVEL_H <= HEADROOM) continue;
    const t0 = stairT(st, ox, oz);
    if (t0 != null && t <= t0) continue;                // going down, or across
    if (!toldNoAbove) { toldNoAbove = true; toast('These stairs have no floor to reach yet: Build → Add a floor above'); }
    return true;
  }
  return false;
}
function canStand(x, z, ignoreFurn) { return !blocked(x, z) && (ignoreFurn || !hitsFurniture(x, z)); }

function roomAt(x, z) {
  let best = null;
  for (const r of ROOMS) {
    if (!r.name) continue;
    const [x0, z0, x1, z1] = r.r;
    if (x >= x0 && x <= x1 && z >= z0 && z <= z1 && (!best || (x1 - x0) * (z1 - z0) < (best.r[2] - best.r[0]) * (best.r[3] - best.r[1]))) best = r;
  }
  return best;
}
const roomHud = document.getElementById('roomhud');
const walkMap = document.getElementById('walkmap');
const mapCtx = walkMap.getContext('2d');
let mapXf = null;
function drawMap() {
  const big = walkMap.classList.contains('big');
  const W = Math.max(160, Math.min(big ? 420 : 210, innerWidth - 36)), dpr = devicePixelRatio || 1;
  const [bx0, bz0, bx1, bz1] = BBOX, pad = 1.5;
  const sc = (W - 16) / Math.max(bx1 - bx0 + pad * 2, bz1 - bz0 + pad * 2);
  const Hh = Math.round((bz1 - bz0 + pad * 2) * sc + 16);
  if (walkMap.width !== W * dpr || walkMap.height !== Hh * dpr) {
    walkMap.width = W * dpr; walkMap.height = Hh * dpr;
    walkMap.style.width = W + 'px'; walkMap.style.height = Hh + 'px';
  }
  mapXf = { sc, ox: 8 - (bx0 - pad) * sc, oz: 8 - (bz0 - pad) * sc };
  const X = x => mapXf.ox + x * sc, Z = z => mapXf.oz + z * sc;
  const c = mapCtx;
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, W, Hh);
  const here = roomAt(camera.position.x, camera.position.z);
  for (const r of ROOMS) {
    if (r.type === 'duct') continue;
    const [x0, z0, x1, z1] = r.r;
    c.fillStyle = r === here ? 'rgba(232,130,42,.35)' : r.type === 'balcony' ? 'rgba(180,140,100,.25)' : 'rgba(255,255,255,.10)';
    c.fillRect(X(x0), Z(z0), (x1 - x0) * sc, (z1 - z0) * sc);
  }
  c.lineCap = 'square';
  for (const w of walls) {
    if (w.type === 'door') continue;
    c.strokeStyle = w.type === 'window' || w.type === 'slider' ? '#5fb4e6' : w.type === 'rail' ? '#9a8a7a' : '#f3ece4';
    c.lineWidth = w.type === 'window' || w.type === 'slider' ? 2.5 : w.type === 'rail' ? 1 : 2;
    c.beginPath(); c.moveTo(X(w.x1), Z(w.z1)); c.lineTo(X(w.x2), Z(w.z2)); c.stroke();
  }
  // you: dot + view cone
  const px = X(camera.position.x), pz = Z(camera.position.z);
  const a = Math.atan2(-Math.cos(walk.yaw), -Math.sin(walk.yaw)); // canvas angle of the view direction
  const g = c.createRadialGradient(px, pz, 0, px, pz, 14 * sc / 5);
  g.addColorStop(0, 'rgba(232,130,42,.55)'); g.addColorStop(1, 'rgba(232,130,42,0)');
  c.fillStyle = g;
  c.beginPath(); c.moveTo(px, pz); c.arc(px, pz, 14 * sc / 5, a - 0.6, a + 0.6); c.closePath(); c.fill();
  // north marker (north = left of the plan, since the west-facing entrance is at the bottom)
  { const nx = 14, nz = Hh / 2;
    c.fillStyle = '#ff8a80'; c.font = 'bold 11px system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.beginPath(); c.moveTo(nx - 6, nz); c.lineTo(nx + 2, nz - 4); c.lineTo(nx + 2, nz + 4); c.closePath(); c.fill();
    c.fillText('N', nx + 9, nz); }
  c.fillStyle = '#e8822a'; c.strokeStyle = '#fff'; c.lineWidth = 1.5;
  c.beginPath(); c.arc(px, pz, 4.5, 0, Math.PI * 2); c.fill(); c.stroke();
}
// click the map to jump there
walkMap.addEventListener('pointerdown', e => {
  e.stopPropagation();
  if (!mapXf) return;
  const r = walkMap.getBoundingClientRect();
  const x = (e.clientX - r.left - mapXf.ox) / mapXf.sc, z = (e.clientY - r.top - mapXf.oz) / mapXf.sc;
  // search outward for the nearest free spot
  for (let rad = 0; rad <= 3; rad += 0.25) for (let i = 0; i < (rad ? 16 : 1); i++) {
    const tx = x + Math.cos(i / 16 * Math.PI * 2) * rad, tz = z + Math.sin(i / 16 * Math.PI * 2) * rad;
    if (canStand(tx, tz)) { camera.position.x = tx; camera.position.z = tz; walk.vel.set(0, 0); return; }
  }
});

let lastRoom = null, roomHudT = 0;
function updateWalk(dt) {
  const k = walk.keys;
  const run = k.has('shift');
  let f = 0, s = 0, turn = 0;
  if (k.has('w') || k.has('arrowup')) f += 1;
  if (k.has('s') || k.has('arrowdown')) f -= 1;
  if (k.has('a')) s -= 1;
  if (k.has('d')) s += 1;
  if (k.has('arrowleft') || k.has('q')) turn += 1;
  if (k.has('arrowright') || k.has('e')) turn -= 1;
  // smooth turning
  walk.turnVel += (turn * 1.9 - walk.turnVel) * (1 - Math.exp(-12 * dt));
  walk.yaw += walk.turnVel * dt;
  // accelerate / glide to a stop
  const fx = -Math.sin(walk.yaw), fz = -Math.cos(walk.yaw);
  let tx = fx * f - fz * s, tz = fz * f + fx * s;
  const tl = Math.hypot(tx, tz);
  const speed = run ? 10 : 5;
  if (tl > 0) { tx = tx / tl * speed; tz = tz / tl * speed; }
  walk.vel.x += (tx - walk.vel.x) * (1 - Math.exp(-9 * dt));
  walk.vel.y += (tz - walk.vel.y) * (1 - Math.exp(-9 * dt));
  const p = camera.position;
  const stuck = !canStand(p.x, p.z);                 // e.g. after furniture was moved onto you
  const dx = walk.vel.x * dt, dz = walk.vel.y * dt;
  if (canStand(p.x + dx, p.z, stuck) && !headHits(p.x + dx, p.z, p.x, p.z)) p.x += dx; else walk.vel.x = 0;   // slide along walls
  if (canStand(p.x, p.z + dz, stuck) && !headHits(p.x, p.z + dz, p.x, p.z)) p.z += dz; else walk.vel.y = 0;
  // head bob while walking
  const v = Math.hypot(walk.vel.x, walk.vel.y);
  walk.bob += v * dt * 1.6;
  const amp = Math.min(1, v / 5) * (run ? 0.09 : 0.06);
  // stairs: rise with the steps; at the top of a flight you arrive on the floor above (and back down)
  let lift = 0;
  for (const st of UP_STAIRS) { const t = stairT(st, p.x, p.z); if (t != null) { lift = t * LEVEL_H; if (t > 0.9 && LEVEL < STOREYS.length - 1 && walk.vel.length() > 0.5) goLevel(LEVEL + 1); break; } }
  for (const st of HOLES) { const t = stairT(st, p.x, p.z); if (t != null) { lift = (t - 1) * LEVEL_H; if (t < 0.1 && walk.vel.length() > 0.5) goLevel(LEVEL - 1); break; } }
  walk.lift += (lift - walk.lift) * (1 - Math.exp(-14 * dt));
  p.y = EYE + walk.lift + Math.sin(walk.bob * 2) * amp;
  camera.rotation.set(walk.pitch, walk.yaw, Math.sin(walk.bob) * amp * 0.08, 'YXZ');
  // where am I?
  const r = roomAt(p.x, p.z);
  const name = r ? r.name : '';
  if (r !== lastRoom) {
    lastRoom = r;
    roomHud.innerHTML = name ? `${escH(name)}${r.note ? `<small>${r.note}</small>` : ''}` : '';
    roomHud.classList.toggle('show', !!name);
    roomHudT = 0;
    renderLights();                                  // the room you're in moves to the top of the light switches
  }
  roomHudT += dt;
  roomHud.style.opacity = name ? Math.max(0.55, 1 - Math.max(0, roomHudT - 2.5) * 0.4) : 0;
  drawMap();
}

/* ---------------- hover ---------------- */
const ray = new THREE.Raycaster(), mouse = new THREE.Vector2();
const tip = document.getElementById('tip');
addEventListener('pointermove', e => {
  if (mode === 'walk' && walk.drag) {
    walk.yaw -= (e.clientX - walk.drag.x) * 0.004;
    walk.pitch = Math.max(-1.2, Math.min(1.2, walk.pitch - (e.clientY - walk.drag.y) * 0.004));
    walk.drag = { x: e.clientX, y: e.clientY };
  }
  if (fm.on) { highlight(null); return; }
  if (e.target !== renderer.domElement || edit.editing || floorEd?.isEditing() || mode === 'walk') { tip.style.display = 'none'; if (edit.editing) highlight(null); return; }
  mouse.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(mouse, camera);
  const hit = ray.intersectObjects(floorMeshes, false)[0];
  const r = hit?.object.userData.room;
  if (r && r.dims) {
    highlight(r);
    tip.innerHTML = `<b>${escH(r.name)}</b> · ${r.dims}<br>${Math.round(r.area)} sq.ft${r.note ? ' · ' + r.note : ''}`;
    tip.style.display = 'block';
    tip.style.left = e.clientX + 14 + 'px'; tip.style.top = e.clientY + 14 + 'px';
  } else {
    highlight(null);
    tip.style.display = 'none';
  }
});

/* ---------------- view / loop ---------------- */
function fitView() {
  camera.aspect = innerWidth / innerHeight;
  // keep the model clear of the side panel(s)
  const panel = document.getElementById('panel');
  const left = panel && !panel.classList.contains('collapsed') ? panel.getBoundingClientRect().right : 0;
  const right = edit.editing ? 302 : document.getElementById('dash')?.classList.contains('show') ? 322 : 0;
  const shift = innerWidth > 760 ? (left - right) / 2 : 0;
  camera.setViewOffset(innerWidth, innerHeight, -shift, 0, innerWidth, innerHeight);
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
}
addEventListener('resize', fitView);
fitView();
setWallH(3.2);
// compile the walk-through ceiling materials up front so entering the walk-through doesn't stutter
// (and the sky dome + shadow-only roof of the sun simulator)
interior.visible = dome.visible = proxyGroup.visible = true; renderer.compile(scene, camera); interior.visible = dome.visible = proxyGroup.visible = false;

const frameCbs = [];
const clock = new THREE.Clock();
const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const compassDial = document.getElementById('compassDial'), compassTxt = document.getElementById('compassTxt');
const DIRS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
// The main entrance faces WEST. In both plans the front door is in the bottom wall of the drawing,
// so walking out of it heads down the plan (+z) = west. That makes the top of the plan EAST (90°),
// the right side SOUTH and the left side NORTH.
const PLAN_UP_BEARING = 90;
let lastHeading = null, dialAngle = 0;
function updateCompass() {
  let h;   // heading in degrees, measured clockwise from the top of the plan (-z)
  if (mode === 'walk') h = -walk.yaw * 180 / Math.PI;
  else { const fx = controls.target.x - camera.position.x, fz = controls.target.z - camera.position.z; h = Math.atan2(fx, -fz) * 180 / Math.PI; }
  h = ((h + PLAN_UP_BEARING) % 360 + 360) % 360;   // → true compass bearing
  if (lastHeading !== null && Math.abs(h - lastHeading) < 0.2) return;
  dialAngle += ((((-h - dialAngle) % 360) + 540) % 360) - 180;      // the shortest turn from where the dial is now
  lastHeading = h;
  compassDial.style.transform = `rotate(${dialAngle}deg)`;
  compassTxt.textContent = `${DIRS[Math.round(h / 45) % 8]} ${Math.round(h)}°`;
}
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);
  updateCompass();
  if (mode === 'walk') updateWalk(dt);
  else {
    if (tween) {
      const t = Math.min(1, (performance.now() - tween.start) / tween.dur), k = ease(t);
      camera.position.lerpVectors(tween.p0, tween.p1, k);
      controls.target.lerpVectors(tween.t0, tween.t1, k);
      if (t === 1) tween = null;
    }
    controls.update();
  }
  renderer.render(scene, camera);
  updateLabels();
  for (const cb of frameCbs) cb(dt);
});
document.getElementById('loading').remove();

/* ---------------- furniture mover ----------------
   ⇄ Move Furniture: click a piece to select it, drag to move (snaps to 3"; hold Alt for free),
   R / Shift+R rotates 90°, Delete removes it, ⌘/Ctrl+Z undoes. Layout is saved in the browser. */
const FURN_KEY = keyOf(LEVEL, 'furn');
const fm = { on: false, sel: [], hover: null, drag: null, undo: [], box: null };
const furnBtn = document.getElementById('furnBtn');
const furnBar = document.getElementById('furnbar');
const fName = document.getElementById('fName'), fSize = document.getElementById('fSize');
const fVariant = document.getElementById('fVariant'), fColorBtn = document.getElementById('fColor'), fColors = document.getElementById('fColors');
// 7′  ·  4′6″  ·  9″
const fmtFt = ft => { const t = Math.round(Math.max(0, ft) * 12), f = Math.floor(t / 12), i = t % 12; return f ? (i ? `${f}′${i}″` : `${f}′`) : `${i}″`; };
const furnHome = items.map(g => ({ x: g.position.x, z: g.position.z, r: g.rotation.y }));
const BASE_N = items.length;                           // the plan's own pieces; added ones come after
const extras = () => items.slice(BASE_N);
const snapPos = () => items.map(g => [+g.position.x.toFixed(3), +g.position.z.toFixed(3), +g.rotation.y.toFixed(4), g.visible ? 0 : 1]);
const colMap = () => { const o = {}; items.forEach((g, i) => { const c = colorOf(g); if (c != null) o[i] = c; }); return o; };
const snapState = () => ({ s: snapPos(), add: extras().map(g => ({ ...g.userData.add })), col: colMap() });
let paint = null;                                      // wall colour of this floor (null = warm white)
function setState(st) {
  if (Array.isArray(st)) st = { s: st };
  if (st.add) syncExtras(st.add);
  if (st.col) items.forEach((g, i) => setColor(g, st.col[i] ?? null));
  st.s.forEach(([x, z, r, del], i) => { const g = items[i]; if (!g) return; g.position.x = x; g.position.z = z; g.rotation.y = r; g.visible = !del; });
  fm.sel = fm.sel.filter(g => g.visible && g.parent);
  refreshBoxes(); updateBar();
}
const saveFurn = () => {
  const st = snapState(), d = { names: items.map(g => g.userData.item.name), s: st.s };
  if (st.add.length) d.add = st.add;
  if (Object.keys(st.col).length) d.col = st.col;
  if (paint != null) d.paint = paint;
  localStorage.setItem(FURN_KEY, JSON.stringify(d));
  if (lightsReady) applyRoomLights();                  // lamps that moved, were stored or came back
};
// take a piece out of the scene (it stays in `items` unless dropItem removes it)
function detachItem(g) {
  g.parent?.remove(g); cutDrop(g);
  for (let i = furnFixtures.length - 1; i >= 0; i--) if (furnFixtures[i].item === g) furnFixtures.splice(i, 1);
  if (fm.hover === g) fm.hover = null;
  fm.sel = fm.sel.filter(x => x !== g);
}
function dropItem(g) {
  detachItem(g);
  const i = items.indexOf(g); if (i >= 0) items.splice(i, 1);
  items.forEach((o, j) => (o.userData.item.idx = j));
}
// swap an added piece for another (a new size): same spot, turn, colour
function replaceExtra(g, desc) {
  const i = items.indexOf(g), col = colorOf(g);
  const ng = buildExtra(desc);
  items.pop(); items[i] = ng; ng.userData.item.idx = i;
  ng.position.copy(g.position); ng.rotation.y = g.rotation.y; ng.visible = g.visible;
  if (col != null) setColor(ng, col);
  const wasSel = fm.sel.includes(g);
  detachItem(g);
  if (wasSel) fm.sel.push(ng);
  return ng;
}
function syncExtras(target) {
  const cur = extras(), same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  if (cur.length === target.length) { cur.forEach((g, i) => { if (!same(g.userData.add, target[i])) replaceExtra(g, target[i]); }); return; }
  for (const g of cur) dropItem(g);
  for (const d of target) buildExtra(d);
}
const pushUndo = () => { fm.undo.push(snapState()); if (fm.undo.length > 100) fm.undo.shift(); updateBar(); };

// selection visuals: an outline + filled orange footprint for every selected piece
const mkBox = color => { const b = new THREE.BoxHelper(new THREE.Object3D(), color); b.material.depthTest = false; b.material.transparent = true; b.renderOrder = 20; b.visible = false; scene.add(b); return b; };
const hovBox = mkBox(0xf6d2a8);
const padMat = new THREE.MeshBasicMaterial({ color: 0xe8822a, transparent: true, opacity: 0.4, depthTest: false });
const selVis = [];   // [{ box, pad }]
const _bb = new THREE.Box3();
function refreshBoxes() {
  while (selVis.length < fm.sel.length) {
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), padMat);
    pad.rotation.x = -Math.PI / 2; pad.renderOrder = 19; scene.add(pad);
    selVis.push({ box: mkBox(0xe8822a), pad });
  }
  selVis.forEach((v, i) => {
    const g = fm.on ? fm.sel[i] : null;
    v.box.visible = v.pad.visible = !!(g && g.visible);
    if (!v.box.visible) return;
    v.box.setFromObject(g);
    _bb.setFromObject(g);
    v.pad.scale.set(_bb.max.x - _bb.min.x + 0.4, _bb.max.z - _bb.min.z + 0.4, 1);
    v.pad.position.set((_bb.min.x + _bb.max.x) / 2, 0.06, (_bb.min.z + _bb.max.z) / 2);
  });
  const h = fm.hover && !fm.sel.includes(fm.hover) ? fm.hover : null;
  hovBox.visible = !!(fm.on && h && h.visible);
  if (hovBox.visible) hovBox.setFromObject(h);
  if (!fm.hoverOnly) updateMeasure();
}
function select(list) { fm.sel = (list || []).filter(Boolean); refreshBoxes(); updateBar(); }
function toggleSel(g) { select(fm.sel.includes(g) ? fm.sel.filter(x => x !== g) : [...fm.sel, g]); }
function updateBar() {
  const n = fm.sel.length, g = fm.sel[0];
  fName.textContent = n === 0 ? 'Nothing selected' : n === 1 ? g.userData.item.name : `${n} pieces selected`;
  let size = 'Click a piece to select it, or add one from the catalog';
  if (n === 1) { const v = localSize(g); size = `${fmtFt(v.x)} wide × ${fmtFt(v.z)} deep × ${fmtFt(v.y)} high`; }
  else if (n > 1) { const b = selBox(fm.sel); size = `${fmtFt(b[2] - b[0])} × ${fmtFt(b[3] - b[1])} together`; }
  fSize.textContent = size;
  furnBar.querySelectorAll('[data-need-sel]').forEach(b => b.disabled = !n);
  document.getElementById('fUndo').disabled = !fm.undo.length;
  // size choices for a catalog piece
  const c = n === 1 && CATALOG[g.userData.add?.t], vs = c ? Object.keys(c.sizes) : [];
  fVariant.hidden = vs.length < 2;
  if (vs.length > 1) {
    const cur = c.sizes[g.userData.add.v] ? String(g.userData.add.v) : String(c.def);
    fVariant.innerHTML = vs.map(v => `<option value="${v}"${v === cur ? ' selected' : ''}>${esc(c.sizes[v].label)}</option>`).join('');
  }
  const col = n ? colorOf(g) : null;
  fColorBtn.querySelector('i').style.background = col != null ? '#' + col.toString(16).padStart(6, '0') : '';
  if (!n) fColors.hidden = true;
  if (!fColors.hidden) renderColors();
  if (dashReady) renderDash();
}

const itemOf = o => { while (o && o.parent !== furn) o = o.parent; return o; };
function setMouse(e) {
  const r = renderer.domElement.getBoundingClientRect();
  mouse.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(mouse, camera);
}
function pickItem(e) {
  setMouse(e);
  for (const h of ray.intersectObjects(items, true)) {
    const g = itemOf(h.object);
    if (h.object.visible && g?.visible) return g;
  }
  return null;
}
const groundPt = () => { const p = new THREE.Vector3(); return ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), p) ? p : null; };

// rotate the whole selection about its common centre (a single piece turns in place)
function rotateSel(deg) {
  if (!fm.sel.length) return;
  pushUndo();
  const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  let cx = 0, cz = 0;
  for (const g of fm.sel) { cx += g.position.x; cz += g.position.z; }
  cx /= fm.sel.length; cz /= fm.sel.length;
  for (const g of fm.sel) {
    const dx = g.position.x - cx, dz = g.position.z - cz;
    // same sense as rotation.y: x' = x cos + z sin, z' = -x sin + z cos
    g.position.x = +(cx + dx * c + dz * s).toFixed(3);
    g.position.z = +(cz - dx * s + dz * c).toFixed(3);
    g.rotation.y = Math.round((g.rotation.y + a) * 1e4) / 1e4;
  }
  refreshBoxes(); saveFurn();
}
// "delete" never destroys anything: pieces go to the Furniture Dashboard and can be placed again
function deleteSel() {
  if (!fm.sel.length) return;
  pushUndo(); for (const g of fm.sel) g.visible = false; select([]); saveFurn();
}
function setFurnMode(on) {
  if (on === fm.on) return;
  fm.on = on;
  furnBtn.classList.toggle('on', on);
  furnBar.style.display = on ? 'flex' : 'none';
  if (on) {
    if (mode === 'walk') setMode('3d');
    if (floorEd?.isEditing()) floorEd.exit(true);
    if (editor?.isEditing()) editor.exit();
    if (!furn.visible) { furn.visible = true; document.getElementById('tFurn').classList.add('on'); }
  } else {
    if (fm.drag?.moved) saveFurn();                       // leaving mid-drag keeps where the piece got to
    fm.drag = null; fm.hover = null; endMarquee(); select([]); renderer.domElement.style.cursor = ''; tip.style.display = 'none'; fColors.hidden = true;
  }
  showDash(on);
  refreshBoxes(); updateBar();
}
furnBtn.onclick = () => setFurnMode(!fm.on);
document.getElementById('editBtn')?.addEventListener('click', () => setFurnMode(false));
document.getElementById('winBtn')?.addEventListener('click', () => setFurnMode(false));
function undoFurn() { if (fm.undo.length) { setState(fm.undo.pop()); saveFurn(); updateBar(); } }
furnBar.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.rot) rotateSel(+b.dataset.rot);
  else if (b.dataset.col !== undefined) colorSel(b.dataset.col === '' ? null : +b.dataset.col);
  else if (b.id === 'fDel') deleteSel();
  else if (b.id === 'fDup') duplicateSel();
  else if (b.id === 'fColor') { fColors.hidden = !fColors.hidden; if (!fColors.hidden) renderColors(); }
  else if (b.id === 'fAdd') { showDash(true); setDashTab('add'); document.getElementById('catFind').focus(); }
  else if (b.id === 'fMeasure') { measOn = !measOn; b.classList.toggle('on', measOn); localStorage.setItem('bhk-gaps', measOn ? '1' : '0'); updateMeasure(); }
  else if (b.id === 'fUndo') undoFurn();
  else if (b.id === 'fDone') setFurnMode(false);
});
fVariant.addEventListener('change', () => {
  const g = fm.sel[0], v = fVariant.value; if (!g?.userData.add?.t) return;
  pushUndo();                                          // (redraws the bar, so read the choice first)
  const ng = replaceExtra(g, { ...g.userData.add, v });
  saveFurn(); select([ng]);
});
function renderColors() {
  const cur = fm.sel.length ? colorOf(fm.sel[0]) : null;
  fColors.innerHTML = `<div class="ft">Colour &amp; finish</div><div class="sw">${FABRICS.map(([n, c]) =>
    `<button data-col="${c}" title="${n}" style="background:#${c.toString(16).padStart(6, '0')}" class="${c === cur ? 'on' : ''}"></button>`).join('')}</div>
    <button data-col="" class="linkbtn">Original colour</button>`;
}
function colorSel(hex) {
  if (!fm.sel.length) return;
  pushUndo();
  for (const g of fm.sel) setColor(g, hex);
  saveFurn(); updateBar();
}
// the piece's own size, as if it weren't turned
function localSize(g) {
  const undo = [];
  if (cutMeta) for (const m of cutMeta) {                // measure the real piece, not the cut-down one
    let inG = false; for (let p = m.o; p; p = p.parent) if (p === g) { inG = true; break; }
    if (inG) { undo.push([m.o, m.o.scale.y, m.o.position.y, m.o.visible]); m.o.scale.y = m.sy; m.o.position.y = m.y; m.o.visible = true; }
  }
  const r = g.rotation.y; g.rotation.y = 0; g.updateMatrixWorld(true);
  _bb.setFromObject(g); const v = _bb.getSize(new THREE.Vector3());
  g.rotation.y = r;
  for (const [o, sy, y, vis] of undo) { o.scale.y = sy; o.position.y = y; o.visible = vis; }
  g.updateMatrixWorld(true);
  return v;
}
function selBox(list) {
  const b = [1e9, 1e9, -1e9, -1e9];
  for (const g of list) { _bb.setFromObject(g); b[0] = Math.min(b[0], _bb.min.x); b[1] = Math.min(b[1], _bb.min.z); b[2] = Math.max(b[2], _bb.max.x); b[3] = Math.max(b[3], _bb.max.z); }
  return b;
}
// the plan axes closest to "away from me" and "to my right" on screen
function viewAxes() {
  const f = new THREE.Vector3(); camera.getWorldDirection(f);
  const fw = Math.abs(f.x) > Math.abs(f.z) ? [Math.sign(f.x), 0] : [0, Math.sign(f.z)];
  return { fw, rt: [-fw[1], fw[0]] };
}
// copies sit just to the right of the originals (as you look at them)
function duplicateSel() {
  if (!fm.sel.length) return;
  pushUndo();
  const b = selBox(fm.sel), { rt } = viewAxes();
  const off = (rt[0] ? b[2] - b[0] : b[3] - b[1]) + 0.5;
  const out = [];
  for (const g of fm.sel) {
    const ng = buildExtra(g.userData.add ? { ...g.userData.add } : { src: items.indexOf(g) });
    ng.position.set(+(g.position.x + rt[0] * off).toFixed(3), g.position.y, +(g.position.z + rt[1] * off).toFixed(3));
    ng.rotation.y = g.rotation.y;
    const c = colorOf(g); if (c != null) setColor(ng, c);
    out.push(ng);
  }
  saveFurn(); select(out); applyRoomLights();
}
// a new piece from the catalog: in the middle of the view (or where it was dropped), selected
function addFromCatalog(t, v, at) {
  pushUndo();
  const g = buildExtra({ t, v: v ?? CATALOG[t].def });
  let p = at;
  if (!p) {
    p = controls.target.clone();
    p.x = Math.min(Math.max(p.x, BBOX[0] + 1), BBOX[2] - 1); p.z = Math.min(Math.max(p.z, BBOX[1] + 1), BBOX[3] - 1);
  }
  g.position.set(Math.round(p.x * 4) / 4, 0, Math.round(p.z * 4) / 4);
  if (!at) freeSpot(g);
  saveFurn(); select([g]); applyRoomLights();
  return g;
}
// move a new piece to the nearest bit of floor where it doesn't run into walls or furniture
// (rugs only avoid walls: they go under things)
function freeSpot(g) {
  const isRug = /rug/i.test(g.userData.item.name);
  const obs = obstacleBoxes(!isRug, new Set([g])), b0 = selBox([g]), x = g.position.x, z = g.position.z;
  const hits = (dx, dz) => obs.some(o => b0[0] + dx < o[2] - 0.05 && b0[2] + dx > o[0] + 0.05 && b0[1] + dz < o[3] - 0.05 && b0[3] + dz > o[1] + 0.05)
    || b0[0] + dx < BBOX[0] || b0[2] + dx > BBOX[2] || b0[1] + dz < BBOX[1] || b0[3] + dz > BBOX[3];
  for (let r = 0; r <= 16; r += 0.5) {
    const n = Math.max(1, Math.round(r * 4));
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2, dx = Math.round(Math.cos(a) * r * 4) / 4, dz = Math.round(Math.sin(a) * r * 4) / 4;
      if (!hits(dx, dz)) { g.position.x = x + dx; g.position.z = z + dz; return; }
    }
  }
}
let lastNudge = 0;
function nudgeSel(key, e) {
  const { fw, rt } = viewAxes(), st = e.shiftKey ? 1 : e.altKey ? 1 / 12 : 0.25;
  const [ux, uz] = key === 'arrowup' ? fw : key === 'arrowdown' ? [-fw[0], -fw[1]] : key === 'arrowright' ? rt : [-rt[0], -rt[1]];
  if (performance.now() - lastNudge > 800) pushUndo();
  lastNudge = performance.now();
  for (const g of fm.sel) { g.position.x = +(g.position.x + ux * st).toFixed(3); g.position.z = +(g.position.z + uz * st).toFixed(3); }
  refreshBoxes(); saveFurn(); updateBar();
}

/* ---------------- gaps & wall snapping ----------------
   A designer's tape measure: while pieces are selected, the clear distance to the nearest wall or
   piece on each side. Walkways want about 3′ (2′6″ at the least). Dragging near a wall snaps flush. */
function obstacleBoxes(withFurn, skip = new Set()) {
  const out = [];
  for (const w of walls) {
    if (w.type === 'door') continue;                     // a doorway is a way through
    const t = (w.t || WALL_T) / 2, horiz = Math.abs(w.z2 - w.z1) < Math.abs(w.x2 - w.x1);
    out.push(horiz ? [Math.min(w.x1, w.x2), Math.min(w.z1, w.z2) - t, Math.max(w.x1, w.x2), Math.max(w.z1, w.z2) + t, 1]
      : [Math.min(w.x1, w.x2) - t, Math.min(w.z1, w.z2), Math.max(w.x1, w.x2) + t, Math.max(w.z1, w.z2), 1]);
  }
  for (const r of ROOMS) if (r.type === 'duct') out.push([...r.r, 1]);
  if (withFurn && furn.visible) for (const g of items) {
    if (!g.visible || !g.parent || skip.has(g) || /rug|pendant|acoustic/i.test(g.userData.item.name)) continue;
    _bb.setFromObject(g);
    if (_bb.isEmpty() || _bb.min.y > 3 || _bb.max.y < 0.4) continue;   // ceiling and wall-hung things don't block the floor
    out.push([_bb.min.x, _bb.min.z, _bb.max.x, _bb.max.z, 0]);
  }
  return out;
}
const SIDES = [['e', 1, 0], ['w', -1, 0], ['s', 0, 1], ['n', 0, -1]];
function gapsAround(b, obs) {
  const res = {}, put = (k, d, at) => { if (!res[k] || d < res[k].d) res[k] = { d: Math.max(0, d), at }; };
  for (const o of obs) {
    const oz = Math.min(b[3], o[3]) - Math.max(b[1], o[1]), ox = Math.min(b[2], o[2]) - Math.max(b[0], o[0]);
    if (oz > 0.05) {
      const at = (Math.max(b[1], o[1]) + Math.min(b[3], o[3])) / 2;
      if (o[0] >= b[2] - 0.05) put('e', o[0] - b[2], at);
      if (o[2] <= b[0] + 0.05) put('w', b[0] - o[2], at);
    }
    if (ox > 0.05) {
      const at = (Math.max(b[0], o[0]) + Math.min(b[2], o[2])) / 2;
      if (o[1] >= b[3] - 0.05) put('s', o[1] - b[3], at);
      if (o[3] <= b[1] + 0.05) put('n', b[1] - o[3], at);
    }
  }
  return res;
}
// the shift that brings box b flush with a wall it's within 7″ of
function wallSnap(b, obs) {
  let sx = 0, sz = 0, bx = 0.6, bz = 0.6;
  for (const o of obs) {
    const oz = Math.min(b[3], o[3]) - Math.max(b[1], o[1]), ox = Math.min(b[2], o[2]) - Math.max(b[0], o[0]);
    if (oz > 0.3) {
      const e = o[0] - b[2]; if (o[2] > b[2] && e > -0.45 && e < 0.6 && Math.abs(e) < bx) { bx = Math.abs(e); sx = e; }
      const w = o[2] - b[0]; if (o[0] < b[0] && w < 0.45 && w > -0.6 && Math.abs(w) < bx) { bx = Math.abs(w); sx = w; }
    }
    if (ox > 0.3) {
      const s = o[1] - b[3]; if (o[3] > b[3] && s > -0.45 && s < 0.6 && Math.abs(s) < bz) { bz = Math.abs(s); sz = s; }
      const n = o[3] - b[1]; if (o[1] < b[1] && n < 0.45 && n > -0.6 && Math.abs(n) < bz) { bz = Math.abs(n); sz = n; }
    }
  }
  return [sx, sz];
}
var measOn = localStorage.getItem('bhk-gaps') !== '0';
const measLayer = document.getElementById('measure');
const measGeo = new THREE.BufferGeometry();
measGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(4 * 3 * 2 * 3), 3));
const measLine = new THREE.LineSegments(measGeo, new THREE.LineBasicMaterial({ color: 0xffffff, depthTest: false, transparent: true, opacity: 0.85 }));
measLine.renderOrder = 22; measLine.frustumCulled = false; measLine.visible = false; scene.add(measLine);
const measTags = SIDES.map(() => { const el = document.createElement('div'); el.className = 'mtag'; measLayer.appendChild(el); return el; });
let measPts = [];
function updateMeasure() {
  measPts = [];
  measTags.forEach(el => (el.style.display = 'none'));
  const show = fm.on && measOn && fm.sel.length > 0 && !fm.box;
  measLine.visible = show;
  if (!show) return;
  const b = selBox(fm.sel), gp = gapsAround(b, obstacleBoxes(true, new Set(fm.sel)));
  const a = measGeo.attributes.position.array, y = 0.12;
  let n = 0;
  const seg = (x0, z0, x1, z1) => { a.set([x0, y, z0, x1, y, z1], n * 6); n++; };
  SIDES.forEach(([k, ux, uz], i) => {
    const g = gp[k]; if (!g || g.d < 0.1 || g.d > 24) return;
    const x0 = ux > 0 ? b[2] : ux < 0 ? b[0] : g.at, z0 = uz > 0 ? b[3] : uz < 0 ? b[1] : g.at;
    const x1 = x0 + ux * g.d, z1 = z0 + uz * g.d, px = uz * 0.25, pz = ux * 0.25;
    seg(x0, z0, x1, z1); seg(x0 - px, z0 - pz, x0 + px, z0 + pz); seg(x1 - px, z1 - pz, x1 + px, z1 + pz);
    const el = measTags[i], tight = g.d >= 0.5 && g.d < 2.5;
    el.textContent = fmtFt(g.d);
    el.classList.toggle('tight', tight);
    el.title = tight ? 'Tight: a walkway wants about 3′ (2′6″ at the least)' : 'Clear gap';
    measPts.push({ p: new THREE.Vector3((x0 + x1) / 2, y, (z0 + z1) / 2), el });
  });
  measGeo.setDrawRange(0, n * 2);
  measGeo.attributes.position.needsUpdate = true;
}
frameCbs.push(() => {
  if (!measPts.length) return;
  const r = renderer.domElement.getBoundingClientRect();
  for (const m of measPts) {
    _v.copy(m.p).project(camera);
    const vis = _v.z < 1;
    m.el.style.display = vis ? 'block' : 'none';
    if (vis) { m.el.style.left = r.left + (_v.x + 1) / 2 * r.width + 'px'; m.el.style.top = r.top + (1 - _v.y) / 2 * r.height + 'px'; }
  }
});

// box-select: Shift-drag on empty floor draws a rectangle; everything inside joins the selection
const marqueeEl = document.getElementById('marquee');
function endMarquee() { fm.box = null; marqueeEl.style.display = 'none'; }
const _c = new THREE.Vector3();
function itemsInRect(x0, y0, x1, y1) {
  const r = renderer.domElement.getBoundingClientRect();
  return items.filter(g => {
    if (!g.visible) return false;
    _bb.setFromObject(g); _bb.getCenter(_c); _c.project(camera);
    const sx = r.left + (_c.x + 1) / 2 * r.width, sy = r.top + (1 - _c.y) / 2 * r.height;
    return _c.z < 1 && sx >= x0 && sx <= x1 && sy >= y0 && sy <= y1;
  });
}

// capture phase on the canvas' parent: runs before the orbit controls see the click
const multiKey = e => e.shiftKey || e.metaKey || e.ctrlKey;
app.addEventListener('pointerdown', e => {
  if (!fm.on || e.button !== 0 || e.target !== renderer.domElement) return;
  const g = pickItem(e);
  if (!g) {
    if (multiKey(e)) {                     // start a selection rectangle
      e.stopPropagation();
      fm.box = { x: e.clientX, y: e.clientY, base: [...fm.sel] };
      return;
    }
    select([]); return;                    // empty space: let the camera orbit
  }
  e.stopPropagation();
  if (multiKey(e)) { toggleSel(g); if (!fm.sel.includes(g)) return; }
  else if (!fm.sel.includes(g)) select([g]);
  const p = groundPt(); if (!p) return;
  fm.drag = { p0: p, cx: e.clientX, cy: e.clientY, start: fm.sel.map(x => [x, x.position.x, x.position.z]), before: snapState(), moved: false, box: selBox(fm.sel), walls: obstacleBoxes(false) };
  tip.style.display = 'none';
  try { renderer.domElement.setPointerCapture(e.pointerId); } catch {}
  renderer.domElement.style.cursor = 'grabbing';
}, { capture: true });
addEventListener('pointermove', e => {
  if (!fm.on) return;
  if ((fm.drag || fm.box) && e.buttons === 0) { endPointer(e); return; }   // the button came up outside the window
  if (fm.box) {
    const x0 = Math.min(fm.box.x, e.clientX), y0 = Math.min(fm.box.y, e.clientY);
    const x1 = Math.max(fm.box.x, e.clientX), y1 = Math.max(fm.box.y, e.clientY);
    Object.assign(marqueeEl.style, { display: 'block', left: x0 + 'px', top: y0 + 'px', width: x1 - x0 + 'px', height: y1 - y0 + 'px' });
    const inside = itemsInRect(x0, y0, x1, y1);
    select([...new Set([...fm.box.base, ...inside])]);
    return;
  }
  if (fm.drag) {
    if (!fm.drag.moved && Math.hypot(e.clientX - fm.drag.cx, e.clientY - fm.drag.cy) < 4) return;   // a click, not a drag
    setMouse(e);
    const p = groundPt(); if (!p) return;
    let dx = p.x - fm.drag.p0.x, dz = p.z - fm.drag.p0.z;
    if (!e.altKey) {
      dx = Math.round(dx * 4) / 4; dz = Math.round(dz * 4) / 4;
      const b = fm.drag.box, [sx, sz] = wallSnap([b[0] + dx, b[1] + dz, b[2] + dx, b[3] + dz], fm.drag.walls);
      dx = +(dx + sx).toFixed(3); dz = +(dz + sz).toFixed(3);
    }
    const [g0, x00, z00] = fm.drag.start[0];
    if (x00 + dx === g0.position.x && z00 + dz === g0.position.z) return;
    if (!fm.drag.moved) { fm.undo.push(fm.drag.before); fm.drag.moved = true; }
    for (const [g, x, z] of fm.drag.start) { g.position.x = +(x + dx).toFixed(3); g.position.z = +(z + dz).toFixed(3); }
    refreshBoxes();
    dashEl.classList.toggle('drop', overDash(e));
    return;
  }
  if (e.target !== renderer.domElement) {
    tip.style.display = 'none';
    if (fm.hover) { fm.hover = null; fm.hoverOnly = true; refreshBoxes(); fm.hoverOnly = false; }
    return;
  }
  const g = pickItem(e);
  if (g !== fm.hover) { fm.hover = g; fm.hoverOnly = true; refreshBoxes(); fm.hoverOnly = false; }
  renderer.domElement.style.cursor = g ? 'grab' : '';
  if (g) {
    tip.innerHTML = `<b>${esc(g.userData.item.name)}</b><br>drag to move · R rotate · ⌘D duplicate · Delete stores it`;
    tip.style.display = 'block'; tip.style.left = e.clientX + 14 + 'px'; tip.style.top = e.clientY + 14 + 'px';
  } else tip.style.display = 'none';
});
const overDash = e => !!document.elementFromPoint(e.clientX, e.clientY)?.closest('#dash');
function endPointer(e) {
  if (fm.box) { endMarquee(); refreshBoxes(); return; }
  if (!fm.drag) return;
  dashEl.classList.remove('drop');
  if (fm.drag.moved && overDash(e)) {          // dropped on the dashboard: store, keep its old spot
    for (const [g, x, z] of fm.drag.start) { g.position.x = x; g.position.z = z; g.visible = false; }
    select([]);
  }
  if (fm.drag.moved) { saveFurn(); updateBar(); }
  fm.drag = null;
  renderer.domElement.style.cursor = fm.hover ? 'grab' : '';
}
addEventListener('pointerup', endPointer);
addEventListener('pointercancel', endPointer);
addEventListener('keydown', e => {
  if (!fm.on || /INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName)) return;
  if (fm.drag || fm.box) return;                         // finish the drag first (it owns the undo step)
  const k = e.key.toLowerCase();
  if (k === 'r' && !e.metaKey && !e.ctrlKey) rotateSel(e.shiftKey ? -90 : 90);
  else if (k === 'd' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); duplicateSel(); }
  else if (k.startsWith('arrow') && fm.sel.length) { e.preventDefault(); nudgeSel(k, e); }
  else if (k === 'm' && !e.metaKey && !e.ctrlKey) document.getElementById('fMeasure').click();
  else if (k === 'delete' || k === 'backspace') { e.preventDefault(); deleteSel(); }
  else if (k === 'escape') { if (!fColors.hidden) fColors.hidden = true; else if (fm.sel.length) select([]); else setFurnMode(false); }
  else if (k === 'a' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); select(items.filter(g => g.visible)); }
  else if (k === 'z' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); undoFurn(); }
});
/* ---------------- furniture dashboard ----------------
   Storage for furniture you don't want in the home right now (a stored piece is simply hidden and
   keeps its last spot). Grouped by category; place pieces back, drag them onto the floor, store
   everything, restore the default setup, or save / load your own layout. */
const FURN_CATS = [
  { id: 'plants', name: 'Plants & trees', icon: '🌿', re: /plant|tree/i },
  { id: 'tables', name: 'Tables & desks', icon: '▭', re: /table|desk|ledge/i },
  { id: 'chairs', name: 'Chairs & sofas', icon: '🪑', re: /chair|sofa|pouf|stool|bench/i },
  { id: 'beds', name: 'Beds', icon: '🛏', re: /\bbed\b/i },
  { id: 'storage', name: 'Wardrobes & storage', icon: '🗄', re: /wardrobe|cabinet|shelf|sideboard|dresser|shoe|pooja|tv unit/i },
  { id: 'kitchen', name: 'Kitchen & appliances', icon: '🍳', re: /kitchen|fridge|washing|chopping|counter|microwave/i },
  { id: 'bath', name: 'Bathroom', icon: '🚿', re: /\bwc\b|basin|shower/i },
  { id: 'decor', name: 'Lights & rugs', icon: '💡', re: /pendant|light|lamp|rug/i },
  { id: 'other', name: 'Other', icon: '◇', re: /./ },
];
const catOf = name => FURN_CATS.find(c => c.re.test(name));
const dashEl = document.getElementById('dash'), dashList = document.getElementById('dashList');
const dashFind = document.getElementById('dashFind');
const dashState = { tab: localStorage.getItem('bhk-dash-tab') || 'add', show: 'stored', find: '', cat: 'all', closed: new Set(JSON.parse(localStorage.getItem('bhk-dash-closed') || '[]')) };
const itemRoom = furnHome.map(h => roomAt(h.x, h.z)?.name || 'Outside');
const roomOf = i => i < BASE_N ? itemRoom[i] : roomAt(items[i].position.x, items[i].position.z)?.name || 'Outside';
const MINE_KEY = FURN_KEY + '-mine';

function showDash(on) {
  dashEl.classList.toggle('show', on);
  document.getElementById('dashBtn').classList.toggle('on', on);
  fitView();
}
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
function setDashTab(t) {
  dashState.tab = t; localStorage.setItem('bhk-dash-tab', t);
  dashEl.querySelectorAll('[data-dtab]').forEach(b => b.classList.toggle('on', b.dataset.dtab === t));
  document.getElementById('dAddView').hidden = t !== 'add';
  document.getElementById('dStoreView').hidden = t !== 'store';
  renderDash();
}
/* the catalog: every piece in real sizes, a little plan symbol, and its size choices */
const catList = document.getElementById('catList'), catFind = document.getElementById('catFind');
function renderCatalog() {
  const q = catFind.value.trim().toLowerCase();
  document.querySelectorAll('#catGroups button').forEach(b => b.classList.toggle('on', b.dataset.cg === dashState.cat));
  let html = '';
  for (const grpDef of CAT_GROUPS) {
    if (dashState.cat !== 'all' && dashState.cat !== grpDef.id && !q) continue;
    const list = Object.entries(CATALOG).filter(([t, c]) => c.group === grpDef.id &&
      (!q || c.label.toLowerCase().includes(q) || t.includes(q) || grpDef.name.toLowerCase().includes(q) || Object.values(c.sizes).some(z => z.label.toLowerCase().includes(q))));
    if (!list.length) continue;
    html += `<div class="cgh">${grpDef.name}</div>` + list.map(([t, c]) => {
      const s = sizeOf(t, c.def), vs = Object.entries(c.sizes);
      return `<div class="citem" draggable="true" data-t="${t}" title="Click to add ${esc(c.label.toLowerCase())} in the middle of your view, or drag it onto the floor">
        <span class="csym">${symbol(t, c.def)}</span>
        <span class="cnm"><b>${esc(c.label)}</b><small>${vs.length > 1 ? `${vs.length} sizes · ` : ''}${s.shape === 'round' || c.shape === 'round' ? `${fmtFt(s.w)} round` : `${fmtFt(s.w)} × ${fmtFt(s.d)}`}</small>
        ${vs.length > 1 ? `<span class="csz">${vs.map(([v, z]) => `<button data-t="${t}" data-v="${v}" title="${esc(z.label)}">${esc(z.tag || z.label)}</button>`).join('')}</span>` : ''}</span>
      </div>`;
    }).join('');
  }
  catList.innerHTML = html || '<div class="empty">Nothing by that name. Try “sofa”, “rug” or “lamp”.</div>';
}
document.getElementById('catGroups').innerHTML = [['all', 'All'], ...CAT_GROUPS.map(g => [g.id, g.name.split(/[ ,]/)[0]])]
  .map(([id, n]) => `<button data-cg="${id}">${n}</button>`).join('');
document.getElementById('catGroups').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { dashState.cat = b.dataset.cg; renderCatalog(); } });
catFind.addEventListener('input', renderCatalog);
catList.addEventListener('click', e => {
  const b = e.target.closest('button[data-v]'), card = e.target.closest('.citem'); if (!card) return;
  addFromCatalog(card.dataset.t, b ? b.dataset.v : undefined);
});
catList.addEventListener('dragstart', e => {
  const card = e.target.closest('.citem'); if (!card) return;
  const b = e.target.closest('button[data-v]');
  e.dataTransfer.setData('text/plain', `cat:${card.dataset.t}:${b ? b.dataset.v : ''}`);
  e.dataTransfer.effectAllowed = 'copy';
});
function renderDash() {
  if (!dashEl.classList.contains('show')) return;
  if (dashState.tab === 'add') { if (!catList.childElementCount) renderCatalog(); }
  const stored = items.filter(g => !g.visible).length;
  document.getElementById('dashSum').textContent = `${items.length - stored} in the home · ${stored} in storage`;
  dashEl.querySelectorAll('[data-show]').forEach(b => b.classList.toggle('on', b.dataset.show === dashState.show));
  document.getElementById('dLoadMine').disabled = !localStorage.getItem(MINE_KEY);
  const q = dashState.find.trim().toLowerCase();
  let html = '';
  for (const c of FURN_CATS) {
    const all = items.map((g, i) => ({ g, i })).filter(({ g }) => catOf(g.userData.item.name) === c);
    if (!all.length) continue;
    const nStored = all.filter(({ g }) => !g.visible).length;
    const rows = all.filter(({ g, i }) =>
      (dashState.show === 'all' || (dashState.show === 'stored') === !g.visible) &&
      (!q || g.userData.item.name.toLowerCase().includes(q) || roomOf(i).toLowerCase().includes(q) || c.name.toLowerCase().includes(q)));
    if (q && !rows.length) continue;
    html += `<details class="dcat" data-cat="${c.id}" ${dashState.closed.has(c.id) ? '' : 'open'}><summary>${c.icon} ${c.name}
      <span class="n">${nStored}/${all.length} stored</span><span class="sp"></span>
      ${nStored ? `<button data-cact="place" data-cat="${c.id}" title="Put all of them back in the home">Place all</button>` : ''}
      ${nStored < all.length ? `<button data-cact="store" data-cat="${c.id}" title="Store all of them">Store all</button>` : ''}</summary>`;
    html += rows.length ? rows.map(({ g, i }) => `<div class="row${g.visible ? ' home' : ''}" draggable="true" data-i="${i}" title="Drag onto the floor to place it there">
      <span class="ic">${c.icon}</span><span class="nm">${esc(g.userData.item.name)}<small>${esc(roomOf(i))}${g.userData.add ? ' · added' : ''}${g.visible ? ' · in the home' : ''}</small></span>
      ${g.visible ? `<button data-act="store" data-i="${i}">Store</button>` : `<button data-act="place" data-i="${i}">Place</button>`}
      ${g.userData.add && !g.visible ? `<button data-act="remove" data-i="${i}" class="danger" title="Remove this added piece for good">✕</button>` : ''}</div>`).join('')
      : `<div class="empty">${dashState.show === 'stored' ? 'Nothing stored here' : 'None in the home'}</div>`;
    html += '</details>';
  }
  dashList.innerHTML = html || `<div class="empty">${q ? 'No matches' : dashState.show === 'stored' ? 'Storage is empty — select furniture in the home and press Delete to store it here.' : 'Nothing here'}</div>`;
}
function placeItems(list, at) {
  if (!list.length) return;
  pushUndo();
  for (const g of list) { g.visible = true; if (at) { g.position.x = at.x; g.position.z = at.z; } }
  saveFurn(); select(list.length === 1 ? list : []);
}
function storeItems(list) {
  if (!list.length) return;
  pushUndo();
  for (const g of list) g.visible = false;
  select(fm.sel.filter(g => g.visible)); saveFurn();
}
dashEl.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.cact) {
    e.preventDefault();                       // don't fold the category
    const list = items.filter(g => catOf(g.userData.item.name).id === b.dataset.cat && (b.dataset.cact === 'place' ? !g.visible : g.visible));
    b.dataset.cact === 'place' ? placeItems(list) : storeItems(list);
  } else if (b.dataset.act) {
    const g = items[+b.dataset.i];
    if (b.dataset.act === 'remove') { pushUndo(); dropItem(g); saveFurn(); updateBar(); }
    else b.dataset.act === 'place' ? placeItems([g]) : storeItems([g]);
  } else if (b.dataset.show) { dashState.show = b.dataset.show; renderDash(); }
  else if (b.dataset.dtab) setDashTab(b.dataset.dtab);
  else if (b.id === 'dashClose') showDash(false);
  else if (b.id === 'dDefault') {         // the plan's pieces back where they started; added ones go to storage
    pushUndo();
    setState([...furnHome.map(h => [h.x, h.z, h.r, 0]), ...extras().map(g => [g.position.x, g.position.z, g.rotation.y, 1])]);
    saveFurn();
  }
  else if (b.id === 'dStoreAll') storeItems(items.filter(g => g.visible));
  else if (b.id === 'dSaveMine') {
    localStorage.setItem(MINE_KEY, JSON.stringify({ names: items.map(g => g.userData.item.name), ...snapState() }));
    b.textContent = '✓ Saved'; setTimeout(() => { b.textContent = '★ Save my layout'; }, 1400); renderDash();
  } else if (b.id === 'dLoadMine') {
    try {
      const d = JSON.parse(localStorage.getItem(MINE_KEY));
      if (fitsSaved(d, items, BASE_N)) { pushUndo(); setState({ add: [], col: {}, ...d }); saveFurn(); }
    } catch {}
  }
});
dashList.addEventListener('toggle', e => {
  const d = e.target.closest?.('.dcat'); if (!d) return;
  d.open ? dashState.closed.delete(d.dataset.cat) : dashState.closed.add(d.dataset.cat);
  localStorage.setItem('bhk-dash-closed', JSON.stringify([...dashState.closed]));
}, true);
dashFind.addEventListener('input', () => { dashState.find = dashFind.value; renderDash(); });
// drag a piece from the dashboard onto the floor
dashList.addEventListener('dragstart', e => {
  const r = e.target.closest('.row'); if (!r) return;
  e.dataTransfer.setData('text/plain', 'furn:' + r.dataset.i);
  e.dataTransfer.effectAllowed = 'move';
});
renderer.domElement.addEventListener('dragover', e => { if (fm.on) { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; } });
renderer.domElement.addEventListener('drop', e => {
  const data = e.dataTransfer.getData('text/plain') || '';
  const cm = /^cat:(\w+):(\w*)$/.exec(data);
  if (cm && CATALOG[cm[1]]) {
    e.preventDefault(); setMouse(e);
    const p = groundPt(); if (p) addFromCatalog(cm[1], cm[2] || undefined, p);
    return;
  }
  const m = /^furn:(\d+)$/.exec(data); if (!m) return;
  e.preventDefault();
  setMouse(e);
  const p = groundPt(); if (!p) return;
  const g = items[+m[1]];
  placeItems([g], { x: Math.round(p.x * 4) / 4, z: Math.round(p.z * 4) / 4 });
  select([g]);
});
document.getElementById('dashBtn').onclick = () => {
  if (!fm.on) setFurnMode(true);
  showDash(true); setDashTab('add');
  updateBar();
};
setDashTab(dashState.tab);
document.getElementById('fMeasure').classList.toggle('on', measOn);

/* ---------------- wall paint (per floor) ---------------- */
const paintSw = document.getElementById('paintSw');
function setPaint(hex, save = true) {
  paint = hex === DEFAULT_PAINT ? null : hex;
  wallMat.color.setHex(paint ?? DEFAULT_PAINT);
  if (save) saveFurn();
  renderPaint();
}
function renderPaint() {
  const cur = paint ?? DEFAULT_PAINT;
  paintSw.innerHTML = PAINTS.map(([n, c]) => `<button data-paint="${c}" title="${n}" style="background:#${c.toString(16).padStart(6, '0')}" class="${c === cur ? 'on' : ''}" aria-label="${n}"></button>`).join('');
  document.getElementById('paintName').textContent = PAINTS.find(p => p[1] === cur)?.[0] || 'Custom';
}
paintSw.addEventListener('click', e => { const b = e.target.closest('[data-paint]'); if (b) setPaint(+b.dataset.paint); });

// saved furniture for this floor: positions, added pieces, colours, wall paint
try {
  const d = JSON.parse(localStorage.getItem(FURN_KEY));
  if (d?.paint != null) setPaint(d.paint, false);
  if (fitsSaved(d, items, BASE_N)) setState(d);
  else if (d?.stored === 'all') { items.forEach(g => (g.visible = false)); saveFurn(); }   // a copied floor: furniture starts in storage
} catch (e) { console.warn('furniture restore', e); }
renderPaint();
var dashReady = true;

updateBar();

/* ---------------- plan text ---------------- */
if (PLANS[PLAN].title || LEVEL) {
  const P = PLANS[PLAN], own = PLAN === 'blank' && storedFloors;
  document.getElementById('planTitle').innerHTML = LEVEL ? `${escH(STOREYS[LEVEL].name)}<br>${escH(own ? 'Your own floor plan' : P.name)}`
    : own ? 'Your Floor Plan<br>Custom Layout' : P.title;
  document.getElementById('planSub').textContent = LEVEL ? `Floor ${LEVEL + 1} of ${STOREYS.length} · use the floor switcher at the top to change floors`
    : own ? 'Floor areas drawn with Build → Floor areas · add walls with Build → Walls & doors' : P.sub;
  const inside = unionArea(ROOMS.filter(r => r.dims && r.type !== 'balcony').map(r => r.r));
  const out = unionArea(ROOMS.filter(r => r.dims && r.type === 'balcony').map(r => r.r));
  document.getElementById('areaTable').innerHTML = (P.sba ? `<tr><td>Super Built-up (video)</td><td>${P.sba}</td></tr>` : '')
    + `<tr><td>${PLAN === 'blank' ? 'Floor area' : storedFloors ? 'Floor area' : 'Carpet area (rooms)'}</td><td>~${Math.round(inside).toLocaleString()} sq.ft</td></tr>`
    + (out ? `<tr><td>Balcony / terrace</td><td>~${Math.round(out)} sq.ft</td></tr>` : '');
}

/* ---------------- light switches (walk-through) ---------------- */
const LIGHTS_KEY = `bhk-lights-${PLAN}${SUF(LEVEL)}`;
var lightSt = {}, lightsReady = false;
try { lightSt = JSON.parse(localStorage.getItem(LIGHTS_KEY) || '{}') || {}; } catch {}
if (typeof lightSt !== 'object' || Array.isArray(lightSt)) lightSt = {};
const DEFAULT_ON = { ceiling: true, cove: false, lamp: true, pendant: true, mirror: true, wall: true };
const isOn = (id, k) => lightSt[id]?.[k] ?? (k === 'cove' ? /living|dining|drawing/.test(id) : DEFAULT_ON[k]);
function setSwitch(id, k, on) { (lightSt[id] ||= {})[k] = on; localStorage.setItem(LIGHTS_KEY, JSON.stringify(lightSt)); applyRoomLights(); renderLights(); }
// which kinds of light each room has right now (lamps etc. follow their furniture)
function kindsIn(lr) {
  const ks = new Set(lr.kinds);
  for (const f of furnFixtures) if (f.room === lr.r.id) ks.add(f.kind);
  return [...Object.keys(LIGHT_KINDS)].filter(k => ks.has(k));
}
function applyRoomLights() {
  if (!lightRooms.length) return;
  const walkOn = interior.visible, live = walkOn || sunSt.mode === 'night';
  for (const f of furnFixtures) {
    const g = f.item, r = g.visible && furn.visible ? roomAt(g.position.x, g.position.z) : null;
    f.room = r?.id;
    const on = live && f.room && isOn(f.room, f.kind);
    f.mat.emissiveIntensity = on ? 1.6 : 0;
  }
  for (const lr of lightRooms) {
    const id = lr.r.id;
    let sum = 0;
    for (const k of kindsIn(lr)) if (isOn(id, k)) sum += LIGHT_KINDS[k].w;
    lr.L.intensity = live ? lr.L.userData.on * Math.min(1.6, sum) * (walkOn ? 1 : 0.8) : 0;
    for (const k in lr.mats) for (const m of lr.mats[k]) m.color.setHex(live && isOn(id, k) ? (k === 'cove' ? 0xffd9a0 : FIX_ON) : FIX_OFF);
  }
}
const lightPanel = document.getElementById('lightPanel'), lpList = document.getElementById('lpList');
function renderLights() {
  if (mode !== 'walk') return;
  const here = roomAt(camera.position.x, camera.position.z);
  const rows = lightRooms.filter(lr => kindsIn(lr).length && lr.r.name);
  rows.sort((a, b) => (b.r === here) - (a.r === here));
  lpList.innerHTML = rows.map(lr => {
    const ks = kindsIn(lr), id = lr.r.id, any = ks.some(k => isOn(id, k));
    return `<div class="lroom ${lr.r === here ? 'here' : ''}" data-id="${id}">
      <div class="lrh"><span class="lrn">${escH(lr.r.name)}${lr.r === here ? '<small>you are here</small>' : ''}</span>
        <button class="lsw ${any ? 'on' : ''}" data-all title="All lights in this room" aria-label="All lights in this room" aria-pressed="${any}"><i></i></button></div>
      <div class="lks">${ks.map(k => `<button class="lk ${isOn(id, k) ? 'on' : ''}" data-k="${k}" title="${LIGHT_KINDS[k].name}">
        <span class="ic">${LIGHT_KINDS[k].icon}</span>${LIGHT_KINDS[k].name}</button>`).join('')}</div></div>`;
  }).join('');
  const onCount = rows.reduce((n, lr) => n + kindsIn(lr).filter(k => isOn(lr.r.id, k)).length, 0);
  document.getElementById('lpCount').textContent = `${onCount} on`;
}
function setRoomAll(id, on) {
  const lr = lightRoomById.get(id); if (!lr) return;
  for (const k of kindsIn(lr)) (lightSt[id] ||= {})[k] = on;
  localStorage.setItem(LIGHTS_KEY, JSON.stringify(lightSt)); applyRoomLights(); renderLights();
}
lpList.addEventListener('click', e => {
  const row = e.target.closest('.lroom'); if (!row) return;
  const id = row.dataset.id, b = e.target.closest('button'); if (!b) return;
  if (b.hasAttribute('data-all')) setRoomAll(id, !b.classList.contains('on'));
  else if (b.dataset.k) setSwitch(id, b.dataset.k, !isOn(id, b.dataset.k));
  b.blur();                                             // keep the arrow keys for walking
});
const allLights = on => { for (const lr of lightRooms) for (const k of kindsIn(lr)) (lightSt[lr.r.id] ||= {})[k] = on; localStorage.setItem(LIGHTS_KEY, JSON.stringify(lightSt)); applyRoomLights(); renderLights(); };
document.getElementById('lpAllOn').onclick = e => { allLights(true); e.currentTarget.blur(); };
document.getElementById('lpAllOff').onclick = e => { allLights(false); e.currentTarget.blur(); };
document.getElementById('lpMin').onclick = e => { lightPanel.classList.toggle('min'); localStorage.setItem('bhk-lights-min', lightPanel.classList.contains('min') ? '1' : ''); e.currentTarget.blur(); };
if (localStorage.getItem('bhk-lights-min')) lightPanel.classList.add('min');
// L: switch the room you're standing in
addEventListener('keydown', e => {
  if (mode !== 'walk' || typing() || e.key.toLowerCase() !== 'l' || e.metaKey || e.ctrlKey) return;
  const r = roomAt(camera.position.x, camera.position.z), lr = r && lightRoomById.get(r.id);
  if (lr) setRoomAll(r.id, !kindsIn(lr).some(k => isOn(r.id, k)));
});

/* doors: show / hide, and swing open as you walk up to them in the walk-through */
document.getElementById('tDoors').onclick = () => setShowDoors(!showDoors);
setShowDoors(showDoors);
frameCbs.push(dt => {
  if (!showDoors || !doorSwings.length) return;
  const p = camera.position, k = 1 - Math.exp(-5 * dt);
  for (const sw of doorSwings) {
    const u = sw.userData;
    const target = mode === 'walk' && Math.hypot(p.x - u.mx, p.z - u.mz) < 5 ? 1 : 0;
    let o = doorOpen.get(u.id) || 0;
    if (Math.abs(target - o) < 0.001) continue;
    o += (target - o) * k; if (Math.abs(target - o) < 0.002) o = target;
    doorOpen.set(u.id, o);
    sw.rotation.y = -u.side * o * THREE.MathUtils.degToRad(95);
  }
});

lightsReady = true;

/* ---------------- sun simulator UI ---------------- */
const sunArc = document.getElementById('sunArc'), sunDot = document.getElementById('sunDot');
const sunSlider = document.getElementById('sunSlider'), sunInfo = document.getElementById('sunInfo');
const sunChip = document.getElementById('sunchip'), sunPlayBtn = document.getElementById('sunPlay'), sunRoofBtn = document.getElementById('sunRoof');
const clock12 = a => { const m = Math.round((6 + a / 15) * 60 / 5) * 5, h = Math.floor(m / 60), mm = m % 60; return `${(h + 11) % 12 + 1}:${String(mm).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`; };
const sunPhase = a => a < 15 ? 'Sunrise' : a < 70 ? 'Morning' : a <= 110 ? 'Midday' : a <= 165 ? 'Afternoon' : 'Sunset';
function updateSunUI() {
  if (!sunArc) return;
  const m = sunSt.mode, a = sunSt.a, r = THREE.MathUtils.degToRad(m === 'night' ? 90 : a);
  sunDot.setAttribute('transform', `translate(${130 - 110 * Math.cos(r)} ${100 - 88 * Math.sin(r)})`);
  sunArc.classList.toggle('night', m === 'night'); sunArc.classList.toggle('off', m === 'studio');
  if (document.activeElement !== sunSlider) sunSlider.value = Math.round(a);
  const el = Math.round(sunElev(a)), side = a < 88 ? 'east' : a > 92 ? 'west' : '';
  sunInfo.innerHTML = m === 'studio' ? '<small>Studio lighting — pick a time of day to turn the sun on</small>'
    : m === 'night' ? '🌙 <b>Night</b> <small>· lights on inside</small>'
    : `<b>${sunPhase(a)}</b> · ${clock12(a)} <small>· sun ${el}° up${side ? ' in the ' + side : ', right overhead'}</small>`;
  sunChip.classList.toggle('show', m !== 'studio');
  sunChip.textContent = m === 'night' ? '🌙 Night' : `☀︎ ${clock12(a)}`;
  document.querySelectorAll('[data-sun]').forEach(b => {
    const v = b.dataset.sun;
    b.classList.toggle('on', v === 'studio' ? m === 'studio' : v === 'night' ? m === 'night' : m === 'day' && Math.abs(a - +v) < 0.5);
  });
  sunRoofBtn.classList.toggle('on', sunSt.roof);
  sunPlayBtn.classList.toggle('on', !!sunSt.playing);
  sunPlayBtn.textContent = sunSt.playing ? '❚❚ Pause' : '▶ Play the day';
}
function setSun(mode, a) {
  sunSt.mode = mode;
  if (a != null) sunSt.a = Math.min(180, Math.max(0, a));
  applyLight();
  if (!sunSt.playing) saveSun();
}
document.querySelectorAll('[data-sun]').forEach(b => b.addEventListener('click', () => {
  const v = b.dataset.sun; sunSt.playing = false;
  if (v === 'studio' || v === 'night') setSun(v); else setSun('day', +v);
}));
sunSlider.addEventListener('input', () => { sunSt.playing = false; setSun('day', +sunSlider.value); });
sunSlider.addEventListener('change', () => sunSlider.blur());
sunRoofBtn.onclick = () => { sunSt.roof = !sunSt.roof; if (sunSt.mode === 'studio') setSun('day'); else applyLight(); saveSun(); };
sunPlayBtn.onclick = () => {
  sunSt.playing = !sunSt.playing;
  if (sunSt.playing && (sunSt.mode !== 'day' || sunSt.a >= 179)) { sunSt.mode = 'day'; sunSt.a = 0; }
  applyLight(); saveSun();
};
sunChip.onclick = () => window.openPanelTab?.('sun');
// drag the sun along the arc
const arcAngle = e => {
  const b = sunArc.getBoundingClientRect(), x = (e.clientX - b.left) / b.width * 260, y = (e.clientY - b.top) / b.height * 118;
  return THREE.MathUtils.radToDeg(Math.atan2(Math.max(0, (100 - y) / 88), (130 - x) / 110));
};
sunArc.addEventListener('pointerdown', e => {
  sunArc.setPointerCapture(e.pointerId); sunSt.playing = false; setSun('day', arcAngle(e));
  const mv = ev => setSun('day', arcAngle(ev));
  const up = () => { sunArc.removeEventListener('pointermove', mv); sunArc.removeEventListener('pointerup', up); saveSun(); };
  sunArc.addEventListener('pointermove', mv); sunArc.addEventListener('pointerup', up);
});
let nightT = 0;
frameCbs.push(dt => {
  if (dome.visible) dome.position.copy(camera.position);
  if (!sunSt.playing) return;
  if (sunSt.mode === 'night') { nightT += dt; if (nightT > 3) { nightT = 0; sunSt.mode = 'day'; sunSt.a = 0; applyLight(); } return; }
  sunSt.a += dt * 12;                                  // a whole day in 15 seconds
  if (sunSt.a >= 180) { sunSt.a = 180; sunSt.mode = 'night'; nightT = 0; }
  applyLight();
});
addEventListener('beforeunload', () => { if (leaving) return; sunSt.playing = false; saveSun(); });
applyLight();

/* double-click a room in the 3D view to rename it */
renderer.domElement.addEventListener('dblclick', e => {
  if (fm.on || edit.editing || floorEd?.isEditing() || mode === 'walk') return;
  mouse.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(mouse, camera);
  const r = ray.intersectObjects(floorMeshes, false)[0]?.object.userData.room;
  if (!r || !r.li) return;
  window.openPanelTab?.('rooms');
  r.li.scrollIntoView({ block: 'nearest' });
  startRename(r);
});

/* ---------------- modal (names, confirmations) ---------------- */
const modalEl = document.getElementById('modal'), mInput = document.getElementById('mInput');
function ask({ title, msg = '', input = null, buttons }) {
  return new Promise(res => {
    document.getElementById('mTitle').textContent = title;
    document.getElementById('mMsg').textContent = msg;
    document.getElementById('mMsg').style.display = msg ? '' : 'none';
    mInput.style.display = input == null ? 'none' : '';
    mInput.value = input ?? '';
    const box = document.getElementById('mBtns'); box.innerHTML = '';
    const close = v => { modalEl.classList.remove('show'); removeEventListener('keydown', key, true); res(v); };
    for (const b of buttons) {
      const el = document.createElement('button'); el.textContent = b.label;
      if (b.cls) el.className = b.cls;
      el.onclick = () => { if (b.value === 'ok' && input != null && !mInput.value.trim()) { mInput.focus(); return; } close(b.value); };
      box.appendChild(el);
    }
    const key = e => {
      e.stopPropagation();                             // nothing behind the dialog (furniture, editors, walking) sees the keys
      if (e.key === 'Escape') { e.preventDefault(); close(null); }
      else if (e.key === 'Enter' && input != null) { e.preventDefault(); if (mInput.value.trim()) close('ok'); }
    };
    addEventListener('keydown', key, true);
    modalEl.onclick = e => { if (e.target === modalEl) close(null); };
    modalEl.classList.add('show');
    // a dialog with a destructive choice starts on the safe one (Cancel), so a stray Enter can't delete anything
    const safe = buttons.some(b => /danger/.test(b.cls || '')) ? [...box.children].find((el, i) => buttons[i].value == null) : null;
    setTimeout(() => (input != null ? (mInput.focus(), mInput.select()) : (safe || box.lastChild)?.focus()), 30);
  });
}

/* ---------------- saved layouts ----------------
   A layout = one plan's walls + windows, furniture arrangement and room names, with a name and a
   picture. The layout you have open saves itself as you work; opening another one swaps it in. */
const LAYOUTS_KEY = 'bhk-layouts-v1', ACTIVE_KEY = 'bhk-active-layout', DIRTY_KEY = 'bhk-dirty';
const PLAN_NAME = Object.fromEntries(Object.entries(PLANS).map(([k, P]) => [k, P.name]));
const PROJECTS_KEY = 'bhk-projects-v1', PROJ_ACTIVE = 'bhk-project-active', DEL_KEY = 'bhk-cloud-deletes';
/* Layouts and projects live in IndexedDB (the browser's big database: hundreds of MB instead of ~5 MB).
   Only the small working copy and settings stay in localStorage. One key-value store: 'layouts', 'projects'. */
const idb = (() => {
  let dbp, queue = Promise.resolve();
  const open = () => dbp ||= new Promise((res, rej) => {
    const r = indexedDB.open('bhk-home', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
  const tx = (mode, fn) => open().then(db => new Promise((res, rej) => {
    const t = db.transaction('kv', mode), req = fn(t.objectStore('kv'));
    t.oncomplete = () => res(req.result); t.onerror = t.onabort = () => rej(t.error);
  }));
  return {
    get: k => tx('readonly', st => st.get(k)),
    set(k, v) {                                         // writes run one after another, in order
      const p = queue.then(() => tx('readwrite', st => st.put(v, k)));
      queue = p.catch(e => { console.warn('Saving failed', e); saveStateEl.textContent = 'save failed!'; });
      return p;
    },
    settle: () => queue,
  };
})();
let idbOk = true;
const lsJSON = k => { try { const a = JSON.parse(localStorage.getItem(k)); return Array.isArray(a) ? a : null; } catch { return null; } };
const boot = await (async () => {
  try {
    let L = await idb.get('layouts'), P = await idb.get('projects');
    // first run: move layouts / projects that were saved in localStorage across, then free that space
    if (L === undefined) { L = lsJSON(LAYOUTS_KEY) || []; await idb.set('layouts', L); }
    if (P === undefined) { P = lsJSON(PROJECTS_KEY) || []; await idb.set('projects', P); }
    localStorage.removeItem(LAYOUTS_KEY); localStorage.removeItem(PROJECTS_KEY);
    navigator.storage?.persist?.();                    // ask the browser not to clear it when space runs low
    return { L, P };
  } catch (e) {                                        // no IndexedDB (e.g. some private windows): fall back
    console.warn('IndexedDB unavailable, using localStorage', e); idbOk = false;
    return { L: lsJSON(LAYOUTS_KEY) || [], P: lsJSON(PROJECTS_KEY) || [] };
  }
})();
const persist = (k, v) => {
  if (idbOk) return idb.set(k, v);
  try { localStorage.setItem(k === 'layouts' ? LAYOUTS_KEY : PROJECTS_KEY, JSON.stringify(v)); }
  catch (e) { saveStateEl.textContent = 'storage full!'; return Promise.reject(e); }
  return Promise.resolve();
};
const persistQuiet = (k, v) => { persist(k, v).catch(() => {}); };   // fire and forget (failures already show "save failed")
const settleSaves = () => (idbOk ? idb.settle() : Promise.resolve());
let layouts = boot.L;
function storeLayouts() { if (leaving) return false; persistQuiet('layouts', layouts); touchProject(); return true; }
let active = layouts.find(l => l.id === localStorage.getItem(ACTIVE_KEY) && l.plan === GROUND) || null;
// working-copy keys of the floors above the ground floor (…@1, …@2); lights and "my layout" stay with the project
const upperKeys = () => Object.keys(localStorage).filter(k => /^bhk-.+@\d+(-mine)?$/.test(k));
const storeysOk = st => { try { return Array.isArray(JSON.parse(st)); } catch { return false; } };
const workData = () => {
  const K = KEYS[GROUND], st = localStorage.getItem('bhk-storeys');
  const keys = {}; for (const k of upperKeys().sort()) if (!/^bhk-lights-|-mine$/.test(k)) keys[k] = localStorage.getItem(k);
  return { walls: localStorage.getItem(K.walls), furn: localStorage.getItem(K.furn), names: localStorage.getItem(K.names), floors: localStorage.getItem(K.floors),
    up: st && (Object.keys(keys).length || storeysOk(st)) ? JSON.stringify({ storeys: st, keys }) : null };
};
// the last autosave may not have reached the database before the page closed: catch up now
if (active && Object.entries(workData()).some(([k, v]) => (active[k] ?? null) !== v)) { Object.assign(active, workData(), { updated: Date.now() }); queueMicrotask(storeLayouts); }
const workSig = () => { const d = workData(); return [d.walls, d.furn, d.names, d.floors, d.up].join('\u0001'); };
let lastSig = workSig(), lastThumb = 0, savedAt = active ? Date.now() : 0;
// project-level settings that don't belong to a layout; checked by flush()
const projSig = () => [ACTIVE_KEY, 'bhk-plan', 'bhk-doors', 'bhk-show-above', SUN_KEY, ...Object.keys(PLANS).map(p => `bhk-lights-${p}`)]
  .map(k => localStorage.getItem(k)).join('\u0001');
let lastProjSig = projSig();
const curNameEl = document.getElementById('curName'), saveStateEl = document.getElementById('saveState'), lyList = document.getElementById('lyList');

const thumbCam = new THREE.PerspectiveCamera(34, 1, 1, 800);
function captureThumb() {
  try {
    const cv = renderer.domElement, W = cv.width, H = cv.height;
    const cw = Math.min(W, H * 1.5), ch = cw / 1.5, dist = 95;
    const span = Math.max((BBOX[2] - BBOX[0]) / 1.5, BBOX[3] - BBOX[1]) + 5;
    thumbCam.aspect = W / H;
    thumbCam.fov = 2 * THREE.MathUtils.radToDeg(Math.atan(span * H / ch / 2 / dist));
    thumbCam.updateProjectionMatrix();
    thumbCam.position.set(CENTER.x, dist, CENTER.z + 0.01); thumbCam.lookAt(CENTER);
    const iv = interior.visible, hidden = [hovBox, ...selVis.flatMap(v => [v.box, v.pad])].filter(o => o.visible);
    interior.visible = false; hidden.forEach(o => (o.visible = false));
    if (dome.visible) dome.position.copy(thumbCam.position);
    renderer.render(scene, thumbCam);
    const c = document.createElement('canvas'); c.width = 240; c.height = 160;
    c.getContext('2d').drawImage(cv, (W - cw) / 2, (H - ch) / 2, cw, ch, 0, 0, 240, 160);
    interior.visible = iv; hidden.forEach(o => (o.visible = true));
    if (dome.visible) dome.position.copy(camera.position);
    renderer.render(scene, camera);
    return c.toDataURL('image/jpeg', 0.75);
  } catch (e) { console.warn('thumbnail failed', e); return null; }
}
const ago = t => {
  const s = (Date.now() - t) / 1000;
  return s < 45 ? 'just now' : s < 3600 ? `${Math.round(s / 60)} min ago` : s < 86400 ? `${Math.round(s / 3600)} h ago`
    : new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
};
// only our own JPEG / PNG thumbnails go into a style attribute (anything else could break out of it)
const safeThumb = t => (typeof t === 'string' && /^data:image\/(jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(t) ? t : null);
var renderLayouts = function () {
  const dirty = !active && localStorage.getItem(DIRTY_KEY) === GROUND;
  curNameEl.textContent = active ? active.name : PLAN_NAME[GROUND];
  document.querySelector('#layoutChip .lk').textContent = project ? project.name : 'Untitled project';
  saveStateEl.textContent = active ? (savedAt ? 'Saved' : '') : dirty ? 'Unsaved' : '';
  saveStateEl.title = active ? 'Every change saves itself into this layout' : dirty ? 'Not in a saved layout yet: use Layouts → Save a copy' : '';
  saveStateEl.classList.toggle('dirty', !active && dirty);
  const list = [...layouts].sort((a, b) => b.updated - a.updated);
  lyList.innerHTML = list.length ? list.map(l => `
    <div class="ly ${l === active ? 'cur' : ''}" data-id="${escH(l.id)}" title="${l === active ? 'Open now' : 'Click to open'}">
      <div class="th" style="${safeThumb(l.thumb) ? `background-image:url(${safeThumb(l.thumb)})` : ''}">${safeThumb(l.thumb) ? '' : '⌂'}</div>
      <div class="meta"><span class="nm">${escH(l.name)}</span>
        <span class="sm">${l === active ? '<span class="tag">● open now</span> · ' : ''}${escH(PLAN_NAME[l.plan] || l.plan)}</span>
        <span class="sm">saved ${ago(l.updated)}</span>
        <span class="acts"><button data-a="rename">Rename</button><button data-a="dup" title="Make a copy">Copy</button><button data-a="del" class="danger">Delete</button></span>
      </div>
    </div>`).join('') : '<div class="lyempty">No saved layouts yet.<br>Use <b>Save a copy</b> to keep what you have, or <b>New layout</b> to start fresh.</div>';
};
function flush() {                                       // write the working copy into the open layout
  if (leaving) return false;
  const ps = projSig();
  if (ps !== lastProjSig) { lastProjSig = ps; touchProject(); }     // floors, lights, sun, doors: the project changed too
  const sig = workSig();
  if (sig === lastSig) return false;
  lastSig = sig;
  if (active) {
    Object.assign(active, workData(), { updated: Date.now() });
    if (Date.now() - lastThumb > 4000) { active.thumb = captureThumb() || active.thumb; lastThumb = Date.now(); }
    storeLayouts(); savedAt = Date.now();
  } else { localStorage.setItem(DIRTY_KEY, GROUND); touchProject(); }   // work outside a saved layout still belongs to the project
  renderLayouts();
  return true;
}
setInterval(flush, 1200);
setInterval(() => { if (document.querySelector('.pane.on')?.dataset.pane === 'layouts') renderLayouts(); }, 30000);
const newId = () => 'L' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const nextName = () => { let n = layouts.length + 1; while (layouts.some(l => l.name === `Layout ${n}`)) n++; return `Layout ${n}`; };
async function saveAsNew() {
  const v = await ask({ title: 'Save as a new layout', msg: 'Give this layout a name. It keeps your walls, windows, furniture and room names.', input: active ? `${active.name} copy` : nextName(),
    buttons: [{ label: 'Cancel', value: null }, { label: 'Save', value: 'ok', cls: 'on' }] });
  if (v !== 'ok') return false;
  flush();
  const now = Date.now();
  active = { id: newId(), name: mInput.value.trim().slice(0, 60), plan: GROUND, ...workData(), thumb: captureThumb(), created: now, updated: now };
  layouts.push(active);
  storeLayouts();
  localStorage.setItem(ACTIVE_KEY, active.id); localStorage.removeItem(DIRTY_KEY);
  lastSig = workSig(); savedAt = now; lastThumb = now;
  renderLayouts();
  return true;
}
// before leaving unsaved work behind, offer to save it
async function guardUnsaved() {
  flush();
  if (active || localStorage.getItem(DIRTY_KEY) !== GROUND) return true;
  const v = await ask({ title: 'Save your changes first?', msg: 'What you have now is not in a saved layout yet. Opening another layout will replace it.',
    buttons: [{ label: 'Cancel', value: null }, { label: 'Discard changes', value: 'discard', cls: 'danger' }, { label: 'Save as layout…', value: 'save', cls: 'on' }] });
  if (v === 'save') return saveAsNew();
  if (v === 'discard') { localStorage.removeItem(DIRTY_KEY); return true; }
  return false;
}
function loadLayout(l) {
  const K = KEYS[l.plan];
  for (const k of ['walls', 'furn', 'names', 'floors']) { if (l[k] == null) localStorage.removeItem(K[k]); else localStorage.setItem(K[k], l[k]); }
  for (const k of upperKeys()) if (!/^bhk-lights-|-mine$/.test(k)) localStorage.removeItem(k);
  localStorage.removeItem('bhk-storeys'); localStorage.setItem('bhk-level', '0');
  try {
    if (l.up) {
      const u = JSON.parse(l.up);
      if (typeof u.storeys === 'string' && storeysOk(u.storeys)) localStorage.setItem('bhk-storeys', u.storeys);
      for (const [k, v] of Object.entries(u.keys || {})) if (/^bhk-.+@\d+/.test(k) && typeof v === 'string') localStorage.setItem(k, v);
    }
  } catch {}
  localStorage.setItem('bhk-plan', l.plan); localStorage.setItem(ACTIVE_KEY, l.id);
  localStorage.removeItem(DIRTY_KEY);
  sunSt.playing = false; saveSun();
  leaving = true;
  settleSaves().then(() => location.reload());       // let pending database writes finish first
}
async function openLayout(l) {
  if (l === active) return;
  if (!(await guardUnsaved())) return;
  loadLayout(l);
}
lyList.addEventListener('click', async e => {
  const card = e.target.closest('.ly'); if (!card) return;
  const l = layouts.find(x => x.id === card.dataset.id); if (!l) return;
  const a = e.target.closest('[data-a]')?.dataset.a;
  if (a === 'rename') {
    const v = await ask({ title: 'Rename layout', input: l.name, buttons: [{ label: 'Cancel', value: null }, { label: 'Rename', value: 'ok', cls: 'on' }] });
    if (v === 'ok') { l.name = mInput.value.trim().slice(0, 60); storeLayouts(); renderLayouts(); }
  } else if (a === 'dup') {
    if (l === active) flush();
    const now = Date.now();
    layouts.push({ ...l, id: newId(), name: `${l.name} copy`, created: now, updated: now });
    storeLayouts(); renderLayouts();
  } else if (a === 'del') {
    const v = await ask({ title: `Delete “${l.name}”?`, msg: l === active ? 'This is the layout you have open. What you see stays on screen as unsaved work, but the saved layout is gone for good.' : 'This can’t be undone.',
      buttons: [{ label: 'Cancel', value: null }, { label: 'Delete', value: 'del', cls: 'danger' }] });
    if (v !== 'del') return;
    layouts = layouts.filter(x => x !== l);
    if (l === active) { active = null; localStorage.removeItem(ACTIVE_KEY); localStorage.setItem(DIRTY_KEY, GROUND); }
    storeLayouts(); renderLayouts();
  } else openLayout(l);
});
document.getElementById('lySave').onclick = saveAsNew;
/* starter gallery: a little floor-plan sketch of each ready-made plan */
function planSketch(P) {
  const rs = P.rooms.filter(r => r.type !== 'duct');
  const bb = rs.reduce((b, r) => [Math.min(b[0], r.r[0]), Math.min(b[1], r.r[1]), Math.max(b[2], r.r[2]), Math.max(b[3], r.r[3])], [1e9, 1e9, -1e9, -1e9]);
  const pad = 2, w = bb[2] - bb[0] + pad * 2, h = bb[3] - bb[1] + pad * 2;
  const fill = r => r.type === 'balcony' ? '#6b5442' : r.floor === 'bath' ? '#5d6564' : r.floor === 'kitchen' ? '#bdb6aa' : r.floor === 'carpet' ? '#5a3440' : r.floor === 'wood' ? '#a77c52' : '#d9d1c3';
  return `<svg viewBox="${bb[0] - pad} ${bb[1] - pad} ${w} ${h}" preserveAspectRatio="xMidYMid meet">${rs.map(r =>
    `<rect x="${r.r[0]}" y="${r.r[1]}" width="${r.r[2] - r.r[0]}" height="${r.r[3] - r.r[1]}" fill="${fill(r)}" stroke="#2a211b" stroke-width="${r.type === 'balcony' ? 0.3 : 0.6}"/>`).join('')}</svg>`;
}
function renderStarters() {
  const el = document.getElementById('starters'); if (!el) return;
  el.innerHTML = STARTERS.map(id => {
    const P = PLANS[id], rooms = P.rooms.filter(r => r.name && r.type !== 'duct' && r.type !== 'balcony' && r.type !== 'hall').length;
    const area = P.area || Math.round(P.rooms.filter(r => r.dims && r.type !== 'balcony').reduce((a, r) => a + r.area, 0) / 10) * 10;
    return `<button class="st${id === GROUND ? ' cur' : ''}" data-plan="${id}" title="Start a new layout from ${escH(P.name)}">${planSketch(P)}
      <span class="nm">${escH(P.name)}</span><span class="sm">${id === 'blank' ? 'no walls · ' : rooms + ' rooms · '}~${area.toLocaleString()} sq.ft</span></button>`;
  }).join('');
}
renderStarters();
document.getElementById('dStarters')?.addEventListener('click', () => window.openGallery?.(true));
document.getElementById('galleryCopy')?.addEventListener('click', () => { window.openGallery?.(false); saveAsNew(); });
document.getElementById('starters').addEventListener('click', async e => {
  const b = e.target.closest('.st'); if (!b) return;
  const plan = b.dataset.plan;
  window.openGallery?.(false);
  const v = await ask({ title: `New layout: ${PLAN_NAME[plan]}`, msg: plan === 'blank' ? 'An empty 800 sq ft floor with no walls or furniture. Name it:' : 'Starts with this plan\'s walls, furniture and room names; change anything afterwards. Name it:', input: PLAN_NAME[plan],
    buttons: [{ label: 'Cancel', value: null }, { label: 'Create', value: 'ok', cls: 'on' }] });
  if (v !== 'ok') return;
  const name = mInput.value.trim().slice(0, 60);
  if (!(await guardUnsaved())) return;
  const now = Date.now();
  const l = { id: newId(), name, plan, walls: null, furn: null, names: null, floors: null, thumb: null, created: now, updated: now };
  layouts.push(l); storeLayouts();
  loadLayout(l);
});
addEventListener('beforeunload', () => { if (!leaving) flush(); });
renderLayouts();
if (active && !active.thumb) setTimeout(() => { if (leaving) return; active.thumb = captureThumb(); lastThumb = Date.now(); storeLayouts(); renderLayouts(); }, 1500);

/* ---------------- projects ----------------
   A project = a set of saved layouts plus its working copies, room names, light switches and sun / door
   settings. The open project lives in the normal browser keys (so it is always saved as you work);
   the other projects are packed away in `bhk-projects-v1` until you open them. */
const WORK_KEYS = () => Object.values(KEYS).flatMap(k => [k.walls, k.furn, k.names, k.floors, k.furn + '-mine']);
const PROJECT_KEYS = () => [LAYOUTS_KEY, ACTIVE_KEY, DIRTY_KEY, 'bhk-plan', SUN_KEY, 'bhk-doors', 'bhk-storeys', 'bhk-level', 'bhk-show-above',
  ...Object.keys(PLANS).map(p => `bhk-lights-${p}`), ...WORK_KEYS(), ...upperKeys()];
var projects = boot.P;
var project = projects.find(p => p.id === localStorage.getItem(PROJ_ACTIVE)) || null;
const pjList = document.getElementById('pjList');
function storeProjects() { if (leaving) return false; persistQuiet('projects', projects); scheduleSync(); return true; }
// a change time that always moves forward, even if this computer's clock is behind the one that last synced
const bump = p => (p.updated = Math.max(Date.now(), (p.syncedAt || 0) + 1, (p.updated || 0) + 1));
function touchProject() {                               // keep the open project's card up to date
  if (!project || leaving) return;
  const newest = [...layouts].sort((a, b) => b.updated - a.updated)[0];
  bump(project); project.count = layouts.length; project.thumb = newest?.thumb || project.thumb || null;
  storeProjects();
}
const captureProject = () => {
  const d = {}; for (const k of PROJECT_KEYS()) { const v = localStorage.getItem(k); if (v != null) d[k] = v; }
  d[LAYOUTS_KEY] = JSON.stringify(layouts);            // the layouts themselves come from the database
  return d;
};
const clearProject = () => PROJECT_KEYS().forEach(k => localStorage.removeItem(k));
const hasWork = () => layouts.length > 0 || [...WORK_KEYS(), ...upperKeys(), 'bhk-storeys'].some(k => localStorage.getItem(k) != null) || !!localStorage.getItem(DIRTY_KEY);
let usageTxt = '';
const refreshUsage = () => navigator.storage?.estimate?.().then(e => { usageTxt = `${(e.usage / 1048576).toFixed(1)} MB used of ${e.quota > 1e10 ? Math.round(e.quota / 1073741824) + ' GB' : Math.round(e.quota / 1048576) + ' MB'} available`; const el = document.getElementById('pjUsage'); if (el) el.textContent = (idbOk ? '' : '⚠ limited storage mode · ') + usageTxt; });
function renderProjects() {
  refreshUsage();
  document.getElementById('projName').textContent = project ? project.name : 'Untitled project';
  document.getElementById('projState').textContent = project ? '✓ saved' : hasWork() ? '● not saved' : '';
  document.getElementById('projState').classList.toggle('dirty', !project && hasWork());
  document.getElementById('pjSave').textContent = project ? 'Rename…' : 'Save project…';
  document.getElementById('pjCount').textContent = projects.filter(p => p === project || mine(p)).length;
  const list = [...projects].filter(p => p === project || mine(p)).sort((a, b) => b.updated - a.updated);
  pjList.innerHTML = list.length ? list.map(p => `
    <div class="ly pj ${p === project ? 'cur' : ''}" data-id="${escH(p.id)}" title="${p === project ? 'Open now' : 'Click to open'}">
      <div class="th" style="${safeThumb(p.thumb) ? `background-image:url(${safeThumb(p.thumb)})` : ''}">${safeThumb(p.thumb) ? '' : '🗂'}</div>
      <div class="meta"><span class="nm">${escH(p.name)}</span>
        <span class="sm">${p === project ? '<span class="tag">● open now</span> · ' : ''}${+p.count || 0} layout${+p.count === 1 ? '' : 's'}</span>
        <span class="sm">saved ${ago(p.updated)}</span>
        <span class="acts"><button data-a="rename">Rename</button><button data-a="dup" title="Make a copy">Copy</button><button data-a="del" class="danger">Delete</button></span>
      </div>
    </div>`).join('') : '<div class="lyempty">No other projects yet.</div>';
}
async function nameProject(title, msg, value, ok) {
  const v = await ask({ title, msg, input: value, buttons: [{ label: 'Cancel', value: null }, { label: ok, value: 'ok', cls: 'on' }] });
  return v === 'ok' ? mInput.value.trim().slice(0, 60) : null;
}
const newPid = () => 'P' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
// projects of the person signed in (or of nobody yet); someone else's synced projects on a shared computer stay out of view
const mine = p => !p.owner || !cloudUser || p.owner === cloudUser.id;
const nextProjName = () => { let n = projects.length + 1; while (projects.some(p => p.name === `Project ${n}`)) n++; return `Project ${n}`; };
async function saveProject() {
  if (project) {                                         // already saved: rename it
    const n = await nameProject('Rename project', '', project.name, 'Rename');
    if (n) { project.name = n; bump(project); storeProjects(); renderProjects(); renderLayouts(); }
    return !!n;
  }
  const n = await nameProject('Save this project', 'Keeps all its layouts, room names, light switches and settings together under one name.', nextProjName(), 'Save');
  if (!n) return false;
  flush();
  const now = Date.now();
  project = { id: newPid(), name: n, created: now, updated: now, count: 0, thumb: null, data: null, owner: cloudUser?.id || null };
  projects.push(project); touchProject();
  localStorage.setItem(PROJ_ACTIVE, project.id);
  renderProjects(); renderLayouts();
  return true;
}
// leaving an unsaved project behind? offer to save it
async function guardProject(what) {
  flush();
  if (project || !hasWork()) return true;
  const v = await ask({ title: 'Save this project first?', msg: `Your current work isn't saved as a project yet. ${what} will clear it.`,
    buttons: [{ label: 'Cancel', value: null }, { label: 'Discard it', value: 'discard', cls: 'danger' }, { label: 'Save project…', value: 'save', cls: 'on' }] });
  if (v === 'save') return saveProject();
  return v === 'discard';
}
// keys a project may bring back with it: its own working copy and settings, never sign-in or sync bookkeeping
const restorable = k => typeof k === 'string' && /^bhk-/.test(k) && ![PROJ_ACTIVE, DEL_KEY, 'bhk-ui-v1', 'bhk-tab'].includes(k);
async function switchTo(p) {                              // pack the open project away and unpack p (or start blank)
  if (leaving) return;
  sunSt.playing = false;
  const out = project && project !== p ? project : null;
  if (out) out.data = captureProject();
  try { await persist('projects', projects); }          // the packed copy must be stored before the working copy goes
  catch (e) {
    if (out) out.data = null;
    await ask({ title: 'Couldn’t save your work', msg: 'This browser is out of storage space, so the project wasn’t switched. Free some space (delete old projects or layouts) and try again.', buttons: [{ label: 'OK', value: null, cls: 'on' }] });
    return;
  }
  leaving = true;
  clearProject();
  let next = [];
  if (p) {
    for (const [k, v] of Object.entries(p.data || {})) {
      if (k === LAYOUTS_KEY) { try { next = JSON.parse(v) || []; } catch {} } else if (restorable(k) && typeof v === 'string') localStorage.setItem(k, v);
    }
    p.data = null; localStorage.setItem(PROJ_ACTIVE, p.id);
  } else localStorage.removeItem(PROJ_ACTIVE);
  await Promise.allSettled([persist('layouts', next), persist('projects', projects)]);
  location.reload();
}
async function openProject(p) {
  if (p === project) return;
  if (!(await guardProject('Opening another project'))) return;
  flush(); touchProject();
  switchTo(p);
}
async function newProject() {
  const n = await nameProject('Start a new project', 'Starts on an empty 800 sq ft floor. Draw your own walls, or pick a starter layout (Studio, 1 BHK, 2 BHK, 3 BHK…) from the Projects tab. Name it:', nextProjName(), 'Create');
  if (!n || !(await guardProject('Starting a new project'))) return;
  flush(); touchProject();
  const now = Date.now();
  // a new project starts on a bare 800 sq ft floor; pick a starter layout from the Projects tab
  const p = { id: newPid(), name: n, created: now, updated: now, count: 0, thumb: null, data: { 'bhk-plan': 'blank' }, owner: cloudUser?.id || null };
  projects.push(p);
  switchTo(p);
}
pjList.addEventListener('click', async e => {
  const card = e.target.closest('.pj'); if (!card) return;
  const p = projects.find(x => x.id === card.dataset.id); if (!p) return;
  const a = e.target.closest('[data-a]')?.dataset.a;
  if (a === 'rename') {
    const n = await nameProject('Rename project', '', p.name, 'Rename');
    if (n) { p.name = n; bump(p); storeProjects(); renderProjects(); renderLayouts(); }
  } else if (a === 'dup') {
    if (p === project) { flush(); touchProject(); }
    const now = Date.now();
    projects.push({ ...p, id: newPid(), name: `${p.name} copy`, created: now, updated: now, syncedAt: 0, owner: cloudUser?.id || null,
      data: p === project ? captureProject() : { ...(p.data || {}) } });
    storeProjects(); renderProjects();
  } else if (a === 'del') {
    const v = await ask({ title: `Delete project “${p.name}”?`,
      msg: `This deletes the project and its ${p.count || 0} saved layout${p.count === 1 ? '' : 's'} for good. It can't be undone.` + (p === project ? ' You will be taken to your most recent other project.' : ''),
      buttons: [{ label: 'Cancel', value: null }, { label: 'Delete project', value: 'del', cls: 'danger' }] });
    if (v !== 'del') return;
    projects = projects.filter(x => x !== p);
    cloudForget(p);
    if (p !== project) { storeProjects(); renderProjects(); return; }
    project = null;                                      // deleting the open one: nothing to pack away
    switchTo([...projects].sort((a, b) => b.updated - a.updated)[0] || null);
  } else openProject(p);
});
document.getElementById('pjSave').onclick = saveProject;
document.getElementById('pjNew').onclick = newProject;
setInterval(() => { if (document.querySelector('.pane.on')?.dataset.pane === 'layouts') renderProjects(); }, 30000);
{ const rl = renderLayouts; renderLayouts = function () { rl(); renderProjects(); }; }
renderLayouts();

/* ---------------- one tab at a time ----------------
   Two tabs on the same projects would save over each other (each keeps its own copy of the lists).
   The tab opened last takes over; older tabs stop saving and show a notice with a way back. */
const TAB_KEY = 'bhk-tab', TAB_ID = Math.random().toString(36).slice(2);
function pauseTab() {
  if (document.getElementById('tabPause')) return;
  leaving = true; clearTimeout(syncTimer);
  if (mode === 'walk') walk.keys.clear();
  const el = document.createElement('div'); el.id = 'tabPause'; el.setAttribute('role', 'alertdialog'); el.setAttribute('aria-modal', 'true');
  el.innerHTML = `<div class="tp"><b>Home Planner is open in another tab</b>
    <p>To keep your work safe, only one tab can make changes at a time. Your work is saved in the other tab.</p>
    <button class="on">Use it here instead</button></div>`;
  el.querySelector('button').onclick = () => location.reload();
  document.body.appendChild(el);
  addEventListener('keydown', e => { if (!e.target.closest?.('#tabPause')) { e.stopPropagation(); e.preventDefault(); } }, true);
  setTimeout(() => el.querySelector('button').focus(), 0);
}
addEventListener('storage', e => { if (e.key === TAB_KEY && e.newValue && !e.newValue.startsWith(TAB_ID)) pauseTab(); });
try { localStorage.setItem(TAB_KEY, `${TAB_ID}:${Date.now()}`); } catch {}

/* ---------------- cloud: sign in and sync projects (Supabase) ----------------
   Signed in, every saved project is uploaded to your account and downloaded on any other browser or
   computer where you sign in. The copy on this device (IndexedDB) keeps working offline; the newest
   change wins. Untitled (unsaved) projects stay on this device. Setup: cloud-config.js + supabase-setup.sql. */
const cfg = await import('./cloud-config.js').catch(() => ({}));
const cloudOn = !!(cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY);
const cloudEl = document.getElementById('cloud');
var sb = null, cloudUser = null, syncTimer = 0, syncing = false, syncAgain = false, lastSync = 0, cloudMsg = '', otpEmail = '', pulledFor = null;
// deletes waiting to reach the cloud: [{ id, owner }] (owner = the account it belonged to, null = never synced)
const pendingDels = () => {
  try { const a = JSON.parse(localStorage.getItem(DEL_KEY) || '[]'); return Array.isArray(a) ? a.map(d => (typeof d === 'string' ? { id: d, owner: null } : d)).filter(d => d?.id) : []; }
  catch { return []; }
};
function cloudForget(p) {
  const d = pendingDels().filter(x => x.id !== p.id); d.push({ id: p.id, owner: p.owner || cloudUser?.id || null });
  localStorage.setItem(DEL_KEY, JSON.stringify(d)); scheduleSync();
}
function scheduleSync(ms = 3000) {
  if (!cloudUser || leaving) return;
  clearTimeout(syncTimer); syncTimer = setTimeout(() => pushAll(), ms);
}
const chunks = (a, n) => { const out = []; for (let i = 0; i < a.length; i += n) out.push(a.slice(i, i + n)); return out; };
// one sync at a time; a request that arrives meanwhile runs once the current one is done
function syncDone() {
  syncing = false; renderCloud(); renderProjects();
  if (syncAgain && !leaving) { syncAgain = false; scheduleSync(500); }
}
const toastEl = document.getElementById('toast');
function toast(t) { toastEl.textContent = t; toastEl.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => toastEl.classList.remove('show'), 4000); }
async function pushAll() {
  if (!sb || !cloudUser || leaving) return;
  if (syncing) { syncAgain = true; return; }
  syncing = true; renderCloud();
  const uid = cloudUser.id;
  try {
    if (project) flush();
    // only this account's projects (or ones nobody has synced yet); a packed project must have its data
    const dirty = projects.filter(p => mine(p) && (!p.syncedAt || p.syncedAt < (p.updated || 0)) && (p === project || p.data));
    const dels = pendingDels().filter(d => !d.owner || d.owner === uid);
    const rows = dirty.map(p => ({ p, ver: p.updated || Date.now(), row: { user_id: uid, id: p.id, name: p.name, updated: p.updated || Date.now(), deleted: false,
      data: { created: p.created, count: p.count || 0, thumb: safeThumb(p.thumb), store: p === project ? captureProject() : p.data } } }));
    for (const part of chunks(rows, 5)) {             // a few at a time: one huge project can't block the rest
      const { error } = await sb.from('projects').upsert(part.map(r => r.row), { onConflict: 'user_id,id' });
      if (error) throw error;
      for (const r of part) { r.p.syncedAt = r.ver; r.p.owner = uid; }   // the version that was sent, not any edit made since
    }
    if (dels.length) {
      const { error } = await sb.from('projects').upsert(dels.map(d => ({ user_id: uid, id: d.id, name: '', updated: Date.now(), deleted: true, data: null })), { onConflict: 'user_id,id' });
      if (error) throw error;
      const sent = new Set(dels.map(d => d.id));       // keep deletes made while this was uploading
      localStorage.setItem(DEL_KEY, JSON.stringify(pendingDels().filter(d => !sent.has(d.id))));
    }
    if (rows.length) persistQuiet('projects', projects);
    lastSync = Date.now(); cloudMsg = '';
  } catch (e) { console.warn('cloud sync failed', e); cloudMsg = `Sync failed: ${e.message || e}`; }
  syncDone();
}
const TOMB_DAYS = 90;
async function pullAll() {
  if (!sb || !cloudUser || leaving) return;
  if (syncing) { syncAgain = true; return; }
  syncing = true; renderCloud();
  const uid = cloudUser.id;
  let next = null;
  try {
    const rows = [];
    for (let from = 0; ; from += 1000) {               // the API returns at most 1000 rows per request
      const { data, error } = await sb.from('projects').select('id,name,updated,deleted').order('id').range(from, from + 999);
      if (error) throw error;
      rows.push(...data);
      if (data.length < 1000) break;
    }
    const local = new Map(projects.map(p => [p.id, p]));
    const gonePending = new Set(pendingDels().map(d => d.id));   // deleted here, not uploaded yet: don't bring it back
    const want = rows.filter(r => !r.deleted && !gonePending.has(r.id) && (!local.has(r.id) || r.updated > (local.get(r.id).updated || 0)));
    let changed = false, openNewer = null, openGone = false;
    for (const ids of chunks(want.map(r => r.id), 50)) {
      const { data: full, error: e2 } = await sb.from('projects').select('*').in('id', ids);
      if (e2) throw e2;
      for (const r of full) {
        const loc = local.get(r.id);
        if (loc && (loc.updated || 0) >= r.updated) continue;   // edited here while this was downloading
        const rec = { id: r.id, name: String(r.name || 'Project'), created: r.data?.created || r.updated, updated: r.updated, count: +r.data?.count || 0,
          thumb: safeThumb(r.data?.thumb), data: r.data?.store && typeof r.data.store === 'object' ? r.data.store : {}, syncedAt: r.updated, owner: uid };
        if (!loc) projects.push(rec);
        else if (loc === project) openNewer = rec;      // changed on another device: offer it below
        else Object.assign(loc, rec);
        changed = true;
      }
    }
    // gone from the cloud: deleted on another device (marker still there), or deleted so long ago that the marker
    // was cleared, if this device hasn't changed the project since it last synced it
    const inCloud = new Set(rows.map(r => r.id));
    const gone = new Set([
      ...rows.filter(r => r.deleted && local.has(r.id) && (local.get(r.id).updated || 0) <= r.updated).map(r => local.get(r.id)),
      ...projects.filter(p => p.owner === uid && p.syncedAt && !inCloud.has(p.id) && !gonePending.has(p.id) && (p.updated || 0) <= p.syncedAt),
    ]);
    for (const loc of gone) {
      if (loc.owner && loc.owner !== uid) continue;
      if (loc === project) openGone = true; else projects = projects.filter(x => x !== loc);
      changed = true;
    }
    if (changed) { persistQuiet('projects', projects); renderProjects(); }
    // clear delete markers older than TOMB_DAYS: every device that synced since then has already removed the project
    const cutoff = Date.now() - TOMB_DAYS * 864e5;
    if (rows.some(r => r.deleted && r.updated < cutoff)) {
      const { error: e3 } = await sb.from('projects').delete().eq('user_id', uid).eq('deleted', true).lt('updated', cutoff);
      if (e3) console.warn('clearing old delete markers failed', e3);
    }
    lastSync = Date.now(); cloudMsg = '';
    next = { openNewer, openGone, changed };
  } catch (e) { console.warn('cloud pull failed', e); cloudMsg = `Sync failed: ${e.message || e}`; }
  syncing = false; renderCloud();
  if (!next) return syncDone();
  if (next.openNewer && project) {                     // the open project changed on another device
    const p = project, rec = next.openNewer;
    const unsynced = !p.syncedAt || p.syncedAt < (p.updated || 0);
    const v = unsynced ? await ask({ title: `“${p.name}” changed on another device`,
      msg: 'You also have changes here that haven’t been uploaded yet. Load the other device’s version (your changes here are replaced), or keep yours (they replace the other version).',
      buttons: [{ label: 'Keep mine', value: 'mine' }, { label: 'Load the other version', value: 'load', cls: 'on' }] }) : 'load';
    if (v === 'load' && project === p && !leaving) {
      toast(`Loading the latest “${p.name}”…`);
      project = null; Object.assign(p, rec);
      return switchTo(p);
    }
    bump(p); storeProjects();                          // keep mine: it becomes the newest copy and uploads
  }
  if (next.openGone && project && !leaving) {
    const gone = project;
    const v = await ask({ title: `“${gone.name}” was deleted on another device`, msg: 'Keep a copy on this device as a new project, or let it go?',
      buttons: [{ label: 'Keep a copy', value: 'keep' }, { label: 'Let it go', value: 'go', cls: 'danger' }] });
    if (v === 'go' && project === gone) {
      project = null; projects = projects.filter(x => x !== gone);
      return switchTo([...projects].filter(mine).sort((a, b) => b.updated - a.updated)[0] || null);
    }
    if (project === gone) { gone.id = newPid(); gone.syncedAt = 0; gone.owner = uid; localStorage.setItem(PROJ_ACTIVE, gone.id); bump(gone); storeProjects(); }
  }
  syncDone();
  await pushAll();                                     // upload anything only this device has
  if (next.changed) toast('Your projects are synced');
}
const waitSync = async () => { for (let i = 0; syncing && i < 100; i++) await new Promise(r => setTimeout(r, 100)); };
let authMode = 'in', draftEmail = '', noAccount = false;
const USER_ICON = '<svg class="ic" viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>';
// the button at the top right: "Sign in", or your initial with a sync dot once you're signed in
function renderAcct() {
  const b = document.getElementById('acctBtn'); if (!b) return;
  b.hidden = !cloudOn;
  if (cloudUser) {
    const e = cloudUser.email || '?';
    b.classList.add('in');
    b.innerHTML = `<span class="av">${escH(e[0].toUpperCase())}</span><span class="dot ${syncing ? 'busy' : cloudMsg ? 'bad' : ''}"></span>`;
    b.title = `Signed in as ${e}${syncing ? ' · syncing…' : cloudMsg ? ' · sync problem' : ''}`;
  } else {
    b.classList.remove('in');
    b.innerHTML = `${USER_ICON}<span>Sign in</span>`;
    b.title = 'Sign in or create an account to sync your projects';
  }
  b.setAttribute('aria-label', b.title);
}
function renderCloud() {
  renderAcct();
  if (!cloudEl) return;
  if (!cloudOn) {
    cloudEl.innerHTML = `<div class="ch">Cloud sync</div><div class="cn">Sign-in turns on once the Supabase project is connected (cloud-config.js).</div>`;
    return;
  }
  const msg = cloudMsg ? `<div class="msg">${escH(cloudMsg)}${noAccount ? ' <button class="link" data-c="mode-up">Create an account</button>' : ''}</div>` : '';
  if (cloudUser) {
    const e = cloudUser.email || '';
    const st = syncing ? 'Syncing…' : cloudMsg ? '⚠ Sync problem' : lastSync ? `✓ Synced ${ago(lastSync)}` : 'Signed in';
    cloudEl.innerHTML = `<div class="me"><span class="av">${escH((e[0] || '?').toUpperCase())}</span>
        <div><b>${escH(e)}</b><small class="${cloudMsg ? 'bad' : ''}">${escH(st)}</small></div></div>
      <div class="cn">${project ? `“${escH(project.name)}” and your other saved projects sync to this account.`
        : 'This project isn’t saved yet, so it stays on this device. Save it under <b>Layouts → Save project</b> to sync it.'}</div>
      ${msg}<div class="row2"><button data-c="sync">⟳ Sync now</button><button data-c="out">Sign out</button></div>`;
    return;
  }
  if (otpEmail) {
    cloudEl.innerHTML = `<div class="ch">Check your email</div>
      <div class="cn">We sent a link to <b>${escH(otpEmail)}</b>. Click <b>Log In</b> in that email and you'll come back here signed in. It can take a minute, so check spam too.</div>
      <details class="ccode"><summary>Got a code instead? ›</summary>
        <div class="row2"><input id="cCode" inputmode="numeric" autocomplete="one-time-code" placeholder="Code from the email" maxlength="10"><button data-c="verify" class="on">Verify</button></div></details>
      ${msg}<div class="row2"><button data-c="resend">Send it again</button><button data-c="back">Use another email</button></div>`;
    return;
  }
  const up = authMode === 'up';
  cloudEl.innerHTML = `<div class="modes" role="tablist"><button role="tab" data-c="mode-in" class="${up ? '' : 'on'}">Sign in</button><button role="tab" data-c="mode-up" class="${up ? 'on' : ''}">Create account</button></div>
    <div class="ch">${up ? 'Create your account' : 'Welcome back'}</div>
    <div class="cn">${up ? 'Keep your projects in the cloud and open them on any computer. No password: we email you a link to confirm.'
      : 'Get your projects on this device. No password: we email you a link to sign in.'}</div>
    <label for="cEmail">Email</label><input id="cEmail" type="email" autocomplete="email" placeholder="you@example.com" value="${escH(draftEmail)}">
    <button data-c="send" class="on wide">${up ? 'Create account' : 'Email me a sign-in link'}</button>
    ${msg}
    <div class="fine">${up ? 'Already have an account? <button class="link" data-c="mode-in">Sign in</button>'
      : 'New here? <button class="link" data-c="mode-up">Create an account</button>'}</div>`;
}
async function sendLink(email) {
  const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: location.origin + location.pathname, shouldCreateUser: authMode === 'up' } });
  noAccount = !!error && authMode === 'in' && (error.code === 'otp_disabled' || /signups? not allowed/i.test(error.message || ''));
  cloudMsg = noAccount ? 'There’s no account with that email yet.' : error ? error.message : '';
  if (!error) otpEmail = email;
  renderCloud();
}
cloudEl?.addEventListener('input', e => { if (e.target.id === 'cEmail') draftEmail = e.target.value; });
cloudEl?.addEventListener('click', async e => {
  const c = e.target.closest('[data-c]')?.dataset.c; if (!c) return;
  if (c === 'mode-in' || c === 'mode-up') {
    authMode = c === 'mode-up' ? 'up' : 'in'; cloudMsg = ''; noAccount = false; renderCloud();
    setTimeout(() => document.getElementById('cEmail')?.focus(), 0);
    return;
  }
  if (!sb) return;
  if (c === 'send') {
    const email = document.getElementById('cEmail').value.trim();
    if (!/^\S+@\S+\.\S+$/.test(email)) { cloudMsg = 'Enter a valid email address'; noAccount = false; renderCloud(); return; }
    e.target.disabled = true; e.target.textContent = 'Sending…';
    await sendLink(email);
  } else if (c === 'resend') {
    e.target.disabled = true; e.target.textContent = 'Sending…';
    const em = otpEmail; otpEmail = ''; await sendLink(em); if (!otpEmail) otpEmail = em; renderCloud();
  } else if (c === 'verify') {
    const token = document.getElementById('cCode').value.replace(/\s/g, '');
    const { error } = await sb.auth.verifyOtp({ email: otpEmail, token, type: 'email' });
    cloudMsg = error ? error.message : ''; noAccount = false; renderCloud();
  } else if (c === 'back') { otpEmail = ''; cloudMsg = ''; noAccount = false; renderCloud(); }
  else if (c === 'sync') { await pullAll(); }
  else if (c === 'out') {
    await waitSync(); await pushAll(); await waitSync();
    if (cloudMsg) {
      const v = await ask({ title: 'Your latest changes aren’t uploaded', msg: `${cloudMsg}. If you sign out now they stay only on this device.`,
        buttons: [{ label: 'Cancel', value: null }, { label: 'Sign out anyway', value: 'out', cls: 'danger' }] });
      if (v !== 'out') return;
    }
    const uid = cloudUser?.id, synced = projects.filter(p => p.owner && p.owner === uid && p !== project);
    let wipe = false;
    if (synced.length) {
      const v = await ask({ title: 'Sign out',
        msg: `Your ${synced.length} synced project${synced.length === 1 ? '' : 's'} can stay on this device (anyone using this browser can open them), or be removed from it. They stay safe in your account either way.`,
        buttons: [{ label: 'Cancel', value: null }, { label: 'Remove from this device', value: 'wipe' }, { label: 'Keep on this device', value: 'keep', cls: 'on' }] });
      if (v == null) return;
      wipe = v === 'wipe';
    }
    await sb.auth.signOut({ scope: 'local' });          // this browser only; other devices stay signed in
    if (wipe) { projects = projects.filter(p => !synced.includes(p)); persistQuiet('projects', projects); renderProjects(); }
    toast(wipe ? 'Signed out · your synced projects were removed from this device' : 'Signed out · your projects stay on this device');
  }
});
cloudEl?.addEventListener('keydown', e => {
  e.stopPropagation();                                 // typing here must not walk / move furniture
  if (e.key === 'Escape') { window.showAccount?.(false); return; }
  if (e.key !== 'Enter') return;
  if (e.target.id === 'cEmail') cloudEl.querySelector('[data-c="send"]')?.click();
  else if (e.target.id === 'cCode') cloudEl.querySelector('[data-c="verify"]')?.click();
});
renderCloud();
if (cloudOn) (async () => {                             // loads in the background: a slow network never holds up the editors
  try {
    const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.1/+esm');
    sb = createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'implicit' } });
    sb.auth.onAuthStateChange((ev, session) => {
      cloudUser = session?.user || null;
      if (cloudUser) { otpEmail = ''; cloudMsg = ''; }
      renderCloud(); renderProjects();
      if (cloudUser && pulledFor !== cloudUser.id) { pulledFor = cloudUser.id; setTimeout(pullAll, 0); }
      if (!cloudUser) pulledFor = null;
    });
    setInterval(() => { if (cloudUser && !document.hidden) pullAll(); }, 60000);   // pick up other devices' changes
    addEventListener('focus', () => { if (cloudUser && Date.now() - lastSync > 15000) pullAll(); });
  } catch (e) { console.warn('Supabase failed to load', e); cloudMsg = 'Could not reach the cloud service'; renderCloud(); }
})();

/* ---------------- wall editor hookup ---------------- */
const api = {
  THREE, scene, camera, controls, renderer,
  getWalls: () => walls,
  setWalls: arr => { walls = arr; buildWalls(); },
  rebuild: () => buildWalls(),
  save: saveWalls,
  defaultWalls: () => generateWalls(),
  getPickables: () => pickables,
  getWorkY: () => effH(),
  setEditState: s => {
    const was = edit.editing;
    Object.assign(edit, s);
    buildWalls();
    if (was !== edit.editing) fitView();
  },
  setMode, getMode: () => mode, fitView,
  onFrame: cb => frameCbs.push(cb),
  canStand: (x, z) => { walk.obstacles = walkObstacles(); return canStand(x, z); },
};
window.house = api; // handy for debugging in the console
try {
  const { initEditor } = await import('./editor.js');
  editor = initEditor(api);
} catch (err) {
  console.warn('Wall editor not available:', err);
  const b = document.getElementById('editBtn');
  if (b) { b.disabled = true; b.title = 'Editor failed to load'; }
}

/* ---------------- floor editor hookup ---------------- */
const FLOOR_MATS = { wood: 'Wood', tile: 'Light tiles', kitchen: 'Kitchen tiles', bath: 'Bath slate', deck: 'Deck boards', carpet: 'Carpet' };
function commitFloors(list) {
  const plain = list.map(p => ({ id: p.id, name: p.name, r: p.r.map(v => Math.round(v * 1000) / 1000), floor: p.floor, ...(p.type ? { type: p.type } : {}), ...(p.type === 'stairs' ? { dir: p.dir || 'n' } : {}) }));
  const def = PLAN_ROOMS.filter(r => r.type !== 'duct').map(r => ({ ...toPiece(r), name: r.defName ?? r.name }));
  if (JSON.stringify(plain) === JSON.stringify(def)) localStorage.removeItem(FLOORS_KEY);
  else localStorage.setItem(FLOORS_KEY, JSON.stringify(plain));
  try {   // the pieces now carry the room names, so drop the separate renames for them
    const n = JSON.parse(localStorage.getItem(NAMES_KEY) || '{}');
    for (const p of plain) delete n[p.id];
    if (Object.keys(n).length) localStorage.setItem(NAMES_KEY, JSON.stringify(n)); else localStorage.removeItem(NAMES_KEY);
  } catch {}
  flush();
  leaving = true;
  settleSaves().then(() => location.reload());       // lights, labels, walk map… are all rebuilt from the new floors
}
try {
  const { initFloorEditor } = await import('./floors.js');
  floorEd = initFloorEditor({
    THREE, scene, camera, controls, renderer, setMode, fitView,
    onFrame: cb => frameCbs.push(cb),
    pieces: () => ROOMS.filter(r => r.type !== 'duct').map(toPiece),
    planPieces: () => PLAN_ROOMS.filter(r => r.type !== 'duct').map(r => ({ ...toPiece(r), name: r.defName ?? r.name })),
    walls: () => walls,
    ducts: () => ROOMS.filter(r => r.type === 'duct').map(r => r.r),
    preview: list => buildFloors(list),
    restore: () => buildFloors(ROOMS),            // the real rooms again (hover tips, double-click rename)
    previewOne: (piece, all) => {
      const m = floorMeshes.find(m => m.userData.room === piece);
      const hits = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
      const alone = !all.some(o => o !== piece && o.type !== 'duct' && hits(o.r, piece.r))
        && floorMeshes.filter(x => x.userData.room === piece).length === 1 && !m?.userData.rect;
      // a piece that overlaps nothing just moves; otherwise the cut-outs have to be worked out again
      if (m && alone && !HOLES.length && piece.type !== 'stairs' && !floorMeshes.some(x => x.userData.rect)) placeFloor(m); else buildFloors(all);
    },
    commit: commitFloors,
    unionArea,
    materials: FLOOR_MATS,
    swatch: k => (CANVASES[k] || CANVASES.tile)[0].toDataURL(),
    showRoomLabels: on => { labelLayer.style.display = on ? '' : 'none'; },
    exitOthers: () => { if (mode === 'walk') setMode('3d'); if (fm.on) setFurnMode(false); if (editor?.isEditing()) editor.exit(); },
    storey: () => STOREYS[LEVEL].name,
    hasAbove: () => LEVEL < STOREYS.length - 1,
    addStorey: () => addStorey(),
  });
  // opening the wall / window editor closes the floor editor first (applying its changes)
  for (const id of ['editBtn', 'winBtn']) document.getElementById(id)?.addEventListener('click', e => {
    if (floorEd.isEditing() && floorEd.exit(true)) e.stopImmediatePropagation();   // true = the page reloads to apply
  }, true);
} catch (err) {
  console.warn('Floor editor not available:', err);
  const b = document.getElementById('floorBtn');
  if (b) { b.disabled = true; b.title = 'Floor editor failed to load'; }
}

/* ---------------- storeys: switcher, add / rename / delete, keep your view ---------------- */
function saveStoreys() {
  if (STOREYS.length === 1 && STOREYS[0].name === storeyName(0)) localStorage.removeItem('bhk-storeys');
  else localStorage.setItem('bhk-storeys', JSON.stringify(STOREYS));
}
// reload on floor k, keeping the camera (or your spot in the walk-through)
function switchLevel(k, extra = {}) {
  if (leaving || k < 0 || k >= STOREYS.length || k === LEVEL) return;
  const v = mode === 'walk'
    ? { mode, x: camera.position.x, z: camera.position.z, yaw: walk.yaw, pitch: walk.pitch, y: camera.position.y - EYE - (k - LEVEL) * LEVEL_H, wallH: walk.prevWallH }
    : { mode, pos: camera.position.toArray(), target: controls.target.toArray(), wallH };
  sessionStorage.setItem('bhk-resume', JSON.stringify({ level: k, ...v, ...extra }));
  localStorage.setItem('bhk-level', String(k));
  if (floorEd?.isEditing() && floorEd.exit(true)) return;        // applying floor edits reloads by itself
  if (editor?.isEditing()) editor.exit();
  flush();
  leaving = true;
  document.getElementById('storeyBar')?.classList.add('busy');
  settleSaves().then(() => location.reload());
}
function goLevel(k) { switchLevel(k); }

// a new empty floor covers the floor below it, with outer walls all round
function outlineBelow(k) {
  const ps = piecesOf(k).filter(p => p.type !== 'balcony' && p.type !== 'stairs');
  if (!ps.length) return null;
  return ps.reduce((b, p) => [Math.min(b[0], p.r[0]), Math.min(b[1], p.r[1]), Math.max(b[2], p.r[2]), Math.max(b[3], p.r[3])], [1e9, 1e9, -1e9, -1e9]);
}
async function addStorey() {
  const n = STOREYS.length, below = STOREYS[n - 1].name.toLowerCase();
  const first = await ask({
    title: `Add the ${storeyName(n).toLowerCase()}`,
    msg: `It goes on top of the ${below}. By default it gets the same floors and walls as the ${below}, lined up exactly, with no furniture `
      + '(the pieces wait in Furniture storage). Then change it however you like with Build → Walls & doors and Build → Floor areas. '
      + 'Or start it from one of the starter layouts instead.',
    buttons: [{ label: 'Cancel', value: null }, { label: 'Use a starter layout…', value: 'starter' }, { label: 'Copy the floor below', value: 'copy', cls: 'on' }],
  });
  if (!first) return;
  let choice = first;
  if (first === 'starter') {
    choice = await ask({
      title: `Start the ${storeyName(n).toLowerCase()} from…`,
      msg: 'A starter layout comes with its own rooms, walls and furniture. An empty floor gets outer walls the size of the floor below. '
        + 'To walk between floors, add stairs on the floor below (Build → Floor areas → ＋ Add stairs).',
      buttons: [{ label: 'Back', value: 'back' }, ...['studio', 'onebhk', 'twobhk', 'loft'].map(id => ({ label: PLANS[id].name, value: id })), { label: 'Empty floor', value: 'blank', cls: 'on' }],
    });
    if (choice === 'back') return addStorey();
    if (!choice) return;
  }
  if (choice === 'copy') {
    const src = n - 1, plan = planOf(src);
    const all = piecesOf(src), pieces = all.filter(p => p.type !== 'stairs');   // stairs below become the stairwell here
    // a door with no floor on one side leads outside (the front door): upstairs it becomes plain wall
    const onFloor = (x, z) => all.some(p => x > p.r[0] && x < p.r[2] && z > p.r[1] && z < p.r[3]);
    const wl = (loadWalls(keyOf(src, 'walls')) || generateWalls(PLANS[plan].rooms)).map(w => {
      if (w.type !== 'door') return w;
      const len = Math.hypot(w.x2 - w.x1, w.z2 - w.z1) || 1, nx = -(w.z2 - w.z1) / len, nz = (w.x2 - w.x1) / len;
      const mx = (w.x1 + w.x2) / 2, mz = (w.z1 + w.z2) / 2, d = 0.75;
      return onFloor(mx + nx * d, mz + nz * d) && onFloor(mx - nx * d, mz - nz * d) ? w : { ...w, type: 'wall' };
    });
    const names = localStorage.getItem(keyOf(src, 'names'));
    STOREYS.push({ name: storeyName(n), plan });
    for (const kind of ['walls', 'furn', 'names', 'floors']) localStorage.removeItem(keyOf(n, kind));
    localStorage.removeItem(keyOf(n, 'furn') + '-mine');
    localStorage.setItem(keyOf(n, 'walls'), JSON.stringify(wl));
    localStorage.setItem(keyOf(n, 'floors'), JSON.stringify(pieces));
    if (names) localStorage.setItem(keyOf(n, 'names'), names);
    let paintBelow = null; try { paintBelow = JSON.parse(localStorage.getItem(keyOf(src, 'furn')) || 'null')?.paint ?? null; } catch {}
    localStorage.setItem(keyOf(n, 'furn'), JSON.stringify({ stored: 'all', ...(paintBelow != null ? { paint: paintBelow } : {}) }));   // plan furniture starts in storage
    saveStoreys();
    return switchLevel(n);
  }
  STOREYS.push({ name: storeyName(n), plan: choice });
  for (const kind of ['walls', 'furn', 'names', 'floors']) localStorage.removeItem(keyOf(n, kind));
  const b = choice === 'blank' && outlineBelow(n - 1);
  if (b) {
    localStorage.setItem(keyOf(n, 'floors'), JSON.stringify([{ id: 'floor', name: 'Open floor', r: b, floor: 'wood' }]));
    const [x0, z0, x1, z1] = b;
    localStorage.setItem(keyOf(n, 'walls'), JSON.stringify([[x0, z0, x1, z0], [x1, z0, x1, z1], [x1, z1, x0, z1], [x0, z1, x0, z0]]
      .map(([a, c, d, e], i) => ({ x1: a, z1: c, x2: d, z2: e, type: 'wall', id: i + 1, t: WALL_T }))));
  }
  saveStoreys();
  switchLevel(n);
}
async function renameStorey(k) {
  const v = await ask({ title: 'Rename floor', input: STOREYS[k].name, buttons: [{ label: 'Cancel', value: null }, { label: 'Rename', value: 'ok', cls: 'on' }] });
  if (v !== 'ok') return;
  STOREYS[k].name = mInput.value.trim().slice(0, 40) || storeyName(k);
  saveStoreys(); renderStoreys();
  if (k === LEVEL && LEVEL) document.getElementById('planTitle').innerHTML = `${escH(STOREYS[k].name)}<br>${escH(PLANS[PLAN].name)}`;
}
async function deleteStorey(k) {
  if (!k) return;
  const v = await ask({ title: `Delete the ${STOREYS[k].name.toLowerCase()}?`,
    msg: `Its rooms, walls and furniture are removed${k < STOREYS.length - 1 ? ' and the floors above it move down one level' : ''}. You can't undo this (unless it's saved in another layout).`,
    buttons: [{ label: 'Cancel', value: null }, { label: 'Delete floor', value: 'del', cls: 'danger' }] });
  if (v !== 'del') return;
  flush();                                                // the layout keeps what was there until the reload catches up
  const kinds = j => [...['walls', 'furn', 'names', 'floors'].map(x => KEYS[planOf(j)][x]), KEYS[planOf(j)].furn + '-mine'];
  const keysAt = j => [...['walls', 'furn', 'names', 'floors'].map(x => KEYS[planOf(j)][x] + SUF(j)), KEYS[planOf(j)].furn + SUF(j) + '-mine', `bhk-lights-${planOf(j)}${SUF(j)}`];
  for (const key of keysAt(k)) localStorage.removeItem(key);
  for (let j = k + 1; j < STOREYS.length; j++) {         // shift the floors above down one level
    const bases = [...kinds(j).slice(0, 4).map(b => [b + SUF(j), b + SUF(j - 1)]), [KEYS[planOf(j)].furn + SUF(j) + '-mine', KEYS[planOf(j)].furn + SUF(j - 1) + '-mine'],
      [`bhk-lights-${planOf(j)}${SUF(j)}`, `bhk-lights-${planOf(j)}${SUF(j - 1)}`]];
    for (const [from, to] of bases) { const val = localStorage.getItem(from); localStorage.removeItem(from); if (val != null) localStorage.setItem(to, val); else localStorage.removeItem(to); }
  }
  STOREYS.splice(k, 1);
  for (let j = 1; j < STOREYS.length; j++) if (/^(First|Second|Third|Fourth) floor$|^Floor \d+$/.test(STOREYS[j].name)) STOREYS[j].name = storeyName(j);
  saveStoreys();
  localStorage.setItem('bhk-level', String(LEVEL > k ? LEVEL - 1 : LEVEL === k ? k - 1 : LEVEL));
  leaving = true;
  settleSaves().then(() => location.reload());
}

const storeyBar = document.getElementById('storeyBar'), storeyMenu = document.getElementById('storeyMenu');
function renderStoreys() {
  if (!storeyBar) return;
  document.getElementById('stName').innerHTML = `<b>${escH(STOREYS[LEVEL].name)}</b>${STOREYS.length > 1 ? `<small>${LEVEL + 1} / ${STOREYS.length}</small>` : ''}<i>▾</i>`;
  document.getElementById('stUp').disabled = LEVEL >= STOREYS.length - 1;
  document.getElementById('stDown').disabled = LEVEL <= 0;
  const next = storeyName(STOREYS.length).toLowerCase(), top = STOREYS[STOREYS.length - 1].name.toLowerCase();
  document.getElementById('stAdd').title = `Add the ${next} on top of the ${top}`;
  const sb = document.getElementById('storeyBtnSub'); if (sb) sb.textContent = `Build the ${next} on top of the ${top}`;
  const rows = STOREYS.map((st, k) => ({ st, k })).reverse().map(({ st, k }) => `
    <div class="sr${k === LEVEL ? ' cur' : ''}" data-k="${k}">
      <button class="go" data-a="go"><b>${escH(st.name)}</b><small>${k === LEVEL ? '● you are here · ' : ''}${escH(k ? PLAN_NAME[st.plan] : PLAN_NAME[GROUND])}${stairsOf(k).length ? (k < STOREYS.length - 1 ? ' · stairs up' : ' · stairs (no floor above yet)') : ''}</small></button>
      <button data-a="ren" title="Rename">✎</button>${k ? '<button data-a="del" class="danger" title="Delete this floor">🗑</button>' : ''}
    </div>`).join('');
  storeyMenu.innerHTML = `<div class="sh">Floors in this layout</div>${rows}
    <button class="add" data-a="add">＋ Add a floor above</button>
    <label class="chk"><input type="checkbox" data-a="above" ${showAbove ? 'checked' : ''}> Show the floors above in 3D</label>
    <div class="hint">Stairs: Build → Floor areas → <b>＋ Add stairs</b> on the lower floor, then walk up them in the walk-through.
      <b>PgUp / PgDn</b> also change floors.</div>`;
}
if (storeyBar) {
  renderStoreys();
  document.getElementById('stUp').onclick = () => switchLevel(LEVEL + 1, { y: 0 });
  document.getElementById('stDown').onclick = () => switchLevel(LEVEL - 1, { y: 0 });
  document.getElementById('stAdd').onclick = () => { storeyMenu.classList.remove('show'); addStorey(); };
  document.getElementById('storeyBtn')?.addEventListener('click', () => addStorey());
  document.getElementById('stName').onclick = e => { e.stopPropagation(); storeyMenu.classList.toggle('show'); };
  addEventListener('pointerdown', e => { if (!storeyMenu.contains(e.target) && !storeyBar.contains(e.target)) storeyMenu.classList.remove('show'); });
  storeyMenu.addEventListener('click', e => {
    const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return;
    const k = +e.target.closest('.sr')?.dataset.k;
    if (a === 'go') { if (k !== LEVEL) switchLevel(k, { y: 0 }); else storeyMenu.classList.remove('show'); }
    else if (a === 'ren') renameStorey(k);
    else if (a === 'del') deleteStorey(k);
    else if (a === 'add') { storeyMenu.classList.remove('show'); addStorey(); }
  });
  storeyMenu.addEventListener('change', e => {
    if (e.target.dataset.a === 'above') { showAbove = e.target.checked; localStorage.setItem('bhk-show-above', showAbove ? '1' : '0'); updateStoreyVis(); }
  });
  addEventListener('keydown', e => {
    if (e.target?.tagName === 'INPUT' || e.target?.tagName === 'TEXTAREA' || modalEl.classList.contains('show')) return;
    if (e.key === 'PageUp') { e.preventDefault(); switchLevel(LEVEL + 1, { y: 0 }); }
    else if (e.key === 'PageDown') { e.preventDefault(); switchLevel(LEVEL - 1, { y: 0 }); }
  });
}
// back where you were after changing floors
try {
  const rs = JSON.parse(sessionStorage.getItem('bhk-resume') || 'null');
  sessionStorage.removeItem('bhk-resume');
  if (rs && rs.level === LEVEL) {
    if (rs.mode === 'walk') {
      setMode('walk');
      if (typeof rs.wallH === 'number') walk.prevWallH = rs.wallH;
      walk.obstacles = walkObstacles();
      if (canStand(rs.x, rs.z)) {
        camera.position.set(rs.x, EYE + (rs.y || 0), rs.z);
        walk.yaw = rs.yaw; walk.pitch = rs.pitch; walk.lift = rs.y || 0;
      }
    } else if (rs.pos) {
      if (rs.mode !== mode) setMode(rs.mode);
      if (typeof rs.wallH === 'number') setWallH(rs.wallH);
      tween = null;
      camera.position.fromArray(rs.pos); controls.target.fromArray(rs.target); controls.update();
    }
  }
} catch (e) { console.warn('resume', e); }
