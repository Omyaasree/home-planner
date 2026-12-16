/* Furniture catalog: pieces you can add to any room, in real standard sizes (feet).
   Every piece is built around (0, 0) with its back on the -z side, so "against a wall"
   means the wall is behind it. A piece can come in sizes (variants); each build() returns the group. */

const PI = Math.PI;

export const CAT_GROUPS = [
  { id: 'living', name: 'Living' },
  { id: 'dining', name: 'Dining' },
  { id: 'bedroom', name: 'Bedroom' },
  { id: 'work', name: 'Work' },
  { id: 'decor', name: 'Rugs, plants & lights' },
  { id: 'kitchen', name: 'Kitchen' },
];

/* w, d = footprint; shape 'round' draws a circle in the catalog */
export const CATALOG = {
  sofa: {
    group: 'living', label: 'Sofa', sym: 'sofa',
    sizes: { 2: { tag: 'Loveseat', label: 'Loveseat · 2 seats', w: 5, d: 3 }, 3: { tag: '3 seats', label: '3 seats', w: 7, d: 3 }, 4: { tag: '4 seats', label: '4 seats', w: 8.5, d: 3.2 } }, def: 3,
    name: v => (v == 2 ? 'Loveseat sofa' : `${v}-seat sofa`),
    build(h, v, s) {
      const { grp, box, F } = h, fab = h.mat(0x8f8778, { roughness: 1 });
      const g = grp(0, 0, 0, this.name(v)), w = s.w, d = s.d;
      box(g, w, 1.4, d, 0, 0.7, 0, fab);
      box(g, w, 1.6, 0.75, 0, 2.2, -d / 2 + 0.375, fab);
      box(g, 0.7, 1.0, d, -w / 2 + 0.35, 1.9, 0, fab); box(g, 0.7, 1.0, d, w / 2 - 0.35, 1.9, 0, fab);
      const n = +v, cw = (w - 1.4) / n;
      for (let i = 0; i < n; i++) box(g, cw - 0.12, 0.35, d - 1.0, -w / 2 + 0.7 + (i + 0.5) * cw, 1.57, 0.3, fab);
      for (let i = 0; i < n; i++) box(g, cw * 0.55, 1.0, 0.35, -w / 2 + 0.7 + (i + 0.5) * cw, 2.15, -d / 2 + 0.95, F.cream);
      g.userData.main = fab; return g;
    },
  },
  sectional: {
    group: 'living', label: 'L-shaped sofa', sym: 'lsofa',
    sizes: { r: { tag: 'Chaise right', label: 'Chaise on the right', w: 9, d: 6 }, l: { tag: 'Chaise left', label: 'Chaise on the left', w: 9, d: 6 } }, def: 'r',
    name: () => 'L-shaped sofa',
    build(h, v, s) {
      const { grp, box } = h, fab = h.mat(0x6f7a6b, { roughness: 1 });
      const g = grp(0, 0, 0, 'L-shaped sofa'), w = s.w, d = s.d, sg = v === 'l' ? -1 : 1;
      box(g, w, 1.4, 3, 0, 0.7, -d / 2 + 1.5, fab);                                 // main run
      box(g, w, 1.6, 0.75, 0, 2.2, -d / 2 + 0.375, fab);                           // back
      box(g, 3, 1.4, d - 3, sg * (w / 2 - 1.5), 0.7, 1.5, fab);                    // chaise
      box(g, 0.7, 1.0, 3, -sg * (w / 2 - 0.35), 1.9, -d / 2 + 1.5, fab);           // arm on the short end
      for (let i = 0; i < 3; i++) box(g, 1.9, 0.35, 2.1, -w / 2 + 1.2 + i * 2.2 + (sg < 0 ? 2.2 : 0), 1.57, -d / 2 + 1.75, fab);
      box(g, 2.7, 0.35, d - 3.3, sg * (w / 2 - 1.5), 1.57, 1.5, fab);
      g.userData.main = fab; return g;
    },
  },
  armchair: {
    group: 'living', label: 'Armchair', sym: 'chair', sizes: { 1: { label: 'Armchair', w: 2.8, d: 2.9 } }, def: 1,
    name: () => 'Armchair',
    build(h, v, s) {
      const { grp, box, F } = h, fab = h.mat(0xb8643f, { roughness: 1 });
      const g = grp(0, 0, 0, 'Armchair');
      box(g, s.w, 1.35, s.d, 0, 0.75, 0, fab);
      box(g, s.w, 1.5, 0.5, 0, 2.15, -s.d / 2 + 0.25, fab);
      box(g, 0.45, 0.8, s.d, -s.w / 2 + 0.225, 1.8, 0, fab); box(g, 0.45, 0.8, s.d, s.w / 2 - 0.225, 1.8, 0, fab);
      for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(g, 0.14, 0.1, 0.14, a * (s.w / 2 - 0.2), 0.05, b * (s.d / 2 - 0.2), F.walnut);
      g.userData.main = fab; return g;
    },
  },
  pouf: {
    group: 'living', label: 'Pouf', sym: 'round', shape: 'round', sizes: { 1: { label: 'Pouf', w: 1.7, d: 1.7 } }, def: 1,
    name: () => 'Pouf',
    build(h) { const g = h.grp(0, 0, 0, 'Pouf'), m = h.mat(0xd9cdb8, { roughness: 1 }); h.cyl(g, 0.85, 0.85, 1.4, 0, 0.7, 0, m, 24); g.userData.main = m; return g; },
  },
  coffee: {
    group: 'living', label: 'Coffee table', sym: 'table',
    sizes: { rect: { tag: 'Rectangle', label: 'Rectangular 4′ × 2′', w: 4, d: 2 }, round: { tag: 'Round', label: 'Round 3′', w: 3, d: 3, shape: 'round' } }, def: 'rect',
    name: () => 'Coffee table',
    build(h, v, s) {
      const { grp, box, cyl, F } = h, top = h.mat(0xa77c52, { roughness: 0.55 }), g = grp(0, 0, 0, 'Coffee table');
      if (v === 'round') { cyl(g, 1.5, 1.5, 0.15, 0, 1.38, 0, top, 32); cyl(g, 1.1, 1.1, 1.3, 0, 0.65, 0, F.dark, 32); }
      else {
        box(g, s.w, 0.15, s.d, 0, 1.38, 0, top);
        box(g, s.w - 0.3, 0.08, s.d - 0.3, 0, 0.45, 0, top, { shadow: false });
        for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(g, 0.12, 1.3, 0.12, a * (s.w / 2 - 0.15), 0.65, b * (s.d / 2 - 0.15), F.dark);
      }
      g.userData.main = top; return g;
    },
  },
  side: {
    group: 'living', label: 'Side table', sym: 'round', shape: 'round', sizes: { 1: { label: 'Side table', w: 1.6, d: 1.6 } }, def: 1,
    name: () => 'Side table',
    build(h) {
      const { grp, cyl, F } = h, top = h.mat(0xeeeeec, { roughness: 0.25 }), g = grp(0, 0, 0, 'Side table');
      cyl(g, 0.8, 0.8, 0.1, 0, 1.85, 0, top, 28); cyl(g, 0.08, 0.08, 1.8, 0, 0.9, 0, F.dark, 10); cyl(g, 0.5, 0.5, 0.06, 0, 0.03, 0, F.dark, 20);
      g.userData.main = top; return g;
    },
  },
  tv: {
    group: 'living', label: 'TV unit', sym: 'cabinet',
    sizes: { 6: { tag: '6′', label: '6′ unit, 55″ TV', w: 6, d: 1.5 }, 8: { tag: '8′', label: '8′ unit, 75″ TV', w: 8, d: 1.5 } }, def: 6,
    name: () => 'TV unit',
    build(h, v, s) {
      const { grp, box, F } = h, wood = h.mat(0x5a3b26, { roughness: 0.6 }), g = grp(0, 0, 0, 'TV unit');
      box(g, s.w, 1.6, s.d, 0, 0.8, 0, wood);
      const tw = v == 8 ? 5.5 : 4.0;
      box(g, tw, tw * 0.5625, 0.12, 0, 1.75 + tw * 0.28 + 0.6, -s.d / 2 + 0.1, F.dark);
      g.userData.main = wood; return g;
    },
  },
  bookshelf: {
    group: 'living', label: 'Bookshelf', sym: 'cabinet',
    sizes: { 3: { tag: '3′', label: '3′ wide', w: 3, d: 1.2 }, 5: { tag: '5′', label: '5′ wide', w: 5, d: 1.2 } }, def: 3,
    name: () => 'Bookshelf',
    build(h, v, s) {
      const { grp, box, F } = h, wood = h.mat(0xa77c52, { roughness: 0.6 }), g = grp(0, 0, 0, 'Bookshelf');
      box(g, s.w, 6.5, 0.1, 0, 3.25, -s.d / 2 + 0.05, wood);
      for (const x of [-1, 1]) box(g, 0.1, 6.5, s.d, x * (s.w / 2 - 0.05), 3.25, 0, wood);
      for (let i = 0; i < 6; i++) box(g, s.w - 0.2, 0.08, s.d, 0, 0.04 + i * 1.28, 0, wood, { shadow: false });
      const books = [F.navy, F.red, F.olive, F.cream, F.yellow, F.dark];
      for (let r = 0; r < 4; r++) for (let i = 0, x = -s.w / 2 + 0.3; x < s.w / 2 - 0.6 && i < 12; i++) {
        const bw = 0.12 + ((r * 7 + i * 3) % 4) * 0.04, bh = 0.75 + ((r + i) % 3) * 0.12;
        if ((r + i) % 5 !== 4) box(g, bw, bh, 0.8, x, 0.1 + r * 1.28 + 1.28 + bh / 2, 0, books[(r * 3 + i) % books.length], { shadow: false });
        x += bw + 0.02;
      }
      g.userData.main = wood; return g;
    },
  },
  floorlamp: {
    group: 'decor', label: 'Floor lamp', sym: 'lamp', shape: 'round', sizes: { 1: { label: 'Floor lamp', w: 1.3, d: 1.3 } }, def: 1,
    name: () => 'Floor lamp',
    build(h) {
      const { grp, cyl, F } = h, g = grp(0, 0, 0, 'Floor lamp');
      cyl(g, 0.55, 0.6, 0.08, 0, 0.04, 0, F.dark, 24); cyl(g, 0.04, 0.04, 5.2, 0, 2.65, 0, F.dark, 8);
      cyl(g, 0.45, 0.65, 0.9, 0, 5.4, 0, h.fixtureMat('lamp', g, 0xeae1d2), 24);
      return g;
    },
  },
  dining: {
    group: 'dining', label: 'Dining table', sym: 'dining',
    sizes: { 2: { tag: '2', label: 'Round 3′, 2 seats', w: 3, d: 3, shape: 'round' }, 4: { tag: '4', label: '4′6″ × 3′, 4 seats', w: 4.5, d: 3 }, 6: { tag: '6', label: '6′ × 3′3″, 6 seats', w: 6, d: 3.25 }, 8: { tag: '8', label: '8′ × 3′6″, 8 seats', w: 8, d: 3.5 } }, def: 4,
    name: v => `Dining table for ${v}`,
    build(h, v, s) {
      const { grp, box, cyl, F } = h, top = h.mat(0x8a6a4a, { roughness: 0.55 }), g = grp(0, 0, 0, `Dining table for ${v}`);
      const seat = (x, z, rot) => {          // chairs are drawn into the same group: the set moves as one
        const c = new h.THREE.Group(); c.position.set(x, 0, z); c.rotation.y = rot; g.add(c);
        box(c, 1.5, 0.2, 1.5, 0, 1.55, 0, F.cream); box(c, 1.5, 1.5, 0.15, 0, 2.4, -0.68, F.cream);
        for (const [a, b] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) box(c, 0.1, 1.45, 0.1, a, 0.72, b, F.dark);
      };
      if (v == 2) {
        cyl(g, 1.5, 1.5, 0.15, 0, 2.48, 0, top, 32); cyl(g, 0.15, 0.15, 2.4, 0, 1.2, 0, F.dark, 10); cyl(g, 0.8, 0.8, 0.06, 0, 0.03, 0, F.dark, 24);
        seat(0, -1.9, 0); seat(0, 1.9, PI);
      } else {
        const L = s.w, D = s.d, n = v == 4 ? 2 : (v - 2) / 2;
        box(g, L, 0.15, D, 0, 2.48, 0, top);
        for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(g, 0.2, 2.4, 0.2, a * (L / 2 - 0.3), 1.2, b * (D / 2 - 0.3), F.dark);
        for (let i = 0; i < n; i++) { const x = -L / 2 + (i + 0.5) * L / n; seat(x, -D / 2 - 0.4, 0); seat(x, D / 2 + 0.4, PI); }
        if (v != 4) { seat(-L / 2 - 0.4, 0, PI / 2); seat(L / 2 + 0.4, 0, -PI / 2); }
      }
      g.userData.main = top; return g;
    },
  },
  pendant: {
    group: 'decor', label: 'Pendant light', sym: 'lamp', shape: 'round', sizes: { 1: { label: 'Over a table', w: 1.4, d: 1.4 } }, def: 1,
    name: () => 'Pendant light',
    build(h) {
      const { grp, cyl, F } = h, g = grp(0, 0, 0, 'Pendant light');
      cyl(g, 0.03, 0.03, 2.4, 0, 7.8, 0, F.dark, 6);
      cyl(g, 0.25, 0.7, 0.8, 0, 6.2, 0, F.dark, 24);
      cyl(g, 0.55, 0.55, 0.05, 0, 5.78, 0, h.fixtureMat('pendant', g, 0xfff6e8, 0xffd8a0), 24);
      return g;
    },
  },
  sideboard: {
    group: 'dining', label: 'Sideboard', sym: 'cabinet', sizes: { 1: { label: '6′ sideboard', w: 6, d: 1.6 } }, def: 1,
    name: () => 'Sideboard',
    build(h, v, s) {
      const { grp, box, F } = h, wood = h.mat(0x5a3b26, { roughness: 0.6 }), g = grp(0, 0, 0, 'Sideboard');
      box(g, s.w, 2.4, s.d, 0, 1.45, 0, wood);
      for (const x of [-1, 1]) box(g, 0.12, 0.25, s.d - 0.2, x * (s.w / 2 - 0.3), 0.125, 0, F.dark);
      for (let i = 1; i < 3; i++) box(g, 0.03, 2.2, 0.03, -s.w / 2 + i * s.w / 3, 1.45, s.d / 2 + 0.01, F.dark, { shadow: false });
      g.userData.main = wood; return g;
    },
  },
  bed: {
    group: 'bedroom', label: 'Bed', sym: 'bed',
    sizes: { single: { tag: 'Single', label: 'Single 3′3″ × 6′6″', w: 3.25, d: 6.5 }, double: { tag: 'Double', label: 'Double 4′6″ × 6′6″', w: 4.5, d: 6.5 }, queen: { tag: 'Queen', label: 'Queen 5′ × 6′9″', w: 5, d: 6.75 }, king: { tag: 'King', label: 'King 6′4″ × 6′9″', w: 6.33, d: 6.75 } }, def: 'queen',
    name: v => `${v[0].toUpperCase()}${v.slice(1)} bed`,
    build(h, v, s) {
      const { grp, box, F } = h, linen = h.mat(0xeae1d2, { roughness: 1 }), g = grp(0, 0, 0, this.name(v));
      const w = s.w, l = s.d;
      box(g, w + 0.2, 1.0, l, 0, 0.5, 0.1, F.walnut);
      box(g, w, 0.75, l - 0.3, 0, 1.38, 0.2, F.white);
      box(g, w + 0.05, 0.22, l * 0.62, 0, 1.86, l * 0.2, linen);
      box(g, w + 0.5, 3.6, 0.35, 0, 1.8, -l / 2 + 0.07, F.walnut);
      const np = w > 4 ? 2 : 1;
      for (let i = 0; i < np; i++) box(g, np === 2 ? w * 0.42 : w * 0.7, 0.4, 1.2, np === 2 ? (i ? 1 : -1) * w * 0.24 : 0, 1.95, -l / 2 + 1.05, F.cream);
      g.userData.main = linen; return g;
    },
  },
  bedside: {
    group: 'bedroom', label: 'Bedside table', sym: 'cabinet', sizes: { 1: { label: 'With lamp', w: 1.6, d: 1.4 } }, def: 1,
    name: () => 'Bedside table',
    build(h, v, s) {
      const { grp, box, cyl } = h, wood = h.mat(0x5a3b26, { roughness: 0.6 }), g = grp(0, 0, 0, 'Bedside table');
      box(g, s.w, 1.8, s.d, 0, 0.9, 0, wood);
      cyl(g, 0.25, 0.35, 0.9, 0, 2.25, 0, h.fixtureMat('lamp', g, 0xeae1d2), 18);
      g.userData.main = wood; return g;
    },
  },
  wardrobe: {
    group: 'bedroom', label: 'Wardrobe', sym: 'cabinet',
    sizes: { 4: { tag: '4′', label: '4′ wide', w: 4, d: 2 }, 6: { tag: '6′', label: '6′ wide', w: 6, d: 2 }, 8: { tag: '8′', label: '8′ wide', w: 8, d: 2 } }, def: 6,
    name: () => 'Wardrobe',
    build(h, v, s) {
      const { grp, box, F } = h, wood = h.mat(0xa77c52, { roughness: 0.6 }), g = grp(0, 0, 0, 'Wardrobe');
      box(g, s.w, 7.2, s.d, 0, 3.6, 0, wood);
      const n = Math.max(2, Math.round(s.w / 2));
      for (let i = 1; i < n; i++) box(g, 0.04, 6.8, 0.05, -s.w / 2 + i * (s.w / n), 3.6, s.d / 2 + 0.02, F.walnut, { shadow: false });
      for (let i = 0; i < n; i++) box(g, 0.05, 0.9, 0.08, -s.w / 2 + (i + 0.5) * (s.w / n) + (i % 2 ? -0.35 : 0.35) * (s.w / n) * 0.8, 3.6, s.d / 2 + 0.05, F.steel, { shadow: false });
      g.userData.main = wood; return g;
    },
  },
  dresser: {
    group: 'bedroom', label: 'Dresser', sym: 'cabinet', sizes: { 1: { label: 'With mirror', w: 4, d: 1.6 } }, def: 1,
    name: () => 'Dresser',
    build(h, v, s) {
      const { grp, box, F } = h, wood = h.mat(0xeae1d2, { roughness: 0.6 }), g = grp(0, 0, 0, 'Dresser');
      box(g, s.w, 2.6, s.d, 0, 1.3, 0, wood);
      for (let i = 1; i < 3; i++) box(g, s.w - 0.2, 0.03, 0.03, 0, i * 0.87, s.d / 2 + 0.01, F.dark, { shadow: false });
      box(g, 2.4, 3.0, 0.08, 0, 4.3, -s.d / 2 + 0.1, F.mirror);
      g.userData.main = wood; return g;
    },
  },
  bench: {
    group: 'bedroom', label: 'Bench', sym: 'cabinet', sizes: { 1: { label: 'End-of-bed bench', w: 4.5, d: 1.4 } }, def: 1,
    name: () => 'Bench',
    build(h, v, s) {
      const { grp, box, F } = h, fab = h.mat(0x9aa98a, { roughness: 1 }), g = grp(0, 0, 0, 'Bench');
      box(g, s.w, 0.5, s.d, 0, 1.35, 0, fab);
      for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(g, 0.12, 1.1, 0.12, a * (s.w / 2 - 0.15), 0.55, b * (s.d / 2 - 0.15), F.walnut);
      g.userData.main = fab; return g;
    },
  },
  desk: {
    group: 'work', label: 'Desk', sym: 'table',
    sizes: { 4: { tag: '4′', label: '4′ desk', w: 4, d: 2 }, 5: { tag: '5′', label: '5′ desk', w: 5, d: 2.5 } }, def: 4,
    name: () => 'Desk',
    build(h, v, s) {
      const { grp, box, F } = h, top = h.mat(0xa77c52, { roughness: 0.6 }), g = grp(0, 0, 0, 'Desk');
      box(g, s.w, 0.12, s.d, 0, 2.45, 0, top);
      for (const x of [-1, 1]) box(g, 0.1, 2.4, s.d - 0.2, x * (s.w / 2 - 0.1), 1.2, 0, F.frameDark);
      box(g, 1.6, 1.0, 0.08, 0, 3.4, -s.d / 2 + 0.3, F.dark);
      box(g, 0.3, 0.45, 0.1, 0, 2.7, -s.d / 2 + 0.3, F.dark);
      g.userData.main = top; return g;
    },
  },
  officechair: {
    group: 'work', label: 'Office chair', sym: 'chair', sizes: { 1: { label: 'Office chair', w: 2.2, d: 2.2 } }, def: 1,
    name: () => 'Office chair',
    build(h) {
      const { grp, box, cyl, F } = h, fab = h.mat(0x3b3c3f, { roughness: 0.9 }), g = grp(0, 0, 0, 'Office chair');
      cyl(g, 0.9, 0.9, 0.1, 0, 0.2, 0, F.dark, 5); cyl(g, 0.08, 0.08, 1.3, 0, 0.9, 0, F.steel, 8);
      box(g, 1.6, 0.3, 1.6, 0, 1.6, 0, fab); box(g, 1.5, 1.8, 0.2, 0, 2.7, -0.75, fab);
      g.userData.main = fab; return g;
    },
  },
  rug: {
    group: 'decor', label: 'Rug', sym: 'rug',
    sizes: { s58: { tag: '5×8', label: '5′ × 8′', w: 8, d: 5 }, s810: { tag: '8×10', label: '8′ × 10′', w: 10, d: 8 }, s912: { tag: '9×12', label: '9′ × 12′', w: 12, d: 9 }, r6: { tag: 'Round', label: 'Round 6′', w: 6, d: 6, shape: 'round' } }, def: 's58',
    name: (v, s) => (s.shape === 'round' ? 'Round rug' : `Rug ${s.tag}`),
    build(h, v, s) {
      const { grp, box, cyl } = h, m = h.mat(0xc9b9a3, { roughness: 1 }), border = h.mat(0x8f7f69, { roughness: 1 });
      const g = grp(0, 0, 0, this.name(v, s));
      if (s.shape === 'round') { cyl(g, s.w / 2, s.w / 2, 0.04, 0, 0.02, 0, border, 48).receiveShadow = true; cyl(g, s.w / 2 - 0.3, s.w / 2 - 0.3, 0.045, 0, 0.025, 0, m, 48).receiveShadow = true; }
      else { box(g, s.w, 0.04, s.d, 0, 0.02, 0, border, { shadow: false }); box(g, s.w - 0.6, 0.045, s.d - 0.6, 0, 0.025, 0, m, { shadow: false }); }
      g.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; } });
      g.userData.main = m; return g;
    },
  },
  plant: {
    group: 'decor', label: 'Plant', sym: 'plant', shape: 'round',
    sizes: { s: { tag: 'Small', label: 'Small', w: 1.2, d: 1.2 }, l: { tag: 'Tall', label: 'Tall', w: 2.2, d: 2.2 } }, def: 'l',
    name: v => (v === 'l' ? 'Tall plant' : 'Plant'),
    build(h, v) {
      const { grp, cyl, F } = h, g = grp(0, 0, 0, this.name(v)), k = v === 'l' ? 1.4 : 0.7;
      const pot = h.mat(0xb9a58f, { roughness: 0.8 });
      cyl(g, 0.5 * k, 0.38 * k, 1.1 * k, 0, 0.55 * k, 0, pot, 20);
      const leaf = new h.THREE.Mesh(new h.THREE.IcosahedronGeometry(0.8 * k, 1), F.leaf);
      leaf.position.y = 2.1 * k; leaf.scale.set(1, v === 'l' ? 1.7 : 1.2, 1); leaf.castShadow = true; g.add(leaf);
      g.userData.main = pot; return g;
    },
  },
  mirror: {
    group: 'decor', label: 'Floor mirror', sym: 'cabinet', sizes: { 1: { label: 'Leaning mirror', w: 2.2, d: 0.6 } }, def: 1,
    name: () => 'Floor mirror',
    build(h, v, s) {
      const { grp, box, F } = h, frame = h.mat(0xa77c52, { roughness: 0.6 }), g = grp(0, 0, 0, 'Floor mirror');
      box(g, s.w, 6, 0.15, 0, 3, 0, frame); box(g, s.w - 0.3, 5.7, 0.05, 0, 3, 0.09, F.mirror, { shadow: false });
      g.userData.main = frame; return g;
    },
  },
  island: {
    group: 'kitchen', label: 'Kitchen island', sym: 'cabinet', sizes: { 6: { tag: '6′', label: '6′ × 3′', w: 6, d: 3 }, 8: { tag: '8′', label: '8′ × 3′6″', w: 8, d: 3.5 } }, def: 6,
    name: () => 'Kitchen island',
    build(h, v, s) {
      const { grp, box, F } = h, body = h.mat(0x2f3a35, { roughness: 0.5 }), g = grp(0, 0, 0, 'Kitchen island');
      box(g, s.w, 2.85, s.d - 0.8, 0, 1.425, -0.4, body);
      box(g, s.w + 0.2, 0.12, s.d, 0, 2.91, 0, F.counterTop);
      g.userData.main = body; return g;
    },
  },
  stool: {
    group: 'kitchen', label: 'Bar stool', sym: 'round', shape: 'round', sizes: { 1: { label: 'Counter height', w: 1.4, d: 1.4 } }, def: 1,
    name: () => 'Bar stool',
    build(h) {
      const { grp, cyl, F } = h, seat = h.mat(0xa77c52, { roughness: 0.6 }), g = grp(0, 0, 0, 'Bar stool');
      cyl(g, 0.6, 0.6, 0.15, 0, 2.15, 0, seat, 24); cyl(g, 0.06, 0.06, 2.1, 0, 1.05, 0, F.dark, 8);
      cyl(g, 0.5, 0.5, 0.05, 0, 0.03, 0, F.dark, 20); cyl(g, 0.42, 0.42, 0.04, 0, 0.8, 0, F.steel, 20);
      g.userData.main = seat; return g;
    },
  },
};

