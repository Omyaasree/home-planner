/* ---------------------------------------------------------------
   Starter layouts: room data + furniture for the ready-made plans.
   Same conventions as main.js — 1 unit = 1 foot, x → right, z → down,
   r: [x0, z0, x1, z1], sides n/s/e/w: 'open' or [[a,b]] door, [a,b,'w'] window,
   [a,b,'o'] opening, [a,b,'g'] glass slider (feet from the side's min x / min z).
   The front door is always in the bottom (south-drawn) wall, like the other plans,
   so the compass keeps the entrance facing west.
   Furniture "back" is local -z: rot 0 → back on the top wall, π → bottom wall,
   π/2 → left wall, -π/2 → right wall.
---------------------------------------------------------------- */
const PI = Math.PI;

/* ---------- empty floor: 32 × 25 = 800 sq ft, no walls ---------- */
const BLANK = [
  { id: 'floor', name: 'Open floor', note: 'Add walls with Edit → Walls', r: [0, 0, 32, 25], floor: 'tile',
    sides: { n: 'open', s: 'open', e: 'open', w: 'open' } },
];

/* ---------- studio: one big room + kitchenette, bath and a balcony (≈460 sq ft) ---------- */
const STUDIO = [
  { id: 'studio', name: 'Studio', note: 'Living + sleeping', r: [0, 0, 22, 14], floor: 'wood',
    sides: { n: [[1.5, 7.5, 'g']], e: [[2, 7, 'w']], s: 'open' } },
  { id: 'balcony', name: 'Balcony', r: [0, -5, 9, 0], floor: 'deck', type: 'balcony', sides: { s: 'open' } },
  { id: 'kitchen', name: 'Kitchenette', r: [0, 14, 9, 21], floor: 'kitchen', sides: { n: 'open', e: 'open', w: [[2, 5, 'w']] } },
  { id: 'foyer', name: 'Entry', note: 'Main entrance', r: [9, 14, 14, 21], floor: 'tile', sides: { n: 'open', w: 'open', s: [[0.5, 3.5]] } },
  { id: 'bath', name: 'Bathroom', r: [14, 14, 22, 21], floor: 'bath', sides: { w: [[1, 3.5]], e: [[2, 4, 'w']] } },
];

/* ---------- 1 BHK with a home theatre (≈750 sq ft) ---------- */
const ONEBHK = [
  { id: 'living', name: 'Living & Dining', r: [0, 0, 17, 13], floor: 'tile',
    sides: { n: [[4, 12, 'w']], w: [[2, 9, 'g']], s: [[0, 14, 'o']] } },
  { id: 'balcony', name: 'Balcony', r: [-5, 2, 0, 11], floor: 'deck', type: 'balcony', sides: { e: 'open' } },
  { id: 'movie', name: 'Movie Room', note: 'Home theatre, no windows', r: [17, 0, 30, 13], floor: 'carpet', sides: { w: [[10, 12.6]] } },
  { id: 'kitchen', name: 'Kitchen', r: [0, 13, 9, 20], floor: 'kitchen', sides: { n: 'open', e: 'open', w: [[2, 5, 'w']] } },
  { id: 'toilet', name: 'Toilet', note: 'Common washroom', r: [0, 20, 9, 25], floor: 'bath', sides: { e: [[1, 3.5]], w: [[1.5, 3.5, 'w']] } },
  { id: 'foyer', name: 'Foyer', note: 'Main entrance', r: [9, 13, 14, 25], floor: 'tile', sides: { n: 'open', w: 'open', s: [[0.75, 4.25]] } },
  { id: 'bedroom', name: 'Bedroom', r: [14, 13, 24, 25], floor: 'wood', sides: { w: [[5, 8]], s: [[3, 7, 'w']], e: [[0, 6, 'o']] } },
  { id: 'dress', name: 'Dressing', note: 'Bedroom wardrobe area', r: [24, 13, 30, 19], floor: 'wood', sides: { w: 'open' } },
  { id: 'bath2', name: 'Toilet', note: 'Attached to bedroom', r: [24, 19, 30, 25], floor: 'bath', sides: { n: [[0.5, 2.5]], e: [[3, 4.5, 'w']] } },
];

