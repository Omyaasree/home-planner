// Floor editor: draw, move, resize and re-tile the floor pieces of a layout (Edit → Floors).
// Works like the wall editor: top view, left-drag edits, right-drag pans, scroll zooms.
// Changes preview live; Done stores them with the layout and reloads the page so the room labels,
// lights, walk-through map and furniture rooms are all rebuilt from the new floors.
import { formatFtIn, parseFtIn } from './editor.js';

const ACCENT = '#e8822a';
const GRID = 0.5;            // ft
const EDGE_SNAP = 0.6;       // ft — snap to other floors' edges and wall ends
const MIN_SIZE = 1;          // ft
const HANDLE_PX = 13;
const UNDO_MAX = 100;
const DEFAULT_NAME = { wood: 'Room', tile: 'Room', kitchen: 'Kitchen', bath: 'Bathroom', deck: 'Balcony', carpet: 'Den' };

const CSS = `
#flEditor{position:fixed;top:var(--below,70px);right:16px;width:276px;max-height:calc(100% - var(--below,70px) - 16px);overflow:auto;box-sizing:border-box;
  background:rgba(43,31,24,.9);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);
  border:1px solid rgba(255,255,255,.12);border-radius:14px;padding:16px 16px 14px;color:#f6efe7;z-index:6;display:none;font-size:13px}
#flEditor.show{display:block}
#flEditor .t{display:flex;align-items:center;justify-content:space-between}
#flEditor .t b{font-size:16px;font-weight:600}
#flEditor h2{font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#c9b8a8;margin:15px 0 7px;font-weight:600}
#flEditor .seg{display:flex;gap:5px}
#flEditor .seg button{flex:1;padding:6px 4px}
#flEditor button.on{background:${ACCENT};border-color:${ACCENT};color:#fff}
#flEditor .row{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:6px 0}
#flEditor .row > span{color:#d9cbbd;font-size:12px}
#flEditor input[type=text],#flEditor select{background:rgba(0,0,0,.28);color:#fff;border:1px solid rgba(255,255,255,.15);
  border-radius:7px;padding:5px 8px;font:inherit;font-size:12.5px;width:138px;box-sizing:border-box;outline:none}
#flEditor input[type=text]:focus,#flEditor select:focus{border-color:${ACCENT}}
#flEditor select option{background:#2b1f18}
#flEditor input.bad{border-color:#e5484d;background:rgba(229,72,77,.3)}
#flEditor .mats{display:grid;grid-template-columns:repeat(3,1fr);gap:5px}
#flEditor .mat{display:flex;flex-direction:column;align-items:stretch;gap:3px;padding:4px;font-size:10.5px;border-radius:8px}
#flEditor .mat i{display:block;height:26px;border-radius:5px;background-size:48px 48px;box-shadow:inset 0 0 0 1px rgba(0,0,0,.3)}
#flEditor .mat.on{background:rgba(232,130,42,.25);border-color:${ACCENT};color:#fff}
#flEditor .empty{color:#b9a898;font-size:12px;font-style:italic;padding:2px 0}
#flEditor .sum{font-size:11.5px;color:#d9cbbd;margin-top:6px}
#flEditor .btns{display:flex;flex-wrap:wrap;gap:5px;margin-top:8px}
#flEditor .btns button{padding:5px 9px;font-size:12px}
#flEditor button.danger{background:rgba(200,60,50,.22);border-color:rgba(229,90,77,.55);color:#ffc2b8}
#flEditor button:disabled{opacity:.4;cursor:default}
#flEditor .end{display:grid;grid-template-columns:1fr 1.4fr;gap:6px;margin-top:14px}
#flEditor .end .ok{background:${ACCENT};border-color:${ACCENT};color:#fff;font-weight:600}
#flEditor .hint{font-size:11px;line-height:1.55;color:#b9a898;margin-top:12px}
#flEditor .hint b{color:#e8dccf;font-weight:600}
#flEditor .warn{font-size:11.5px;line-height:1.45;color:#ffd2a6;margin-top:8px;display:none;padding:7px 9px;border-radius:8px;background:rgba(255,170,90,.12)}
#flEditor .warn button.link,#flEditor .note button.link{all:unset;cursor:pointer;color:#ffb26b;font-weight:600}
#flEditor .warn button.link:hover,#flEditor .note button.link:hover{text-decoration:underline}
#flEditor .note{font-size:11.5px;line-height:1.5;color:#c9b8a8;margin:6px 0 2px}
#flEditor .note b{color:#f6efe7;font-weight:600}
#flLabels{position:fixed;inset:0;pointer-events:none;z-index:4;overflow:hidden;display:none}
#flLabels.show{display:block}
#flLabels div{position:absolute;transform:translate(-50%,-50%);white-space:nowrap;text-align:center;font-size:11px;line-height:1.25;
  padding:3px 7px;border-radius:6px;background:rgba(30,22,17,.72);color:#f6efe7}
#flLabels div small{display:block;color:#d9cbbd;font-size:10px}
#flLabels div.sel{background:${ACCENT};color:#fff}
#flLabels div.sel small{color:#fff}
#flLabels div.dim{background:rgba(232,130,42,.92);color:#fff;font-size:10.5px;padding:2px 6px}
`;