export const sizeOf = (t, v) => { const c = CATALOG[t]; return c && (c.sizes[v] || c.sizes[c.def]); };
export const nameOf = (t, v) => { const c = CATALOG[t]; return c.name(v ?? c.def, sizeOf(t, v)); };

/* a little top-down symbol for the catalog card, drawn to scale inside 64 × 44 */
export function symbol(t, v) {
  const c = CATALOG[t], s = sizeOf(t, v);
  if (c.sym === 'dining') return diningSym(v, s);
  const sc = Math.min(54 / s.w, 36 / s.d), w = s.w * sc, d = s.d * sc;
  const x = 32 - w / 2, y = 22 - d / 2, st = 'fill="none" stroke="currentColor" stroke-width="1.4"';
  const round = (s.shape || c.shape) === 'round';
  let inner = '';
  switch (c.sym) {
    case 'sofa': inner = `<rect x="${x}" y="${y}" width="${w}" height="${d * 0.25}" ${st}/><rect x="${x}" y="${y}" width="${w * 0.1}" height="${d}" ${st}/><rect x="${x + w * 0.9}" y="${y}" width="${w * 0.1}" height="${d}" ${st}/>`; break;
    case 'lsofa': { const cw = 3 * sc, sg = v === 'l'; inner = `<path d="M${x} ${y}h${w}v${d}h${sg ? -(w - cw) : -cw}${sg ? `v${-(d - 3 * sc)}h${-cw}` : `v${-(d - 3 * sc)}h${-(w - cw)}`}z" ${st}/>`; return svg(inner); }
    case 'bed': inner = `<rect x="${x}" y="${y}" width="${w}" height="${d * 0.06 + 2}" fill="currentColor"/><rect x="${x + w * 0.1}" y="${y + d * 0.12}" width="${w * 0.8}" height="${d * 0.14}" rx="2" ${st}/><line x1="${x}" y1="${y + d * 0.4}" x2="${x + w}" y2="${y + d * 0.4}" ${st}/>`; break;
    case 'rug': inner = round ? `<circle cx="32" cy="22" r="${w / 2 - 3}" ${st} stroke-dasharray="2 2"/>` : `<rect x="${x + 3}" y="${y + 3}" width="${w - 6}" height="${d - 6}" ${st} stroke-dasharray="2 2"/>`; break;
    case 'plant': inner = `<circle cx="32" cy="22" r="${w * 0.22}" fill="currentColor" opacity=".5"/>`; break;
    case 'lamp': inner = `<circle cx="32" cy="22" r="${w * 0.18}" fill="currentColor"/>`; break;
    case 'chair': inner = `<rect x="${x}" y="${y}" width="${w}" height="${d * 0.2}" fill="currentColor" opacity=".6"/>`; break;
    case 'cabinet': inner = `<line x1="${x}" y1="${y + d - 1.5}" x2="${x + w}" y2="${y + d - 1.5}" ${st}/>`; break;
  }
  const outer = round ? `<circle cx="32" cy="22" r="${w / 2}" ${st}/>` : `<rect x="${x}" y="${y}" width="${w}" height="${d}" rx="1.5" ${st}/>`;
  return svg(outer + inner);
}
function diningSym(v, s) {
  const st = 'fill="none" stroke="currentColor" stroke-width="1.4"';
  const W = s.w + (v == 4 ? 0.4 : 3.2), D = s.d + 3.2, sc = Math.min(58 / W, 40 / D), tw = s.w * sc, td = s.d * sc, ch = 1.5 * sc;
  const chair = (cx, cy) => `<rect x="${cx - ch / 2}" y="${cy - ch / 2}" width="${ch}" height="${ch}" rx="1.5" ${st}/>`;
  if (v == 2) return svg(`<circle cx="32" cy="22" r="${tw / 2}" ${st}/>${chair(32, 22 - tw / 2 - ch / 2 + 2)}${chair(32, 22 + tw / 2 + ch / 2 - 2)}`);
  let b = `<rect x="${32 - tw / 2}" y="${22 - td / 2}" width="${tw}" height="${td}" ${st}/>`;
  const n = v == 4 ? 2 : (v - 2) / 2;
  for (let i = 0; i < n; i++) { const cx = 32 - tw / 2 + (i + 0.5) * tw / n; b += chair(cx, 22 - td / 2 - ch / 2 + 1) + chair(cx, 22 + td / 2 + ch / 2 - 1); }
  if (v != 4) b += chair(32 - tw / 2 - ch / 2 + 1, 22) + chair(32 + tw / 2 + ch / 2 - 1, 22);
  return svg(b);
}
const svg = body => `<svg viewBox="0 0 64 44" width="64" height="44" aria-hidden="true">${body}</svg>`;