/* ---------- 2 BHK (≈1,000 sq ft) ---------- */
const TWOBHK = [
  { id: 'master', name: 'Master Bedroom', r: [0, 0, 13, 12], floor: 'wood', sides: { n: [[4, 9, 'w']], e: [[1.5, 4], [8, 11]] } },
  { id: 'bath1', name: 'Toilet', note: 'Attached to master bedroom', r: [13, 0, 18, 7], floor: 'bath', sides: { n: [[1, 3, 'w']] } },
  { id: 'bath2', name: 'Toilet', note: 'Common washroom', r: [18, 0, 23, 7], floor: 'bath', sides: { n: [[1.5, 3.5, 'w']], s: [[1, 3.5]] } },
  { id: 'bed2', name: 'Bedroom 2', r: [23, 0, 36, 12], floor: 'wood', sides: { n: [[4, 9, 'w']], w: [[8, 11]] } },
  { id: 'passage', name: 'Passage', r: [13, 7, 23, 12], floor: 'tile', type: 'hall' },
  { id: 'living', name: 'Living', r: [0, 12, 18, 28], floor: 'tile', sides: { n: [[13, 18, 'o']], e: 'open', w: [[4, 12, 'g']], s: [[11, 16, 'w']] } },
  { id: 'balcony', name: 'Balcony', r: [-5, 15, 0, 25], floor: 'deck', type: 'balcony', sides: { e: 'open' } },
  { id: 'dining', name: 'Dining', r: [18, 12, 27, 21], floor: 'tile', sides: { n: [[0, 5, 'o']], w: 'open', s: 'open' } },
  { id: 'kitchen', name: 'Kitchen', r: [27, 12, 36, 21], floor: 'kitchen', sides: { w: [[2, 7, 'o']], e: [[2, 6, 'w']], s: [[3, 5.5]] } },
  { id: 'utility', name: 'Utility & Store', r: [27, 21, 36, 28], floor: 'bath', sides: { s: [[3, 6, 'w']] } },
  { id: 'foyer', name: 'Foyer', note: 'Main entrance', r: [18, 21, 27, 28], floor: 'tile', sides: { n: 'open', w: 'open', s: [[3, 6.5]] } },
];

/* ---------- open loft with a big roof terrace (≈750 sq ft + 220 sq ft terrace) ---------- */
const LOFT = [
  { id: 'living', name: 'Great Room', note: 'Living, dining & open kitchen', r: [0, 0, 22, 22], floor: 'wood',
    sides: { n: [[2, 10, 'g'], [12, 20, 'g']], w: [[6, 14, 'w']], s: [[2, 5.5]] } },
  { id: 'terrace', name: 'Terrace', r: [0, -10, 22, 0], floor: 'deck', type: 'balcony', sides: { s: 'open' } },
  { id: 'bedroom', name: 'Bedroom', r: [22, 0, 34, 13], floor: 'wood', sides: { n: [[6, 11, 'w']], w: [[10, 12.5]] } },
  { id: 'bath', name: 'Bathroom', r: [22, 13, 28, 22], floor: 'bath', sides: { w: [[1, 3.5]], s: [[3, 5, 'w']] } },
  { id: 'study', name: 'Study', note: 'Off the bedroom', r: [28, 13, 34, 22], floor: 'wood', sides: { n: [[1, 3.5]], e: [[3, 6, 'w']] } },
];