export function initFloorEditor(api) {
  const { THREE, camera, controls, renderer, scene } = api;
  const canvas = renderer.domElement;
  const style = document.createElement('style'); style.textContent = CSS; document.head.appendChild(style);

  const M = api.materials;
  const panel = document.createElement('aside');
  panel.id = 'flEditor';
  panel.innerHTML = `
<div class="t"><b>Floor areas</b><button data-act="cancel" title="Close without changes">✕</button></div>
<div class="note">Rooms, balconies and stairs on the <b data-k="storey"></b>.
  To build a new storey on top, use <button data-act="storey" class="link">＋ Add a floor above</button>.</div>
<h2>Tools</h2>
<div class="seg"><button data-tool="select">Select / Move</button><button data-tool="add">＋ Add area</button><button data-tool="stairs">＋ Add stairs</button></div>
<h2 data-k="matH">Material for new areas</h2>
<div class="mats">${Object.entries(M).map(([k, n]) => `<button class="mat" data-mat="${k}"><i style="background-image:url(${api.swatch(k)})"></i>${n}</button>`).join('')}</div>
<h2>Selected area</h2>
<div class="empty" data-k="empty">Click an area to select it, or use ＋ Add area and drag out a rectangle.</div>
<div data-k="insp">
  <div class="row"><span>Name</span><input type="text" data-k="name" maxlength="40" spellcheck="false" autocomplete="off"></div>
  <div class="row"><span>Kind</span><select data-k="kind"><option value="">Indoor room</option><option value="balcony">Balcony / terrace (open sky)</option><option value="stairs">Staircase (up to the floor above)</option></select></div>
  <div class="row" data-k="dirRow"><span>Goes up towards</span><select data-k="dir"><option value="n">the top of the plan ↑</option><option value="s">the bottom ↓</option><option value="e">the right →</option><option value="w">the left ←</option></select></div>
  <div class="row"><span data-k="wl">Width (left–right)</span><input type="text" data-k="w" spellcheck="false" autocomplete="off"></div>
  <div class="row"><span data-k="dl">Depth (top–bottom)</span><input type="text" data-k="d" spellcheck="false" autocomplete="off"></div>
  <div class="row"><span>Area</span><span data-k="area"></span></div>
  <div class="btns">
    <button data-act="dup">Duplicate</button><button data-act="front">Bring to front</button><button data-act="del" class="danger">Delete</button>
  </div>
</div>
<div class="sum" data-k="sum"></div>
<div class="warn" data-k="warn"></div>
<h2>History</h2>
<div class="btns"><button data-act="undo">Undo</button><button data-act="reset">Reset to the plan's floors</button><button data-act="clear" class="danger">Remove all</button></div>
<div class="end"><button data-act="cancel">Cancel</button><button data-act="done" class="ok">Done — apply</button></div>
<div class="hint">
  <b>＋ Add area</b>: drag a rectangle on the ground (keeps adding until <b>Esc</b>) ·
  <b>＋ Add stairs</b>: drag out a flight (about 3½′ × 13′) — it rises to the floor above and cuts a stairwell in it ·
  <b>Click</b> a floor to select it · <b>drag</b> it to move · drag the <b>orange handles</b> to resize ·
  edges snap to other floors and walls (hold <b>Alt</b> for free placement) · <b>arrow keys</b> nudge 6″ ·
  <b>Delete</b> removes · <b>⌘/Ctrl+Z</b> undo · right-drag pans, scroll zooms.
  Overlapping floors are fine — the one in front shows (e.g. a rug of tiles on a wood floor).
</div>`;
  document.body.appendChild(panel);

  // every field gets its row's label as its accessible name (the labels are plain text beside them)
  panel.querySelectorAll('.row').forEach(r => { const f = r.querySelector('input,select'), t = r.querySelector(':scope > span'); if (f && t && !f.hasAttribute('aria-label')) f.setAttribute('aria-label', t.textContent.trim()); });
  const el = {};
  panel.querySelectorAll('[data-k]').forEach(n => { el[n.dataset.k] = n; });
  const layer = document.createElement('div'); layer.id = 'flLabels'; document.body.appendChild(layer);

  // ---------- state ----------
  let committing = false;                              // Done was pressed: the page is reloading with the new floors
  let editing = false, pieces = [], startSig = '', selId = null, tool = 'select', drag = null, newMat = 'wood';
  const undoStack = [];
  const fresh = new Set();     // floors drawn in this session: their default name follows the material
  const sig = () => JSON.stringify(pieces.map(p => [p.id, p.name, p.r, p.floor, p.type || '', p.dir || '']));
  const sel = () => pieces.find(p => p.id === selId) || null;
  // (only the plain data: the 3D preview hangs materials on the pieces, which must not be copied)
  const plain = p => ({ id: p.id, name: p.name, r: [...p.r], floor: p.floor, ...(p.type ? { type: p.type } : {}), ...(p.dir ? { dir: p.dir } : {}) });
  const pushUndo = () => { undoStack.push(JSON.stringify({ pieces: pieces.map(plain), selId })); if (undoStack.length > UNDO_MAX) undoStack.shift(); };
  const r3 = v => Math.round(v * 1000) / 1000;
  const newId = () => 'f' + Date.now().toString(36).slice(-4) + Math.random().toString(36).slice(2, 6);

  // ---------- overlay: outlines, handles, add preview ----------
  const over = new THREE.Group(); over.visible = false; scene.add(over);
  const lineMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, depthTest: false });
  const selLineMat = new THREE.LineBasicMaterial({ color: 0xe8822a, depthTest: false });
  const outlines = new THREE.Group(); over.add(outlines);
  const rectPts = (r, y) => [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]].map(([x, z]) => new THREE.Vector3(x, y, z));
  function drawOutlines() {
    outlines.children.forEach(o => o.geometry.dispose()); outlines.clear();
    for (const p of pieces) {
      const L = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(rectPts(p.r, 0.08)), p.id === selId ? selLineMat : lineMat);
      L.renderOrder = p.id === selId ? 12 : 11; outlines.add(L);
    }
  }
  const handleMat = new THREE.MeshBasicMaterial({ color: 0xe8822a, depthTest: false });
  const handleGeo = new THREE.BoxGeometry(0.55, 0.05, 0.55);
  const HANDLES = [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]];
  const handles = HANDLES.map(([sx, sz]) => { const h = new THREE.Mesh(handleGeo, handleMat); h.renderOrder = 13; h.userData = { sx, sz }; over.add(h); return h; });
  const ghostMat = new THREE.MeshBasicMaterial({ color: 0xe8822a, transparent: true, opacity: 0.35, depthTest: false, side: THREE.DoubleSide });
  const ghost = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), ghostMat); ghost.rotation.x = -Math.PI / 2; ghost.renderOrder = 12; ghost.visible = false; over.add(ghost);
  const cursorDot = new THREE.Mesh(new THREE.CircleGeometry(0.28, 16), new THREE.MeshBasicMaterial({ color: 0xe8822a, depthTest: false }));
  cursorDot.rotation.x = -Math.PI / 2; cursorDot.renderOrder = 14; cursorDot.visible = false; over.add(cursorDot);

  function placeHandles() {
    const p = sel();
    handles.forEach(h => { h.visible = !!p && tool === 'select'; });
    if (!p) return;
    const [x0, z0, x1, z1] = p.r;
    for (const h of handles) {
      const { sx, sz } = h.userData;
      h.position.set(sx < 0 ? x0 : sx > 0 ? x1 : (x0 + x1) / 2, 0.1, sz < 0 ? z0 : sz > 0 ? z1 : (z0 + z1) / 2);
    }
  }

  // ---------- geometry helpers ----------
  const raycaster = new THREE.Raycaster(), ndc = new THREE.Vector2(), tmpV = new THREE.Vector3();
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  function planePoint(e) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const p = raycaster.ray.intersectPlane(ground, new THREE.Vector3());
    return p ? { x: p.x, z: p.z } : null;
  }
  function toScreen(x, y, z) {
    tmpV.set(x, y, z).project(camera);
    const r = canvas.getBoundingClientRect();
    return { x: r.left + ((tmpV.x + 1) / 2) * r.width, y: r.top + ((1 - tmpV.y) / 2) * r.height, z: tmpV.z };
  }
  // edges to snap to: other floors' sides, wall ends and duct sides
  function snapLines(skipId) {
    const xs = [], zs = [];
    for (const p of pieces) if (p.id !== skipId) { xs.push(p.r[0], p.r[2]); zs.push(p.r[1], p.r[3]); }
    for (const w of api.walls()) { xs.push(w.x1, w.x2); zs.push(w.z1, w.z2); }
    for (const d of api.ducts()) { xs.push(d[0], d[2]); zs.push(d[1], d[3]); }
    return { xs, zs };
  }
  // nearest snap line within tolerance → { v, d }, or null
  function nearest(v, lines) {
    let best = null;
    for (const c of lines) { const d = Math.abs(c - v); if (d < EDGE_SNAP && (!best || d < best.d)) best = { v: c, d }; }
    return best;
  }
  const grid = v => Math.round(v / GRID) * GRID;
  function snapPt(p, free, skipId) {
    if (free) return { x: r3(p.x), z: r3(p.z) };
    const L = snapLines(skipId);
    return { x: r3(nearest(p.x, L.xs)?.v ?? grid(p.x)), z: r3(nearest(p.z, L.zs)?.v ?? grid(p.z)) };
  }
  // move by d along one axis: snap whichever edge lands closest to a snap line, else the grid
  function snapShift(a, b, d, lines, free) {
    if (free) return d;
    const na = nearest(a + d, lines), nb = nearest(b + d, lines);
    const best = na && (!nb || na.d <= nb.d) ? na.v - a : nb ? nb.v - b : null;
    return best ?? grid(a + d) - a;
  }
  function pieceAt(pt) {
    for (let i = pieces.length - 1; i >= 0; i--) {
      const [x0, z0, x1, z1] = pieces[i].r;
      if (pt.x >= x0 && pt.x <= x1 && pt.z >= z0 && pt.z <= z1) return pieces[i];
    }
    return null;
  }
  function pickHandle(e) {
    if (!sel() || tool !== 'select') return null;
    let best = null, bd = HANDLE_PX;
    for (const h of handles) {
      const s = toScreen(h.position.x, h.position.y, h.position.z);
      const d = Math.hypot(s.x - e.clientX, s.y - e.clientY);
      if (s.z <= 1 && d < bd) { bd = d; best = h.userData; }
    }
    return best;
  }
  const uniqueName = base => {
    const names = new Set(pieces.map(p => p.name));
    if (!names.has(base)) return base;
    let n = 2; while (names.has(`${base} ${n}`)) n++;
    return `${base} ${n}`;
  };

  // ---------- changes ----------
  function changedAll() { api.preview(pieces); drawOutlines(); placeHandles(); refresh(); }
  function changedOne(p) { api.previewOne(p, pieces); drawOutlines(); placeHandles(); refresh(); }
  function select(id) { selId = id; drawOutlines(); placeHandles(); refresh(); }
  function setTool(t) {
    tool = t;
    panel.querySelectorAll('[data-tool]').forEach(b => b.classList.toggle('on', b.dataset.tool === t));
    canvas.style.cursor = t === 'add' || t === 'stairs' ? 'crosshair' : '';
    ghost.visible = false; cursorDot.visible = false;
    placeHandles(); refresh();
  }
  function setMat(k) {
    newMat = k;
    const p = sel();
    if (p && p.floor !== k) {
      pushUndo();
      const wasDefault = fresh.has(p.id) && (!p.name || p.name.replace(/ \d+$/, '') === DEFAULT_NAME[p.floor]);
      p.floor = k;
      if (k === 'deck' && !p.type) p.type = 'balcony';
      else if (k !== 'deck' && p.type === 'balcony' && wasDefault) delete p.type;
      if (wasDefault) p.name = uniqueName(DEFAULT_NAME[k]);
      changedAll();
    } else refresh();
  }
  function deleteSel() {
    const p = sel(); if (!p) return;
    pushUndo(); pieces = pieces.filter(x => x !== p); selId = null; changedAll();
  }
  function undo() {
    const s = undoStack.pop(); if (!s) return;
    const o = JSON.parse(s); pieces = o.pieces; selId = o.selId; changedAll();
  }

  // ---------- inspector ----------
  function refresh() {
    const p = sel();
    el.insp.style.display = p ? '' : 'none';
    el.empty.style.display = p ? 'none' : '';
    el.matH.textContent = p ? 'Material (selected area)' : 'Material for new areas';
    const active = p ? p.floor : newMat;
    panel.querySelectorAll('[data-mat]').forEach(b => b.classList.toggle('on', b.dataset.mat === active));
    if (p) {
      const w = p.r[2] - p.r[0], d = p.r[3] - p.r[1];
      if (document.activeElement !== el.name) el.name.value = p.name;
      el.kind.value = p.type === 'balcony' || p.type === 'stairs' ? p.type : '';
      el.dirRow.style.display = p.type === 'stairs' ? '' : 'none';
      el.dir.value = p.dir || 'n';
      // stairs: say which size is the width across the flight and which is the length it climbs over
      const across = p.type === 'stairs' && (p.dir === 'e' || p.dir === 'w') ? 'd' : 'w';
      el.wl.textContent = p.type !== 'stairs' ? 'Width (left–right)' : across === 'w' ? 'Stair width' : 'Length (climb)';
      el.dl.textContent = p.type !== 'stairs' ? 'Depth (top–bottom)' : across === 'd' ? 'Stair width' : 'Length (climb)';
      if (document.activeElement !== el.w) el.w.value = formatFtIn(w);
      if (document.activeElement !== el.d) el.d.value = formatFtIn(d);
      el.area.textContent = `${Math.round(w * d).toLocaleString()} sq.ft`;
    }
    const inside = api.unionArea(pieces.filter(x => x.type !== 'balcony').map(x => x.r));
    const flights = pieces.filter(x => x.type === 'stairs').length;
    const out = api.unionArea(pieces.filter(x => x.type === 'balcony').map(x => x.r));
    el.sum.textContent = `${pieces.length} area${pieces.length === 1 ? '' : 's'} · ${Math.round(inside).toLocaleString()} sq.ft indoors${out ? ` · ${Math.round(out)} sq.ft outdoors` : ''}${flights ? ` · ${flights} stair${flights > 1 ? 's' : ''} up` : ''}`;
    const warns = [];
    if (!pieces.length) warns.push('No areas left: add at least one before you apply.');
    const sp = sel();
    if (sp?.type === 'stairs') {                         // a flight climbs a full storey (10 ft): it needs a long run
      const run = sp.dir === 'e' || sp.dir === 'w' ? sp.r[2] - sp.r[0] : sp.r[3] - sp.r[1];
      if (run < 9) warns.push(`These stairs are only ${formatFtIn(run)} long, so they're very steep. A flight that climbs one floor needs about 12–14 ft.`);
    }
    if (flights && !api.hasAbove()) warns.push('There’s no floor above yet for these stairs to reach. <button class="link" data-act="storey">＋ Add a floor above</button>');
    el.warn.style.display = warns.length ? 'block' : 'none';
    el.warn.innerHTML = warns.join('<br><br>');
    panel.querySelector('[data-act="undo"]').disabled = !undoStack.length;
    panel.querySelector('[data-act="done"]').disabled = !pieces.length;
  }
  function applySize(key) {
    const p = sel(); if (!p) return;
    const input = el[key], v = parseFtIn(input.value);
    if (v == null || v < MIN_SIZE || v > 300) { input.classList.add('bad'); setTimeout(() => input.classList.remove('bad'), 700); return; }
    const cur = key === 'w' ? p.r[2] - p.r[0] : p.r[3] - p.r[1];
    if (Math.abs(cur - v) < 1e-4) return;
    pushUndo();
    if (key === 'w') p.r[2] = r3(p.r[0] + v); else p.r[3] = r3(p.r[1] + v);   // the top-left corner stays put
    changedOne(p);
  }
  for (const k of ['w', 'd', 'name']) {
    el[k].addEventListener('keydown', e => {
      if (e.key === 'Enter') { e.preventDefault(); el[k].blur(); }
      else if (e.key === 'Escape') { el[k].dataset.cancel = '1'; el[k].blur(); }
      e.stopPropagation();
    });
    el[k].addEventListener('focus', () => { el[k].dataset.shown = el[k].value; });
    el[k].addEventListener('blur', () => {
      if (el[k].dataset.cancel) { delete el[k].dataset.cancel; refresh(); return; }
      if (el[k].value === el[k].dataset.shown) { refresh(); return; }   // untouched: don't round it to the inch shown
      if (k === 'name') {
        const p = sel(), v = el.name.value.trim().slice(0, 40);
        if (p && v !== p.name) { pushUndo(); p.name = v; refresh(); }
      } else applySize(k);
      refresh();
    });
  }
  el.kind.addEventListener('change', () => {
    const p = sel(); if (!p) return;
    pushUndo();
    if (el.kind.value) p.type = el.kind.value; else delete p.type;
    if (p.type === 'stairs') p.dir ||= p.r[3] - p.r[1] >= p.r[2] - p.r[0] ? 'n' : 'e'; else delete p.dir;
    changedAll();
  });
  el.dir.addEventListener('change', () => {
    const p = sel(); if (!p || p.type !== 'stairs') return;
    pushUndo(); p.dir = el.dir.value; changedAll();
  });

  panel.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.tool) return setTool(b.dataset.tool);
    if (b.dataset.mat) return setMat(b.dataset.mat);
    const p = sel();
    switch (b.dataset.act) {
      case 'dup': if (p) {
        pushUndo();
        const c = { ...p, id: newId(), r: [p.r[0] + 1, p.r[1] + 1, p.r[2] + 1, p.r[3] + 1], name: uniqueName(p.name.replace(/ \d+$/, '') || DEFAULT_NAME[p.floor]) };
        pieces.push(c); selId = c.id; changedAll();
      } break;
      case 'front': if (p && pieces[pieces.length - 1] !== p) { pushUndo(); pieces = [...pieces.filter(x => x !== p), p]; changedAll(); } break;
      case 'del': deleteSel(); break;
      case 'undo': undo(); break;
      case 'reset': pushUndo(); pieces = api.planPieces(); selId = null; changedAll(); break;
      case 'clear': if (pieces.length) { pushUndo(); pieces = []; selId = null; changedAll(); } break;
      case 'cancel': exit(false); break;
      case 'done': exit(true); break;
      case 'storey': api.addStorey(); break;
    }
  });

  // ---------- pointer ----------
  function onDown(e) {
    if (!editing || e.button !== 0) return;
    const pt = planePoint(e); if (!pt) return;
    if (tool === 'add' || tool === 'stairs') {
      const a = snapPt(pt, e.altKey, null);
      drag = { kind: 'add', a, b: a, pointerId: e.pointerId };
    } else {
      const h = pickHandle(e);
      if (h) drag = { kind: 'resize', h, orig: [...sel().r], pointerId: e.pointerId };
      else {
        const p = pieceAt(pt);
        if (!p) { select(null); return; }
        if (p.id !== selId) select(p.id);
        drag = { kind: 'move', start: pt, orig: [...p.r], sx: e.clientX, sy: e.clientY, pointerId: e.pointerId };
      }
    }
    try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
    e.preventDefault();
  }
  function onMove(e) {
    if (!editing) return;
    const pt = planePoint(e);
    if (!drag) {
      if ((tool === 'add' || tool === 'stairs') && pt) { const s = snapPt(pt, e.altKey, null); cursorDot.position.set(s.x, 0.12, s.z); cursorDot.visible = true; }
      else canvas.style.cursor = pickHandle(e) ? 'grab' : pt && pieceAt(pt) ? 'pointer' : '';
      return;
    }
    if (!pt) return;
    if (drag.kind === 'add') {
      drag.b = snapPt(pt, e.altKey, null);
      const { a, b } = drag, w = Math.abs(b.x - a.x), d = Math.abs(b.z - a.z);
      ghost.visible = w > 0.01 && d > 0.01;
      ghost.scale.set(Math.max(w, 0.01), Math.max(d, 0.01), 1);
      ghost.position.set((a.x + b.x) / 2, 0.1, (a.z + b.z) / 2);
      cursorDot.position.set(b.x, 0.12, b.z);
      return;
    }
    const p = sel(); if (!p) return;
    const o = drag.orig, L = snapLines(p.id);
    let r;
    if (drag.kind === 'move') {
      if (!drag.changed && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 3) return;
      const dx = snapShift(o[0], o[2], pt.x - drag.start.x, L.xs, e.altKey), dz = snapShift(o[1], o[3], pt.z - drag.start.z, L.zs, e.altKey);
      r = [o[0] + dx, o[1] + dz, o[2] + dx, o[3] + dz].map(r3);
    } else {
      const s = snapPt(pt, e.altKey, p.id), { sx, sz } = drag.h;
      r = [...o];
      if (sx < 0) r[0] = Math.min(s.x, o[2] - MIN_SIZE); if (sx > 0) r[2] = Math.max(s.x, o[0] + MIN_SIZE);
      if (sz < 0) r[1] = Math.min(s.z, o[3] - MIN_SIZE); if (sz > 0) r[3] = Math.max(s.z, o[1] + MIN_SIZE);
      r = r.map(r3);
    }
    if (r.join() === p.r.join()) return;
    if (!drag.changed) { pushUndo(); drag.changed = true; }
    p.r = r;
    changedOne(p);
  }
  function onUp(e) {
    if (!drag || (drag.pointerId != null && e.pointerId !== drag.pointerId)) return;
    try { canvas.releasePointerCapture(drag.pointerId); } catch (_) { /* ignore */ }
    if (drag.kind === 'add') {
      ghost.visible = false;
      const { a, b } = drag;
      const r = [Math.min(a.x, b.x), Math.min(a.z, b.z), Math.max(a.x, b.x), Math.max(a.z, b.z)].map(r3);
      if (r[2] - r[0] >= MIN_SIZE && r[3] - r[1] >= MIN_SIZE) {
        pushUndo();
        const p = tool === 'stairs'
          ? { id: newId(), name: uniqueName('Stairs'), r, floor: 'wood', type: 'stairs', dir: r[3] - r[1] >= r[2] - r[0] ? 'n' : 'e' }
          : { id: newId(), name: uniqueName(DEFAULT_NAME[newMat] || 'Room'), r, floor: newMat, ...(newMat === 'deck' ? { type: 'balcony' } : {}) };
        pieces.push(p); fresh.add(p.id); selId = p.id; changedAll();
      }
    }
    drag = null;
    refresh();
  }
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);
  canvas.addEventListener('pointerleave', () => { if (editing && !drag) cursorDot.visible = false; });
  canvas.addEventListener('contextmenu', e => { if (editing) e.preventDefault(); });

  window.addEventListener('keydown', e => {
    if (!editing || committing || document.querySelector('#modal.show, #gallery.show, #tabPause')) return;   // a dialog is in front
    const tag = e.target?.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
    const p = sel();
    if (!p && e.key.startsWith('Arrow')) { e.preventDefault(); e.stopPropagation(); return; }   // arrows never leave the editor
    if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); }
    else if ((e.key === 'Delete' || e.key === 'Backspace') && p) { e.preventDefault(); deleteSel(); }
    else if (e.key === 'Escape') { if (tool !== 'select') setTool('select'); else select(null); }
    else if (p && e.key.startsWith('Arrow')) {
      e.preventDefault(); e.stopPropagation();
      const step = e.shiftKey ? 2 : 0.5, dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0, dz = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
      pushUndo(); p.r = [p.r[0] + dx, p.r[1] + dz, p.r[2] + dx, p.r[3] + dz].map(r3); changedOne(p);
    }
  }, true);

  // ---------- labels ----------
  const pool = new Map();
  function label(key, cls, html, x, z) {
    let d = pool.get(key);
    if (!d) { d = document.createElement('div'); layer.appendChild(d); pool.set(key, d); }
    if (d.className !== cls) d.className = cls;
    if (d.dataset.h !== html) { d.innerHTML = html; d.dataset.h = html; }
    const s = toScreen(x, 0.2, z);
    d.style.display = s.z > 1 ? 'none' : '';
    d.style.left = `${s.x}px`; d.style.top = `${s.y}px`;
  }
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  function updateLabels() {
    const want = new Set();
    for (const p of pieces) {
      const [x0, z0, x1, z1] = p.r, w = x1 - x0, d = z1 - z0;
      want.add(p.id);
      label(p.id, p.id === selId ? 'sel' : '', `${esc(p.name || M[p.floor] || 'Floor')}${p.type === 'stairs' ? ' ' + ({ n: '↑', s: '↓', e: '→', w: '←' })[p.dir || 'n'] : ''}<small>${formatFtIn(w)} × ${formatFtIn(d)}</small>`, (x0 + x1) / 2, (z0 + z1) / 2);
      if (p.id === selId) {
        want.add('w'); want.add('d');
        label('w', 'dim', formatFtIn(w), (x0 + x1) / 2, z0 - 0.9);
        label('d', 'dim', formatFtIn(d), x1 + 1.3, (z0 + z1) / 2);
      }
    }
    if (drag?.kind === 'add' && ghost.visible) {
      const { a, b } = drag;
      want.add('add');
      label('add', 'dim', `${formatFtIn(Math.abs(b.x - a.x))} × ${formatFtIn(Math.abs(b.z - a.z))}`, (a.x + b.x) / 2, (a.z + b.z) / 2);
    }
    for (const [k, d] of pool) if (!want.has(k)) { d.remove(); pool.delete(k); }
  }
  api.onFrame(() => { if (editing) updateLabels(); });

  // ---------- enter / exit ----------
  const btn = document.getElementById('floorBtn');
  function enter() {
    if (editing) return;
    api.exitOthers();
    editing = true;
    pieces = api.pieces(); startSig = sig(); undoStack.length = 0; fresh.clear(); selId = null; drag = null;
    api.setMode('top');
    controls.mouseButtons.LEFT = -1;
    api.showRoomLabels(false);
    over.visible = true;
    el.storey.textContent = api.storey().toLowerCase();
    panel.classList.add('show'); layer.classList.add('show');
    btn?.classList.add('on');
    setTool('select');
    changedAll();
    api.fitView();
  }
  // apply = keep the changes (stores them and reloads the page). Returns true when a reload is under way.
  function exit(apply) {
    if (!editing) return false;
    if (committing) return true;
    if (document.activeElement && panel.contains(document.activeElement)) document.activeElement.blur();
    const changed = sig() !== startSig;
    if (apply && changed && pieces.length) {
      panel.querySelector('[data-act="done"]').textContent = 'Applying…';
      committing = true; panel.style.pointerEvents = 'none'; panel.style.opacity = '.7';
      api.commit(pieces.map(plain));
      return true;
    }
    editing = false; drag = null; selId = null;
    controls.mouseButtons.LEFT = THREE.MOUSE.ROTATE;
    api.restore();                             // back to the floors as they were
    over.visible = false; cursorDot.visible = false; ghost.visible = false;
    for (const d of pool.values()) d.remove(); pool.clear();
    panel.classList.remove('show'); layer.classList.remove('show');
    btn?.classList.remove('on');
    api.showRoomLabels(true);
    canvas.style.cursor = '';
    return false;
  }
  btn?.addEventListener('click', () => (editing ? exit(true) : enter()));

  return { exit, enter, isEditing: () => editing };
}