/* designer palettes */
export const FABRICS = [
  ['Oatmeal', 0xd9cdb8], ['Linen', 0xeae1d2], ['Chalk', 0xf4f2ee], ['Sage', 0x9aa98a], ['Forest', 0x2f4f3f],
  ['Dusty blue', 0x7d93a8], ['Navy', 0x2c3e74], ['Terracotta', 0xb8643f], ['Rust', 0x8f3f24], ['Mustard', 0xd0a23c],
  ['Blush', 0xd8a99a], ['Plum', 0x5e3a4f], ['Charcoal', 0x3b3c3f], ['Black', 0x1d1d1f], ['Walnut', 0x5a3b26], ['Oak', 0xa77c52],
];
export const PAINTS = [
  ['Warm white', 0xf4efe8], ['Chalk', 0xeceae4], ['Greige', 0xd6cdbf], ['Mushroom', 0xbfb2a2], ['Sage', 0xb7c1a6],
  ['Eucalyptus', 0x98ab9c], ['Dusty blue', 0xa9b8c6], ['Navy', 0x3c4a63], ['Blush', 0xe3c4b8], ['Terracotta', 0xc98b6b],
  ['Ochre', 0xd9b26a], ['Olive', 0x8a8a5c], ['Charcoal', 0x55575a],
];