/* ---------------- shared furniture pieces ---------------- */
function kit(h) {
  const { grp, item, box, cyl, chair, F } = h;
  const sofa = (x, z, rot, w = 7, m = F.sofa, name = 'Sofa') => {
    const g = grp(x, z, rot, name);
    box(g, w, 1.4, 3, 0, 0.7, 0, m);
    box(g, w, 1.8, 0.8, 0, 2.2, -1.1, m);
    box(g, 0.8, 1.2, 3, -w / 2 + 0.4, 1.9, 0, m);
    box(g, 0.8, 1.2, 3, w / 2 - 0.4, 1.9, 0, m);
    const n = Math.max(2, Math.round((w - 1.6) / 1.9));
    for (let i = 0; i < n; i++) box(g, (w - 1.6) / n - 0.15, 1.2, 0.5, -w / 2 + 0.8 + (i + 0.5) * (w - 1.6) / n, 2.0, -0.5, F.cream);
    return g;
  };
  const tv = (x, z, rot, w = 7) => {
    const g = grp(x, z, rot, 'TV unit');
    box(g, w, 1.6, 1.4, 0, 0.8, 0, F.white);
    box(g, Math.min(w - 1.5, 5.5), 3.1, 0.15, 0, 4.2, -0.45, F.dark);
    return g;
  };
  const coffee = (x, z, rot, w = 3.6, d = 2.2) => { const g = grp(x, z, rot, 'Coffee table'); box(g, w, 1.3, d, 0, 0.65, 0, F.marble); return g; };
  // table centred at (x, z); `n` chairs per long side; alongX: long side runs left–right
  const dining = (x, z, alongX, n = 2, top = F.marble) => {
    const L = n * 2.3 + 0.6;
    const g = grp(x, z, alongX ? 0 : PI / 2, 'Dining table');
    box(g, L, 0.2, 3.2, 0, 2.5, 0, top);
    box(g, 0.4, 2.4, 0.4, -L / 2 + 0.8, 1.2, 0, F.dark); box(g, 0.4, 2.4, 0.4, L / 2 - 0.8, 1.2, 0, F.dark);
    for (let i = 0; i < n; i++) {
      const o = -L / 2 + 0.3 + (i + 0.5) * 2.3;
      if (alongX) { chair(x + o, z - 2.1, 0); chair(x + o, z + 2.1, PI); }
      else { chair(x - 2.1, z + o, PI / 2); chair(x + 2.1, z + o, -PI / 2); }
    }
  };
  const pendant = (x, z, color = 0xe2b33c) => {
    let sh; const g = item('Pendant light', g => { cyl(g, 0.04, 0.04, 2.8, x, 7.6, z, F.dark, 6); sh = cyl(g, 0.12, 0.12, 1.2, x, 5.7, z, F.yellow, 10); });
    sh.material = h.fixtureMat('pendant', g, color, 0xffc860);
  };
  const fridge = (x, z, rot) => { const g = grp(x, z, rot, 'Fridge'); box(g, 2.4, 6.2, 2.3, 0, 3.1, 0, F.steel); return g; };
  const shoe = (x, z, rot, w = 3) => { const g = grp(x, z, rot, 'Shoe cabinet'); box(g, w, 3.2, 1.2, 0, 1.6, 0, F.oak); return g; };
  const shelf = (x, z, rot, w = 4, name = 'Bookshelf') => {
    const g = grp(x, z, rot, name);
    box(g, w, 6.5, 1.2, 0, 3.25, 0, F.walnut);
    for (let i = 1; i < 5; i++) box(g, w - 0.2, 0.08, 1.0, 0, i * 1.3, 0.12, F.oak, { shadow: false });
    return g;
  };
  const desk = (x, z, rot, w = 4.5, name = 'Study desk') => {
    const g = grp(x, z, rot, name);
    box(g, w, 0.12, 2.2, 0, 2.5, 0, F.oak);
    box(g, 0.12, 2.44, 2.0, -w / 2 + 0.1, 1.22, 0, F.frameDark); box(g, 0.12, 2.44, 2.0, w / 2 - 0.1, 1.22, 0, F.frameDark);
    return g;
  };
  const washer = (x, z, rot) => {
    const g = grp(x, z, rot, 'Washing machine'); box(g, 2.0, 2.9, 2.0, 0, 1.45, 0, F.white);
    const dm = new h.THREE.Mesh(new h.THREE.CylinderGeometry(0.6, 0.6, 0.06, 24), F.dark); dm.rotation.x = PI / 2; dm.position.set(0, 1.5, -1.02); g.add(dm);
    return g;
  };
  const outdoorSet = (x, z, chairs) => {
    item('Balcony table', g => { box(g, 2.2, 0.15, 2.2, x, 2.4, z, F.marble); box(g, 0.25, 2.3, 0.25, x, 1.15, z, F.dark); });
    for (const [cx, cz, r] of chairs) chair(cx, cz, r, F.cream, 'Balcony chair');
  };
  return { sofa, tv, coffee, dining, pendant, fridge, shoe, shelf, desk, washer, outdoorSet };
}

/* ---------------- furniture for each starter ---------------- */
function furnishStudio(h) {
  const { grp, item, box, cyl, bed, wardrobe, glassWardrobe, plant, chair, rug, wc, basin, shower, F } = h, k = kit(h);
  // sleeping corner: headboard on the top wall, window beside it on the right
  bed(17.6, 3.6, 0, 5, 6.75, F.duvet);
  wardrobe(20.8, 10.6, -PI / 2, 5);
  rug(17.6, 8.6, 4, 2.6);
  // open bookshelf as a room divider between the bed and the sofa
  item('Divider shelf', g => {
    box(g, 1.0, 5.6, 5.5, 13.0, 2.8, 6.2, F.walnut);
    for (let i = 1; i < 4; i++) box(g, 1.02, 0.08, 5.3, 13.0, i * 1.4, 6.2, F.oak, { shadow: false });
  });
  // living: TV on the left wall, sofa facing it
  k.tv(0.9, 6.8, PI / 2, 6.5);
  k.sofa(9.6, 6.8, -PI / 2, 6.5);
  k.coffee(5.4, 6.8, PI / 2, 3.2, 2);
  rug(5.6, 6.8, 6, 6.5);
  plant(1.1, 12.8, 0.8);
  // kitchenette: L-counter on the bottom and left walls, fridge, little table for two
  item('Kitchen counter', g => {
    box(g, 6.6, 2.85, 2.0, 3.3, 1.425, 20.0, F.white);  box(g, 6.6, 0.12, 2.0, 3.3, 2.91, 20.0, F.counterTop);
    box(g, 2.0, 2.85, 3.6, 1.0, 1.425, 17.2, F.white);  box(g, 2.0, 0.12, 3.6, 1.0, 2.91, 17.2, F.counterTop);
    box(g, 1.8, 0.04, 1.4, 3.6, 2.99, 20.1, F.glassBlack);     // hob
    box(g, 1.2, 0.05, 1.4, 1.0, 2.99, 17.0, F.sinkGrey);       // sink under the window
    box(g, 6.6, 2.2, 1.1, 3.3, 6.3, 20.45, F.glassDark);       // upper cabinets
  });
  k.fridge(7.8, 19.8, PI);
  item('Bistro table', g => { cyl(g, 1.2, 1.2, 0.12, 5.4, 2.5, 15.9, F.marble); cyl(g, 0.15, 0.15, 2.4, 5.4, 1.2, 15.9, F.dark); });
  chair(3.9, 15.9, PI / 2, F.cream); chair(6.9, 15.9, -PI / 2, F.cream);
  // entry
  k.shoe(13.4, 19.5, -PI / 2, 2);
  // bathroom: shower in the far corner, WC under the window, basin on the bottom wall
  shower(18.4, 22, 14, 16.8, 16.8, [20.2, 14.3], [21.5, 14.5]);
  wc(21.3, 19.6, -PI / 2);
  basin(16.8, 20.3, PI, 2.0);
  // balcony
  k.outdoorSet(2.4, -2.6, [[2.4, -0.9, PI], [4.4, -2.6, -PI / 2]]);
  plant(8.1, -4.1, 0.7);
}

function furnishOneBhk(h) {
  const { grp, item, box, cyl, bed, wardrobe, glassWardrobe, plant, chair, rug, wc, basin, shower, F } = h, k = kit(h);
  // living: TV on the movie-room wall, sofa facing it, dining by the kitchen
  k.tv(16.2, 4.5, -PI / 2, 6.5);
  k.sofa(8.2, 4.5, PI / 2, 7);
  k.coffee(12, 4.5, PI / 2);
  rug(12, 4.5, 6, 7);
  k.dining(4.6, 10.8, true, 2);
  k.pendant(4.6, 10.8);
  plant(1, 0.9, 0.8);
  plant(16.1, 12.1, 0.7);
  k.outdoorSet(-2.5, 8.5, [[-2.5, 6.8, 0], [-2.5, 10.2, PI]]);
  plant(-4.1, 2.9, 0.7);
  // home theatre: big screen on the far wall, two rows of recliners facing it
  const screen = h.mat(0x0d1526, { roughness: 0.3, emissive: 0x23416f, emissiveIntensity: 0.35 });
  item('Movie screen', g => { box(g, 0.2, 6.2, 11.2, 29.8, 4.7, 6.5, F.frameDark); box(g, 0.06, 5.8, 10.8, 29.68, 4.7, 6.5, screen, { shadow: false }); });
  { const g = grp(29.05, 6.5, -PI / 2, 'Media cabinet'); box(g, 7, 1.3, 1.4, 0, 0.65, 0, F.dark); }
  for (const z of [0.9, 12.1]) item('Speaker', g => { box(g, 1.1, 4.2, 1.1, 29.2, 2.1, z, F.frameDark); cyl(g, 0.3, 0.3, 0.05, 28.62, 3.1, z, F.dark, 16).rotation.z = PI / 2; });
  item('Acoustic panels', g => {
    for (let i = 0; i < 4; i++) { box(g, 2.2, 4, 0.15, 19.5 + i * 2.8, 4.5, 0.3, F.navy, { shadow: false }); box(g, 2.2, 4, 0.15, 19.5 + i * 2.8, 4.5, 12.7, F.navy, { shadow: false }); }
  });
  const leather = h.mat(0x5a1e24, { roughness: 0.85 });
  const recliner = (x, z, y = 0) => {
    const g = grp(x, z, PI / 2, 'Recliner chair'); g.position.y = y;
    box(g, 2.5, 1.5, 2.8, 0, 0.75, 0, leather);
    box(g, 2.5, 2.3, 0.7, 0, 2.35, -1.15, leather);
    box(g, 0.35, 0.9, 2.8, -1.1, 1.9, 0, leather); box(g, 0.35, 0.9, 2.8, 1.1, 1.9, 0, leather);
    cyl(g, 0.16, 0.16, 0.1, 1.1, 2.4, 0.9, F.steel, 12);      // cup holder
  };
  // back row sits on a low riser (kept under 0.4 ft so you can still walk over it)
  item('Riser step', g => box(g, 3.4, 0.35, 9.0, 19.7, 0.175, 5.8, F.frameDark));
  for (const z of [3, 5.8, 8.6]) { recliner(23.8, z); recliner(19.7, z, 0.35); }
  plant(18, 0.9, 0.6);
  // kitchen: L-counter on the left and bottom walls, fridge by the foyer
  item('Kitchen counter', g => {
    box(g, 2.0, 2.85, 6.0, 1.0, 1.425, 16.8, F.white); box(g, 2.0, 0.12, 6.0, 1.0, 2.91, 16.8, F.counterTop);
    box(g, 4.6, 2.85, 2.0, 4.3, 1.425, 19.0, F.white); box(g, 4.6, 0.12, 2.0, 4.3, 2.91, 19.0, F.counterTop);
    box(g, 1.3, 0.05, 1.3, 1.0, 2.99, 16.5, F.sinkGrey);       // sink under the window
    box(g, 1.8, 0.04, 1.4, 4.4, 2.99, 19.1, F.glassBlack);     // hob
    box(g, 1.8, 1.4, 1.6, 4.4, 5.6, 19.2, F.dark);             // chimney
    box(g, 1.1, 2.2, 6.0, 0.55, 6.3, 16.8, F.glassDark);       // upper cabinets
  });
  k.fridge(7.8, 18.8, PI);
  // common toilet
  shower(0, 4, 20, 22.6, 22.6, [2, 20.3], [3.5, 20.5]);
  wc(2, 24.1, PI);
  basin(5.5, 20.75, 0, 1.8);
  // foyer
  k.shoe(13.4, 15.5, -PI / 2, 3.5);
  plant(10, 14, 0.6);
  // bedroom: headboard on the movie-room wall, wardrobes in the dressing area
  bed(19.7, 16.6, 0, 5, 6.75, F.navy);
  rug(19.7, 21.6, 4.5, 2.6);
  chair(22.8, 23.6, PI, F.cream, 'Armchair');
  wardrobe(27, 14.2, 0, 5.5);
  glassWardrobe(29.3, 17, -PI / 2, 3.6);
  // attached toilet
  shower(26.8, 30, 19, 21.8, 21.8, [28.4, 19.3], [29.5, 19.5]);
  wc(29.2, 23.6, -PI / 2);
  basin(25.8, 24.3, PI, 2.0);
}

function furnishTwoBhk(h) {
  const { grp, item, box, cyl, bed, wardrobe, glassWardrobe, plant, chair, rug, wc, basin, shower, F } = h, k = kit(h);
  // master: headboard on the left wall, wardrobe on the bottom wall
  bed(3.6, 6, PI / 2, 6, 6.75, F.duvet);
  rug(8.6, 6, 3, 6);
  wardrobe(6.5, 11, PI, 5);
  plant(12, 0.9, 0.7);
  // master toilet
  shower(15.6, 18, 0, 2.9, 2.9, [16.8, 0.3], [17.6, 0.5]);
  wc(14.4, 6.1, PI);
  basin(17.25, 5.0, -PI / 2, 1.8);
  // common toilet
  shower(18, 23, 0, 2.8, 2.8, [20.5, 0.3], [22.4, 0.5]);
  wc(22.2, 5.3, -PI / 2);
  basin(18.75, 3.9, PI / 2, 1.6);
  // bedroom 2: headboard on the right wall, study desk under the top window
  bed(32.4, 6.3, -PI / 2, 5.5, 6.75, F.grey);
  wardrobe(30.5, 11, PI, 5);
  k.desk(26.6, 1.2, 0, 4.2);
  chair(26.6, 2.9, PI, F.cream, 'Study chair');
  // passage
  plant(14, 11, 0.6);
  // living: sofa facing the TV wall, bookshelf behind
  k.sofa(7, 19.5, 0, 8);
  k.tv(7, 27.2, PI, 8);
  k.coffee(7, 23.3);
  rug(7, 23.3, 8, 6);
  chair(12.6, 23, -PI / 2, F.cream, 'Armchair');
  k.shelf(7, 12.8, 0, 7);
  plant(1, 13.2, 0.8);
  plant(16.8, 27, 0.8);
  // balcony
  k.outdoorSet(-2.5, 20, [[-2.5, 18.3, 0], [-2.5, 21.7, PI]]);
  plant(-4.1, 16, 0.7);
  // dining
  k.dining(22.5, 16.5, true, 3);
  k.pendant(22.5, 16.5);
  // kitchen: L-counter on the top and right walls, fridge by the opening
  item('Kitchen counter', g => {
    box(g, 6.4, 2.85, 2.0, 32.8, 1.425, 13.0, F.white); box(g, 6.4, 0.12, 2.0, 32.8, 2.91, 13.0, F.counterTop);
    box(g, 2.0, 2.85, 7.0, 35.0, 1.425, 17.5, F.white); box(g, 2.0, 0.12, 7.0, 35.0, 2.91, 17.5, F.counterTop);
    box(g, 1.3, 0.05, 1.3, 35.0, 2.99, 16.0, F.sinkGrey);      // sink under the window
    box(g, 1.8, 0.04, 1.4, 32.0, 2.99, 12.9, F.glassBlack);    // hob
    box(g, 1.8, 1.4, 1.6, 32.0, 5.6, 12.8, F.dark);            // chimney
    box(g, 6.4, 2.2, 1.1, 32.8, 6.3, 12.55, F.glassDark);      // upper cabinets
  });
  k.fridge(28.4, 13.3, 0);
  // utility & store
  k.washer(28.3, 26.9, 0);
  k.shelf(35.3, 24.5, -PI / 2, 5, 'Store shelf');
  // foyer
  k.shoe(26.4, 23.5, -PI / 2, 3.5);
  plant(19, 27, 0.7);
}

function furnishLoft(h) {
  const { grp, item, box, cyl, bed, wardrobe, glassWardrobe, plant, chair, rug, wc, basin, shower, F } = h, k = kit(h);
  // great room — lounge facing the TV on the bedroom wall
  k.tv(21.2, 5, -PI / 2, 7);
  k.sofa(12.6, 5, PI / 2, 8);
  k.coffee(16.8, 5, PI / 2);
  rug(16.6, 5, 6.5, 8);
  chair(18.5, 9.8, PI, F.cream, 'Armchair');
  // dining by the side window
  k.dining(4, 10, false, 2);
  k.pendant(4, 10);
  // open kitchen: counter on the bottom wall, island with stools
  item('Kitchen counter', g => {
    box(g, 8.0, 2.85, 2.0, 12.0, 1.425, 21.0, F.white); box(g, 8.0, 0.12, 2.0, 12.0, 2.91, 21.0, F.counterTop);
    box(g, 1.3, 0.05, 1.3, 10.0, 2.99, 21.0, F.sinkGrey);
    box(g, 1.8, 0.04, 1.4, 14.0, 2.99, 21.0, F.glassBlack);
    box(g, 1.8, 1.4, 1.6, 14.0, 5.6, 21.2, F.dark);
    box(g, 8.0, 2.2, 1.1, 12.0, 6.3, 21.45, F.glassDark);
  });
  k.fridge(17.4, 20.8, PI);
  item('Kitchen island', g => { box(g, 6.5, 2.85, 2.8, 12, 1.425, 15.6, F.walnut); box(g, 6.9, 0.14, 3.2, 12, 2.92, 15.6, F.marble); });
  for (const x of [10, 12, 14]) item('Bar stool', g => { cyl(g, 0.55, 0.55, 0.2, x, 2.4, 13.4, F.cream, 16); cyl(g, 0.12, 0.12, 2.3, x, 1.15, 13.4, F.dark, 8); });
  k.pendant(10.5, 15.6); k.pendant(13.5, 15.6);
  k.shoe(0.7, 18.5, PI / 2, 3);
  plant(1, 0.9, 0.9);
  plant(21, 18.8, 0.8);
  // terrace: lounge set, dining table, planters
  k.sofa(5, -8.4, 0, 7, F.cream, 'Outdoor sofa');
  k.coffee(5, -5, 0, 3.2, 2);
  k.dining(15.5, -5, true, 2, F.oak);
  for (const [x, z] of [[0.9, -9.1], [21.1, -9.1], [21.1, -1]]) plant(x, z, 1.0);
  // bedroom: headboard on the right wall
  bed(30.4, 6.5, -PI / 2, 6, 6.75, F.duvet);
  wardrobe(24.8, 1.2, 0, 5);
  rug(25.6, 6.5, 3, 5.5);
  plant(27.5, 12.1, 0.7);
  // bathroom
  shower(24.6, 28, 19.2, 22, 19.2, [26.3, 21.7], [27.5, 21.5]);
  wc(27.2, 14.6, -PI / 2);
  basin(27.25, 17.3, -PI / 2, 2.0);
  // study
  k.desk(33, 17.5, -PI / 2, 4.5);
  chair(31.4, 17.5, PI / 2, F.cream, 'Study chair');
  k.shelf(31.5, 21.3, PI, 4);
  chair(29.2, 18.6, PI / 2 + 0.4, F.cream, 'Armchair');
}

const PLANS_EXTRA = {
  blank:  { name: 'Empty floor', icon: '▢', rooms: BLANK, furnish: () => {}, entry: [16, 22.5, 0],
            title: 'Empty Floor<br>800 sq.ft', sub: 'A bare 32′ × 25′ floor · draw your own walls (Edit → Walls)', area: 800 },
  studio: { name: 'Studio', icon: '◧', rooms: STUDIO, furnish: furnishStudio, entry: [11, 19.8, 0],
            title: 'Studio<br>Starter Layout', sub: 'Open-plan studio with kitchenette, bath and balcony', area: 462 },
  onebhk: { name: '1 BHK + Movie room', icon: '🎬', rooms: ONEBHK, furnish: furnishOneBhk, entry: [11.5, 23.8, 0],
            title: '1 BHK + Movie Room<br>Starter Layout', sub: 'One bedroom flat with a windowless home theatre', area: 750 },
  twobhk: { name: '2 BHK', icon: '⌂', rooms: TWOBHK, furnish: furnishTwoBhk, entry: [22.75, 26.8, 0],
            title: '2 BHK<br>Starter Layout', sub: 'Two bedrooms, two toilets, open living–dining', area: 1008 },
  loft:   { name: 'Loft + terrace', icon: '☀', rooms: LOFT, furnish: furnishLoft, entry: [3.75, 20.6, 0],
            title: 'Open Loft<br>with Roof Terrace', sub: 'One big great room, bedroom, study and a 220 sq.ft terrace', area: 748 },
};
export { PLANS_EXTRA };
