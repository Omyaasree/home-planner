// Wall editor for the 3D apartment model.
// Usage (main.js):  import { initEditor } from './editor.js'; const editor = initEditor(api);
import * as THREE from 'three';

const ACCENT = '#e8822a';
const GRID = 0.25;          // ft
const ENDPOINT_SNAP = 0.6;  // ft
const ORTHO_SNAP = 0.75;    // ft
const MIN_LEN = 0.25;       // ft
const HANDLE_PX = 14;       // screen-space pick tolerance for handles
const UNDO_MAX = 100;
const TYPES = [
  ['wall', 'Wall'],
  ['window', 'Window'],
  ['door', 'Door opening'],
  ['slider', 'Glass sliding door'],
  ['rail', 'Balcony railing'],
];

// ---------- length helpers ----------
const r4 = (v) => Math.round(v * 1e4) / 1e4;
const wallLen = (w) => Math.hypot(w.x2 - w.x1, w.z2 - w.z1);

export function formatFtIn(ft) {
  let inches = Math.round(Math.abs(ft) * 12);
  const sign = ft < 0 && inches > 0 ? '-' : '';
  const f = Math.floor(inches / 12);
  inches -= f * 12;
  return `${sign}${f}'${inches}"`;
}

// Accepts 12'6"  12' 6  12'-6"  12'  12.5  150"  12 6  6 1/2"  12' 6 1/2"  (also ft / in suffixes). Returns feet or null.
export function parseFtIn(str) {
  const s = String(str).trim().toLowerCase()
    .replace(/[’′]/g, "'").replace(/[”″]/g, '"')
    .replace(/\s*(feet|foot|ft)\b\s*/g, "'").replace(/\s*(inches|inch|in)\b\s*/g, '"')
    .replace(/'\s*-\s*/, "' ");                          // 12'-6"
  // a number: 6  6.5  .5  1/2  6 1/2
  const n = '(\\d+(?:\\.\\d+)?(?:\\s+\\d+\\/\\d+)?|\\d+\\/\\d+|\\.\\d+)';
  const val = t => t.trim().split(/\s+/).reduce((a, x) => { const [p, q] = x.split('/'); return a + (q ? +p / +q : +p); }, 0);
  let m, ft = null;
  if ((m = s.match(new RegExp(`^${n}\\s*'\\s*(?:${n}\\s*"?)?$`)))) {
    const inch = m[2] ? val(m[2]) : 0;
    if (inch >= 12) return null;                          // 5'12" is a typo, not 6'
    ft = val(m[1]) + inch / 12;
  }
  else if ((m = s.match(new RegExp(`^${n}\\s*"$`)))) ft = val(m[1]) / 12;
  else if ((m = s.match(new RegExp(`^${n}$`)))) ft = val(m[1]);
  else if ((m = s.match(/^(\d+)\s+(\d+(?:\.\d+)?)"?$/))) { if (+m[2] >= 12) return null; ft = +m[1] + +m[2] / 12; }
  return ft != null && isFinite(ft) && ft > 0 ? ft : null;
}

const CSS = `
#editor{position:fixed;top:var(--below,70px);right:16px;width:270px;max-height:calc(100% - var(--below,70px) - 16px);overflow:auto;box-sizing:border-box;
  background:rgba(43,31,24,.88);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);
  border:1px solid rgba(255,255,255,.12);border-radius:14px;padding:18px;color:#f6efe7;z-index:5;display:none;font-size:13px}
#editor.show{display:block}
#editor .ed-title{display:flex;align-items:center;justify-content:space-between;margin:0 0 4px}
#editor .ed-title b{font-size:16px;font-weight:600}
#editor h2{font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#c9b8a8;margin:16px 0 8px;font-weight:600}
#editor .row{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:7px 0}
#editor .row > span{color:#d9cbbd;font-size:12px}
#editor input[type=text],#editor select{background:rgba(0,0,0,.28);color:#fff;border:1px solid rgba(255,255,255,.15);
  border-radius:7px;padding:5px 8px;font:inherit;font-size:12.5px;width:130px;box-sizing:border-box;outline:none}
#editor input[type=text]:focus,#editor select:focus{border-color:${ACCENT}}
#editor select option{background:#2b1f18;color:#fff}
#editor input.bad{border-color:#e5484d;background:rgba(229,72,77,.3);transition:none}
#editor input{transition:background .4s,border-color .4s}
#editor .seg{display:flex;gap:4px}
#editor .seg button{flex:1;padding-left:4px;padding-right:4px}
#editor .dot{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:5px;vertical-align:middle;box-shadow:0 0 0 1px rgba(0,0,0,.35)}
#editor .empty{color:#b9a898;font-size:12px;font-style:italic;padding:4px 0}
#editor .coords{font-size:11.5px;color:#e8dccf;font-variant-numeric:tabular-nums}
#editor .wid{font-size:11px;color:#b9a898}
#editor button.danger{background:rgba(200,60,50,.22);border-color:rgba(229,90,77,.55);color:#ffc2b8}
#editor button.danger:hover{background:rgba(200,60,50,.4)}
#editor button:disabled{opacity:.4;cursor:default}
#editor label.chk{display:flex;align-items:center;gap:8px;font-size:12.5px;cursor:pointer;margin:4px 0}
#editor label.chk input{accent-color:${ACCENT}}
#editor .done{width:100%;margin-top:14px}
#editor .wbox{border:1px solid rgba(95,180,230,.45);background:rgba(95,180,230,.1);border-radius:10px;padding:8px 10px;margin-top:8px}
#editor .wbox .seg button{font-size:11.5px}
#editor .hint{font-size:11px;line-height:1.55;color:#b9a898;margin-top:14px}
#editor .hint b{color:#e8dccf;font-weight:600}
#edLabels{position:fixed;inset:0;pointer-events:none;z-index:4;overflow:hidden;display:none}
#edLabels.show{display:block}
#edLabels .dim{position:absolute;left:0;top:0;transform:translate(-50%,-50%);font-size:10.5px;font-weight:600;line-height:1.3;
  background:rgba(30,22,17,.85);color:#fff;padding:2px 6px;border-radius:5px;white-space:nowrap;font-variant-numeric:tabular-nums}
#edLabels .dim.hov{box-shadow:0 0 0 1px ${ACCENT}}
#edLabels .dim.sel{background:${ACCENT};color:#2b1f18}
#edLabels .dim.prev{background:${ACCENT};color:#2b1f18;box-shadow:0 1px 6px rgba(0,0,0,.4)}
`;

const PANEL_HTML = `
<div class="ed-title"><b>Edit walls</b></div>
<h2>Tools</h2>
<div class="btns">
  <button data-tool="select" class="on">Select / Move</button>
  <button data-tool="add">+ Add Wall</button>
</div>
<div class="row"><span>New wall type</span><select data-k="newType">${TYPES.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select></div>

<h2>Windows</h2>
<div class="btns">
  <button data-tool="window">＋ Place Window</button>
  <button data-act="clearWins" class="danger">Remove all windows</button>
</div>
<div class="row"><span>New window width</span><input type="text" data-k="winW" value="4'0&quot;" spellcheck="false" autocomplete="off"></div>

<h2>Selected wall <span class="wid" data-k="wid"></span></h2>
<div class="empty" data-k="empty">Click a wall to select it</div>
<div data-k="insp">
  <div class="wbox" data-k="winInsp">
    <div class="row"><span><b>Window</b> width</span><input type="text" data-k="wW" spellcheck="false" autocomplete="off"></div>
    <div class="row"><span><span class="dot" style="background:${ACCENT}"></span>Wall before</span><input type="text" data-k="wBefore" spellcheck="false" autocomplete="off"></div>
    <div class="row"><span><span class="dot" style="background:#fff"></span>Wall after</span><input type="text" data-k="wAfter" spellcheck="false" autocomplete="off"></div>
    <div class="row"><span>Sill height</span><input type="text" data-k="wSill" spellcheck="false" autocomplete="off"></div>
    <div class="row"><span>Top height</span><input type="text" data-k="wHead" spellcheck="false" autocomplete="off"></div>
    <div class="seg" style="margin-top:6px">
      <button data-preset="std">Standard</button><button data-preset="full">Full height</button><button data-preset="vent">Ventilator</button>
    </div>
    <div class="btns" style="margin-top:8px"><button data-act="unwin" class="danger">Remove window</button></div>
  </div>
  <div data-k="geo">
  <div class="row"><span>Length</span><input type="text" data-k="len" spellcheck="false" autocomplete="off"></div>
  <div class="row" style="display:block"><span style="display:block;margin-bottom:5px">Keep fixed</span>
    <div class="seg">
      <button data-anchor="start"><span class="dot" style="background:${ACCENT}"></span>Start</button>
      <button data-anchor="center">Center</button>
      <button data-anchor="end"><span class="dot" style="background:#fff"></span>End</button>
    </div>
  </div>
  </div>
  <div class="row"><span>Type</span><select data-k="type">${TYPES.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select></div>
  <div class="row"><span>Thickness (in)</span><input type="text" data-k="thick" spellcheck="false" autocomplete="off"></div>
  <div class="row"><span><span class="dot" style="background:${ACCENT}"></span>Start</span><span class="coords" data-k="start"></span></div>
  <div class="row"><span><span class="dot" style="background:#fff"></span>End</span><span class="coords" data-k="end"></span></div>
  <div class="btns" style="margin-top:10px" data-k="geoBtns">
    <button data-act="split">Split in half</button>
    <button data-act="delete" class="danger">Delete</button>
  </div>
</div>

<h2>Display</h2>
<label class="chk"><input type="checkbox" data-k="showAll" checked> Show all dimensions</label>

<h2>History &amp; file</h2>
<div class="btns">
  <button data-act="undo">Undo</button>
  <button data-act="reset">Reset to original plan</button>
  <button data-act="export">Export JSON</button>
</div>

<button class="done" data-act="done">Done</button>

<div class="hint">
  <b>Place Window</b>: hover a wall to preview, click to drop a window there (keeps placing until <b>Esc</b>) ·
  <b>drag a window</b> to slide it along its wall · drag its handles to resize ·
  <b>Click</b> a wall to select it · drag the <b>orange/white handles</b> to resize · <b>drag a wall</b> to move it ·
  <b>Add Wall</b>: click start, click end, keeps chaining, <b>Esc</b> to stop · hold <b>Alt</b> to disable snapping ·
  <b>Delete</b> key removes · <b>⌘/Ctrl+Z</b> undo · right-drag pans, scroll zooms.
</div>
`;

export function initEditor(api) {
  const { camera, controls, renderer, scene } = api;
  const canvas = renderer.domElement;

  // ---------- state ----------
  let editing = false;
  let tool = 'select';           // 'select' | 'add'
  let selId = null;
  let hoverId = null;
  let anchor = 'start';          // which end stays fixed on length change
  let showAll = true;
  let drag = null;               // active pointer drag
  let addStart = null;           // {x,z} of pending wall start in Add tool
  let addCursor = null;          // {x,z} snapped pointer in Add tool
  const undoStack = [];

  // ---------- DOM ----------
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);

  const panel = document.createElement('aside');
  panel.id = 'editor';
  panel.innerHTML = PANEL_HTML;
  document.body.appendChild(panel);

  // every field gets its row's label as its accessible name (the labels are plain text beside them)
  panel.querySelectorAll('.row').forEach(r => { const f = r.querySelector('input,select'), t = r.querySelector(':scope > span'); if (f && t && !f.hasAttribute('aria-label')) f.setAttribute('aria-label', t.textContent.trim()); });
  const el = {};
  panel.querySelectorAll('[data-k]').forEach((n) => { el[n.dataset.k] = n; });

  const layer = document.createElement('div');
  layer.id = 'edLabels';
  document.body.appendChild(layer);
  const labelPool = new Map(); // wallId -> div
  const previewLabel = document.createElement('div');
  previewLabel.className = 'dim prev';
  previewLabel.style.display = 'none';
  layer.appendChild(previewLabel);

  const editBtn = document.getElementById('editBtn');
  const pageEl = () => document.getElementById('page');

  // ---------- 3D helpers (handles, preview, cursor) ----------
  const handleGeo = new THREE.CylinderGeometry(0.5, 0.5, 0.15, 28);
  const mkHandle = (color) => {
    const m = new THREE.Mesh(handleGeo, new THREE.MeshBasicMaterial({ color, depthTest: false, depthWrite: false, transparent: true }));
    m.renderOrder = 1000;
    m.visible = false;
    scene.add(m);
    return m;
  };
  const hStart = mkHandle(ACCENT);
  const hEnd = mkHandle(0xffffff);
  hStart.userData.end = 'start';
  hEnd.userData.end = 'end';
  const handles = [hStart, hEnd];

  const cursorDot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.22, 0.1, 20),
    new THREE.MeshBasicMaterial({ color: ACCENT, depthTest: false, depthWrite: false, transparent: true, opacity: 0.9 })
  );
  cursorDot.renderOrder = 1001;
  cursorDot.visible = false;
  scene.add(cursorDot);

  const preview = new THREE.Mesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshBasicMaterial({ color: ACCENT, transparent: true, opacity: 0.45, depthTest: false, depthWrite: false })
  );
  preview.renderOrder = 999;
  preview.visible = false;
  scene.add(preview);

  const winPreview = new THREE.Mesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshBasicMaterial({ color: 0x5fb4e6, transparent: true, opacity: 0.75, depthTest: false, depthWrite: false })
  );
  winPreview.renderOrder = 999;
  winPreview.visible = false;
  scene.add(winPreview);
  let winHover = null;   // {wallId, s, e} while the window tool hovers a wall

  // ---------- generic helpers ----------
  const walls = () => api.getWalls();
  const findWall = (id) => (id == null ? null : walls().find((w) => w.id === id) || null);
  const selWall = () => findWall(selId);
  const nextId = () => walls().reduce((m, w) => Math.max(m, +w.id || 0), 0) + 1;
  const workY = () => api.getWorkY();
  const pushState = () => api.setEditState({ editing, selId, hoverId });

  function pushUndo() {
    undoStack.push(JSON.stringify(walls()));
    if (undoStack.length > UNDO_MAX) undoStack.shift();
    el_undo.disabled = false;
  }
  const el_undo = panel.querySelector('[data-act="undo"]');
  el_undo.disabled = true;

  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const tmpV = new THREE.Vector3();

  function setRay(e) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
  }
  function planePoint(e) {
    setRay(e);
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -workY());
    const p = raycaster.ray.intersectPlane(plane, new THREE.Vector3());
    return p ? { x: p.x, z: p.z } : null;
  }
  function toScreen(x, y, z) {
    tmpV.set(x, y, z).project(camera);
    const r = canvas.getBoundingClientRect();
    return { x: r.left + ((tmpV.x + 1) / 2) * r.width, y: r.top + ((1 - tmpV.y) / 2) * r.height, z: tmpV.z };
  }
  function wallIdOf(obj) {
    for (let o = obj; o; o = o.parent) if (o.userData && o.userData.wallId != null) return o.userData.wallId;
    return null;
  }
  function pickHandle(e) {
    if (!hStart.visible) return null;
    setRay(e);
    const hit = raycaster.intersectObjects(handles, false)[0];
    if (hit) return hit.object.userData.end;
    let best = null, bd = HANDLE_PX;
    for (const h of handles) {
      const s = toScreen(h.position.x, h.position.y, h.position.z);
      const d = Math.hypot(s.x - e.clientX, s.y - e.clientY);
      if (s.z <= 1 && d < bd) { bd = d; best = h.userData.end; }
    }
    return best;
  }
  function pickWall(e) {
    setRay(e);
    for (const hit of raycaster.intersectObjects(api.getPickables(), true)) {
      const id = wallIdOf(hit.object);
      if (id != null) return id;
    }
    return null;
  }

  // Snap a floor point. ownId: wall whose endpoints are excluded; ref: point for orthogonal snapping.
  function snapPoint(p, alt, ownId, ref) {
    if (alt) return { x: r4(p.x), z: r4(p.z) };
    let x = Math.round(p.x / GRID) * GRID;
    let z = Math.round(p.z / GRID) * GRID;
    let best = null, bd = ENDPOINT_SNAP;
    for (const w of walls()) {
      if (w.id === ownId) continue;
      for (const [ex, ez] of [[w.x1, w.z1], [w.x2, w.z2]]) {
        const d = Math.hypot(p.x - ex, p.z - ez);
        if (d < bd) { bd = d; best = { x: ex, z: ez }; }
      }
    }
    if (best) return { x: r4(best.x), z: r4(best.z) };
    if (ref) {
      if (Math.abs(x - ref.x) < ORTHO_SNAP) x = ref.x;
      if (Math.abs(z - ref.z) < ORTHO_SNAP) z = ref.z;
    }
    return { x: r4(x), z: r4(z) };
  }

  // ---------- selection / inspector ----------
  function select(id) {
    if (id === selId) return;
    selId = id;
    pushState();
    refreshInspector();
  }
  function setHover(id) {
    if (id === hoverId) return;
    hoverId = id;
    pushState();
  }
  const setVal = (input, v) => { if (document.activeElement !== input) input.value = v; };

  function refreshInspector() {
    const w = selWall();
    el.empty.style.display = w ? 'none' : '';
    el.insp.style.display = w ? '' : 'none';
    el.wid.textContent = w ? `#${w.id}` : '';
    panel.querySelectorAll('[data-anchor]').forEach((b) => b.classList.toggle('on', b.dataset.anchor === anchor));
    if (!w) return;
    const isWin = w.type === 'window';
    el.winInsp.style.display = isWin ? '' : 'none';
    el.geo.style.display = isWin ? 'none' : '';
    el.geoBtns.querySelector('[data-act="split"]').style.display = isWin ? 'none' : '';
    if (isWin) {
      const ctx = winCtx(w);
      setVal(el.wW, formatFtIn(ctx.L));
      setVal(el.wBefore, formatFtIn(-ctx.runA));
      setVal(el.wAfter, formatFtIn(ctx.runB - ctx.L));
      setVal(el.wSill, formatFtIn(w.sill ?? 3));
      setVal(el.wHead, formatFtIn(w.head ?? 7));
    }
    setVal(el.len, formatFtIn(wallLen(w)));
    setVal(el.type, w.type);
    setVal(el.thick, String(Math.round((w.t ?? 0.4) * 12 * 100) / 100));
    el.start.textContent = `${formatFtIn(w.x1)}, ${formatFtIn(w.z1)}`;
    el.end.textContent = `${formatFtIn(w.x2)}, ${formatFtIn(w.z2)}`;
  }

  function flashBad(input) {
    input.classList.add('bad');
    setTimeout(() => input.classList.remove('bad'), 450);
  }

  function commit() { api.rebuild(); api.save(); refreshInspector(); }

  // ---------- edit operations ----------
  function applyLength() {
    const w = selWall();
    if (!w) return;
    const L = parseFtIn(el.len.value);
    if (L == null) { flashBad(el.len); el.len.value = formatFtIn(wallLen(w)); return; }
    const cur = wallLen(w);
    if (Math.abs(L - cur) < 1e-6) { el.len.value = formatFtIn(cur); return; }
    let ux = 1, uz = 0;
    if (cur > 1e-9) { ux = (w.x2 - w.x1) / cur; uz = (w.z2 - w.z1) / cur; }
    pushUndo();
    if (anchor === 'start') {
      w.x2 = r4(w.x1 + ux * L); w.z2 = r4(w.z1 + uz * L);
    } else if (anchor === 'end') {
      w.x1 = r4(w.x2 - ux * L); w.z1 = r4(w.z2 - uz * L);
    } else {
      const cx = (w.x1 + w.x2) / 2, cz = (w.z1 + w.z2) / 2;
      w.x1 = r4(cx - ux * L / 2); w.z1 = r4(cz - uz * L / 2);
      w.x2 = r4(cx + ux * L / 2); w.z2 = r4(cz + uz * L / 2);
    }
    el.len.value = formatFtIn(L);
    commit();
  }

  function applyThickness() {
    const w = selWall();
    if (!w) return;
    const v = parseFloat(String(el.thick.value).replace(/["in\s]+$/i, ''));
    if (!isFinite(v) || v <= 0 || v > 48) { flashBad(el.thick); el.thick.value = String(Math.round(w.t * 12 * 100) / 100); return; }
    const t = r4(v / 12);
    if (Math.abs(t - w.t) < 1e-6) return;
    pushUndo();
    w.t = t;
    commit();
  }

  function applyType() {
    const w = selWall();
    if (!w || el.type.value === w.type) return;
    pushUndo();
    const prev = w.type;
    w.type = el.type.value;
    if (w.type === 'rail') w.t = 0.25;
    else if (prev === 'rail' && w.t === 0.25) w.t = 0.4; // railing thickness makes no sense for solid walls
    commit();
  }

  function splitSelected() {
    const w = selWall();
    if (!w || wallLen(w) < MIN_LEN * 2) return;
    pushUndo();
    const mx = r4((w.x1 + w.x2) / 2), mz = r4((w.z1 + w.z2) / 2);
    const nw = { ...w, id: nextId(), x1: mx, z1: mz, x2: w.x2, z2: w.z2 };
    w.x2 = mx; w.z2 = mz;
    const arr = walls();
    arr.splice(arr.indexOf(w) + 1, 0, nw);
    commit();
  }

  function deleteSelected() {
    const w = selWall();
    if (!w) return;
    pushUndo();
    const arr = walls();
    arr.splice(arr.indexOf(w), 1);
    selId = null;
    if (hoverId === w.id) hoverId = null;
    api.rebuild();
    api.save();
    pushState();
    refreshInspector();
  }

  function undo() {
    if (!undoStack.length) return;
    api.setWalls(JSON.parse(undoStack.pop()));
    el_undo.disabled = undoStack.length === 0;
    if (!findWall(selId)) selId = null;
    if (!findWall(hoverId)) hoverId = null;
    api.save();
    pushState();
    refreshInspector();
  }

  function resetPlan() {
    pushUndo();
    api.setWalls(api.defaultWalls());
    if (!findWall(selId)) selId = null;
    hoverId = null;
    api.save();
    pushState();
    refreshInspector();
  }

  function exportJSON() {
    const blob = new Blob([JSON.stringify(walls(), null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'walls.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function addWall(a, b) {
    pushUndo();
    const type = el.newType.value;
    const w = { id: nextId(), x1: a.x, z1: a.z, x2: b.x, z2: b.z, type, t: type === 'rail' ? 0.25 : 0.4 };
    walls().push(w);
    api.rebuild();
    api.save();
    selId = w.id;
    pushState();
    refreshInspector();
  }

  // ---------- windows ----------
  // A window is a 'window' segment sitting in a straight run of 'wall' segments. Moving / resizing it
  // stretches the collinear wall pieces on either side, so the run never gets a gap.
  const EPS = 0.02;
  const same = (ax, az, bx, bz) => Math.abs(ax - bx) < EPS && Math.abs(az - bz) < EPS;
  const dirOf = (w) => { const L = wallLen(w) || 1; return { ux: (w.x2 - w.x1) / L, uz: (w.z2 - w.z1) / L, L: wallLen(w) }; };
  const collinear = (a, b) => { const p = dirOf(a), q = dirOf(b); return Math.abs(p.ux * q.uz - p.uz * q.ux) < 0.02; };
  function neighborAt(w, x, z) {
    for (const o of walls()) {
      if (o === w || o.type !== 'wall' || !collinear(o, w)) continue;
      if (same(o.x1, o.z1, x, z) || same(o.x2, o.z2, x, z)) return o;
    }
    return null;
  }
  const farEnd = (n, x, z) => (same(n.x1, n.z1, x, z) ? { x: n.x2, z: n.z2 } : { x: n.x1, z: n.z1 });
  function winCtx(w) {
    const { ux, uz, L } = dirOf(w);
    const P0 = { x: w.x1, z: w.z1 };
    const t = (p) => (p.x - P0.x) * ux + (p.z - P0.z) * uz;
    const ns = neighborAt(w, w.x1, w.z1), ne = neighborAt(w, w.x2, w.z2);
    return {
      id: w.id, P0, ux, uz, L, T: w.t ?? 0.4,
      runA: ns ? Math.min(0, t(farEnd(ns, w.x1, w.z1))) : 0,
      runB: ne ? Math.max(L, t(farEnd(ne, w.x2, w.z2))) : L,
      nsId: ns ? ns.id : null, neId: ne ? ne.id : null,
    };
  }
  function fillSide(id, p, q, len, ctx) {
    const arr = walls();
    let n = findWall(id);
    if (len < 0.05) { if (n) arr.splice(arr.indexOf(n), 1); return null; }
    if (!n) { n = { id: nextId(), type: 'wall', t: ctx.T }; arr.push(n); }
    n.x1 = p.x; n.z1 = p.z; n.x2 = q.x; n.z2 = q.z;
    return n.id;
  }
  // put the window at [s, e] (distances from the window's original start along its line)
  function setSpan(ctx, s, e) {
    const wd = e - s;
    if (wd >= ctx.runB - ctx.runA) { s = ctx.runA; e = ctx.runB; }
    else {
      if (s < ctx.runA) { s = ctx.runA; e = s + wd; }
      if (e > ctx.runB) { e = ctx.runB; s = e - wd; }
    }
    const P = (t) => ({ x: r4(ctx.P0.x + ctx.ux * t), z: r4(ctx.P0.z + ctx.uz * t) });
    const w = findWall(ctx.id);
    const a = P(s), b = P(e);
    w.x1 = a.x; w.z1 = a.z; w.x2 = b.x; w.z2 = b.z;
    ctx.nsId = fillSide(ctx.nsId, P(ctx.runA), a, s - ctx.runA, ctx);
    ctx.neId = fillSide(ctx.neId, b, P(ctx.runB), ctx.runB - e, ctx);
  }
  const snapT = (t, alt) => (alt ? t : Math.round(t / GRID) * GRID);
  function newWinWidth() {
    const v = parseFtIn(el.winW.value);
    if (v == null) { flashBad(el.winW); el.winW.value = `4'0"`; return 4; }
    return v;
  }
  // where a new window would go on wall W for floor point p
  function windowSpanOn(W, p, alt) {
    const { ux, uz, L } = dirOf(W);
    const width = Math.min(newWinWidth(), L);
    const c = (p.x - W.x1) * ux + (p.z - W.z1) * uz;
    let s = snapT(c - width / 2, alt);
    s = Math.max(0, Math.min(s, L - width));
    return { s, e: s + width };
  }
  function placeWindow(W, span) {
    pushUndo();
    const { ux, uz, L } = dirOf(W);
    const win = { id: nextId(), type: 'window', t: W.t ?? 0.4, x1: W.x1, z1: W.z1, x2: W.x2, z2: W.z2 };
    walls().push(win);
    const ctx = { id: win.id, P0: { x: W.x1, z: W.z1 }, ux, uz, L, T: W.t ?? 0.4, runA: 0, runB: L, nsId: W.id, neId: null };
    setSpan(ctx, span.s, span.e);
    selId = win.id;
    commit();
    pushState();
  }
  function mergeAround(w) {
    for (let again = true; again;) {
      again = false;
      for (const [x, z] of [[w.x1, w.z1], [w.x2, w.z2]]) {
        const n = neighborAt(w, x, z);
        if (!n || Math.abs((n.t ?? 0.4) - (w.t ?? 0.4)) > 1e-6) continue;
        const f = farEnd(n, x, z);
        if (same(w.x1, w.z1, x, z)) { w.x1 = f.x; w.z1 = f.z; } else { w.x2 = f.x; w.z2 = f.z; }
        walls().splice(walls().indexOf(n), 1);
        again = true;
        break;
      }
    }
  }
  function unWindow(w) { w.type = 'wall'; delete w.sill; delete w.head; mergeAround(w); }
  function removeSelectedWindow() {
    const w = selWall();
    if (!w || w.type !== 'window') return;
    pushUndo();
    unWindow(w);
    commit();
  }
  function clearWindows() {
    const ids = walls().filter((w) => w.type === 'window').map((w) => w.id);
    if (!ids.length) return;
    pushUndo();
    for (const id of ids) { const w = findWall(id); if (w) unWindow(w); }
    if (!findWall(selId)) selId = null;
    commit();
    pushState();
  }
  // heights accept 0 (full-height window)
  const parseH = (v) => { const f = parseFtIn(v); if (f != null) return f; const t = String(v); return /^[\s0.'"]*$/.test(t) && /0/.test(t) ? 0 : null; };   // 0, 0", 0'0"…
  function applyWinField(key) {
    const w = selWall();
    if (!w || w.type !== 'window') return;
    const input = el[key];
    const ctx = winCtx(w);
    const L = ctx.L;
    if (key === 'wSill' || key === 'wHead') {
      const v = parseH(input.value);
      const sill = key === 'wSill' ? v : (w.sill ?? 3), head = key === 'wHead' ? v : (w.head ?? 7);
      if (v == null || sill < 0 || head > 9.5 || head - sill < 0.5) { flashBad(input); refreshInspector(); return; }
      if (sill === (w.sill ?? 3) && head === (w.head ?? 7)) return;
      pushUndo(); w.sill = r4(sill); w.head = r4(head); commit(); return;
    }
    const v = key === 'wW' ? parseFtIn(input.value) : parseH(input.value);
    if (v == null) { flashBad(input); refreshInspector(); return; }
    let s, e;
    if (key === 'wW') { const c = L / 2; s = c - v / 2; e = c + v / 2; }
    else if (key === 'wBefore') { s = ctx.runA + v; e = s + L; }
    else { e = ctx.runB - v; s = e - L; }
    if (Math.abs(s) < 1e-6 && Math.abs(e - L) < 1e-6) return;
    pushUndo();
    setSpan(ctx, s, e);
    commit();
  }
  function applyPreset(name) {
    const w = selWall();
    if (!w || w.type !== 'window') return;
    const [sill, head] = { std: [3, 7], full: [0, 7.5], vent: [5.5, 7] }[name];
    pushUndo(); w.sill = sill; w.head = head; commit();
  }

  // ---------- tools ----------
  function endChain() {
    addStart = null;
    preview.visible = false;
    previewLabel.style.display = 'none';
  }
  function setTool(t) {
    tool = t;
    endChain();
    cursorDot.visible = false;
    addCursor = null;
    setHover(null);
    panel.querySelectorAll('[data-tool]').forEach((b) => b.classList.toggle('on', b.dataset.tool === t));
    canvas.style.cursor = t === 'add' || t === 'window' ? 'crosshair' : '';
    winHover = null;
    winPreview.visible = false;
  }
  function updateWinPreview() {
    const W = winHover && findWall(winHover.wallId);
    if (tool !== 'window' || !W) { winPreview.visible = false; return; }
    const { ux, uz } = dirOf(W);
    const m = (winHover.s + winHover.e) / 2, len = winHover.e - winHover.s;
    winPreview.scale.set(len, 4, (W.t ?? 0.4) + 0.3);
    winPreview.position.set(W.x1 + ux * m, 5, W.z1 + uz * m);
    winPreview.rotation.set(0, -Math.atan2(uz, ux), 0);
    winPreview.visible = true;
  }

  function updatePreview() {
    if (tool !== 'add' || !addStart || !addCursor) { preview.visible = false; previewLabel.style.display = 'none'; return; }
    const dx = addCursor.x - addStart.x, dz = addCursor.z - addStart.z;
    const L = Math.hypot(dx, dz);
    if (L < 1e-6) { preview.visible = false; previewLabel.style.display = 'none'; return; }
    const h = Math.max(workY(), 0.35);
    preview.scale.set(L, h, 0.4);
    preview.position.set((addStart.x + addCursor.x) / 2, h / 2, (addStart.z + addCursor.z) / 2);
    preview.rotation.set(0, -Math.atan2(dz, dx), 0);
    preview.visible = true;
    previewLabel.textContent = formatFtIn(L);
    previewLabel.style.display = '';
  }

  // ---------- pointer handling ----------
  function onPointerDown(e) {
    if (!editing) return;
    // commit any half-typed inspector value (preventDefault below would otherwise keep focus in the panel)
    if (document.activeElement && panel.contains(document.activeElement)) document.activeElement.blur();
    if (e.button === 2) { if (tool === 'add' && addStart) endChain(); return; }
    if (e.button !== 0) return;
    const p = planePoint(e);

    if (tool === 'add') {
      if (!p) return;
      const s = snapPoint(p, e.altKey, null, addStart);
      if (!addStart) { addStart = s; addCursor = s; updatePreview(); return; }
      if (Math.hypot(s.x - addStart.x, s.z - addStart.z) < MIN_LEN) return;
      addWall(addStart, s);
      addStart = s;
      addCursor = s;
      updatePreview();
      return;
    }

    // the window tool places windows, except on the handles of the window you have selected (they resize it)
    if (tool === 'window' && !(selWall()?.type === 'window' && pickHandle(e) != null)) {
      const id = pickWall(e);
      const W = findWall(id);
      if (W && W.type === 'wall' && p) {
        placeWindow(W, windowSpanOn(W, p, e.altKey));
        winHover = null; winPreview.visible = false;
        return;
      }
      if (!W || W.type !== 'window') { select(null); return; }
      // clicking an existing window in the window tool selects it and lets you slide it
    }

    const end = pickHandle(e);
    const sw = selWall();
    if (end && sw) {
      drag = sw.type === 'window'
        ? { kind: 'wend', end, id: selId, ctx: winCtx(sw), pushed: false, changed: false }
        : { kind: 'end', end, id: selId, pushed: false, changed: false };
    } else {
      const id = pickWall(e);
      if (id == null) { select(null); return; }
      select(id);
      const w = selWall();
      if (!w || !p) return;
      drag = {
        kind: w.type === 'window' ? 'slide' : 'move', id, start: p, sx: e.clientX, sy: e.clientY, pushed: false, changed: false,
        orig: { x1: w.x1, z1: w.z1, x2: w.x2, z2: w.z2 },
      };
      if (w.type === 'window') drag.ctx = winCtx(w);
    }
    drag.pointerId = e.pointerId;
    try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
    canvas.style.cursor = drag.kind === 'end' ? 'grabbing' : 'move';
    e.preventDefault();
  }

  function onPointerMove(e) {
    if (!editing) return;

    if (drag && (drag.kind === 'slide' || drag.kind === 'wend')) {
      const p = planePoint(e);
      if (!p || !findWall(drag.id)) return;
      const c = drag.ctx;
      let s = 0, en = c.L;
      if (drag.kind === 'slide') {
        if (!drag.changed && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 3) return;
        const d = snapT((p.x - drag.start.x) * c.ux + (p.z - drag.start.z) * c.uz, e.altKey);
        s = d; en = c.L + d;
      } else {
        const t = snapT((p.x - c.P0.x) * c.ux + (p.z - c.P0.z) * c.uz, e.altKey);
        if (drag.end === 'start') s = Math.max(c.runA, Math.min(t, c.L - 0.5));
        else en = Math.min(c.runB, Math.max(t, 0.5));
      }
      if (drag.last && drag.last[0] === s && drag.last[1] === en) return;
      drag.last = [s, en];
      if (!drag.pushed) { pushUndo(); drag.pushed = true; }
      drag.changed = true;
      setSpan(c, s, en);
      api.rebuild();
      refreshInspector();
      return;
    }

    if (drag) {
      const w = findWall(drag.id);
      const p = planePoint(e);
      if (!w || !p) return;
      let nx1 = w.x1, nz1 = w.z1, nx2 = w.x2, nz2 = w.z2;
      if (drag.kind === 'end') {
        const isStart = drag.end === 'start';
        const ref = isStart ? { x: w.x2, z: w.z2 } : { x: w.x1, z: w.z1 };
        const s = snapPoint(p, e.altKey, w.id, ref);
        if (Math.hypot(s.x - ref.x, s.z - ref.z) < MIN_LEN) return;
        if (isStart) { nx1 = s.x; nz1 = s.z; } else { nx2 = s.x; nz2 = s.z; }
      } else {
        if (!drag.changed && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 3) return;
        let dx = p.x - drag.start.x, dz = p.z - drag.start.z;
        if (!e.altKey) { dx = Math.round(dx / GRID) * GRID; dz = Math.round(dz / GRID) * GRID; }
        const o = drag.orig;
        nx1 = r4(o.x1 + dx); nz1 = r4(o.z1 + dz); nx2 = r4(o.x2 + dx); nz2 = r4(o.z2 + dz);
      }
      if (nx1 === w.x1 && nz1 === w.z1 && nx2 === w.x2 && nz2 === w.z2) return;
      if (!drag.pushed) { pushUndo(); drag.pushed = true; }
      drag.changed = true;
      w.x1 = nx1; w.z1 = nz1; w.x2 = nx2; w.z2 = nz2;
      api.rebuild();
      refreshInspector();
      return;
    }

    if (tool === 'add') {
      const p = planePoint(e);
      addCursor = p ? snapPoint(p, e.altKey, null, addStart) : null;
      cursorDot.visible = !!addCursor;
      updatePreview();
      canvas.style.cursor = 'crosshair';
      return;
    }

    if (tool === 'window') {
      const id = pickWall(e);
      const W = findWall(id);
      const p = planePoint(e);
      setHover(W ? id : null);
      winHover = W && W.type === 'wall' && p ? { wallId: id, ...windowSpanOn(W, p, e.altKey) } : null;
      updateWinPreview();
      canvas.style.cursor = W && W.type === 'window' ? 'grab' : 'crosshair';
      return;
    }

    if (pickHandle(e)) { setHover(null); canvas.style.cursor = 'grab'; return; }
    const id = pickWall(e);
    setHover(id);
    canvas.style.cursor = id != null ? (findWall(id)?.type === 'window' ? 'grab' : 'pointer') : '';
  }

  function onPointerUp(e) {
    if (!drag || (drag.pointerId != null && e.pointerId !== drag.pointerId)) return;
    try { canvas.releasePointerCapture(drag.pointerId); } catch (_) { /* ignore */ }
    if (drag.changed) api.save();
    drag = null;
    canvas.style.cursor = tool === 'add' || tool === 'window' ? 'crosshair' : '';
    refreshInspector();
  }

  function onPointerLeave() {
    if (!editing || drag) return;
    setHover(null);
    cursorDot.visible = false;
    addCursor = null;
    updatePreview();
    winHover = null;
    winPreview.visible = false;
  }

  function onContextMenu(e) { if (editing) e.preventDefault(); }

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);
  canvas.addEventListener('pointerleave', onPointerLeave);
  canvas.addEventListener('contextmenu', onContextMenu);

  // ---------- keyboard ----------
  window.addEventListener('keydown', (e) => {
    if (!editing || document.querySelector('#modal.show, #gallery.show, #tabPause')) return;   // a dialog is in front
    const tag = e.target && e.target.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
    if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      undo();
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      if (selId != null) { e.preventDefault(); deleteSelected(); }
    } else if (e.key === 'Escape') {
      if (tool === 'add' && addStart) endChain();
      else if (tool === 'window') setTool('select');
      else select(null);
    }
  });

  // ---------- panel wiring ----------
  panel.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.tool) setTool(b.dataset.tool);
    else if (b.dataset.anchor) { anchor = b.dataset.anchor; refreshInspector(); }
    else if (b.dataset.preset) applyPreset(b.dataset.preset);
    else switch (b.dataset.act) {
      case 'split': splitSelected(); break;
      case 'delete': deleteSelected(); break;
      case 'undo': undo(); break;
      case 'reset': resetPlan(); break;
      case 'export': exportJSON(); break;
      case 'unwin': removeSelectedWindow(); break;
      case 'clearWins': clearWindows(); break;
      case 'done': exit(); break;
    }
  });
  for (const [input, apply] of [[el.len, applyLength], [el.thick, applyThickness],
    ...['wW', 'wBefore', 'wAfter', 'wSill', 'wHead'].map((k) => [el[k], () => applyWinField(k)]),
    [el.winW, () => newWinWidth()]]) {
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); input.blur(); }
      else if (e.key === 'Escape') { input.dataset.cancel = '1'; input.blur(); }
    });
    input.addEventListener('focus', () => { input.dataset.shown = input.value; });
    input.addEventListener('blur', () => {
      // leaving a field you didn't change must not round the shape to the inch shown in it
      if (input.dataset.cancel) delete input.dataset.cancel; else if (input.value !== input.dataset.shown) apply();
      refreshInspector();
    });
  }
  el.type.addEventListener('change', applyType);
  el.showAll.addEventListener('change', () => { showAll = el.showAll.checked; });

  // ---------- dimension labels ----------
  function updateLabels() {
    if (!editing) return;
    const y = workY();
    const wanted = new Set();
    for (const w of walls()) {
      const L = wallLen(w);
      const isSel = w.id === selId, isHov = w.id === hoverId;
      if (!(isSel || isHov || (showAll && L >= 1))) continue;
      wanted.add(w.id);
      let d = labelPool.get(w.id);
      if (!d) { d = document.createElement('div'); d.className = 'dim'; layer.appendChild(d); labelPool.set(w.id, d); }
      const txt = formatFtIn(L);
      if (d.textContent !== txt) d.textContent = txt;
      d.classList.toggle('sel', isSel);
      d.classList.toggle('hov', isHov && !isSel);
      const s = toScreen((w.x1 + w.x2) / 2, y, (w.z1 + w.z2) / 2);
      if (s.z > 1) { d.style.display = 'none'; continue; }
      d.style.display = '';
      d.style.left = `${s.x}px`;
      d.style.top = `${s.y}px`;
      d.style.zIndex = isSel ? 2 : isHov ? 1 : 0;
    }
    for (const [id, d] of labelPool) if (!wanted.has(id)) { d.remove(); labelPool.delete(id); }

    if (preview.visible && addStart && addCursor) {
      const s = toScreen((addStart.x + addCursor.x) / 2, Math.max(y, 0.35), (addStart.z + addCursor.z) / 2);
      previewLabel.style.display = s.z > 1 ? 'none' : '';
      previewLabel.style.left = `${s.x}px`;
      previewLabel.style.top = `${s.y}px`;
    }
  }
  function clearLabels() {
    for (const d of labelPool.values()) d.remove();
    labelPool.clear();
    previewLabel.style.display = 'none';
  }

  function updateHandles() {
    const w = editing ? selWall() : null;
    if (editing && selId != null && !w) { selId = null; pushState(); refreshInspector(); }
    const y = workY() + 0.1;
    hStart.visible = hEnd.visible = !!w;
    if (w) {
      hStart.position.set(w.x1, y, w.z1);
      hEnd.position.set(w.x2, y, w.z2);
    }
    if (cursorDot.visible && addCursor) cursorDot.position.set(addCursor.x, y + 0.05, addCursor.z);
  }

  api.onFrame(() => {
    if (!editing) return;
    updateHandles();
    updateLabels();
  });

  // ---------- enter / exit ----------
  function enter() {
    if (editing) return;
    editing = true;
    selId = null;
    hoverId = null;
    pushState();
    api.setMode('top');
    controls.mouseButtons.LEFT = -1;
    panel.classList.add('show');
    layer.classList.add('show');
    if (editBtn) editBtn.classList.add('on');
    const pg = pageEl();
    if (pg) pg.style.display = 'none';
    setTool('select');
    refreshInspector();
    api.fitView();
  }

  function exit() {
    if (!editing) return;
    if (drag) { try { canvas.releasePointerCapture(drag.pointerId); } catch (_) { /* ignore */ } if (drag.changed) api.save(); drag = null; }
    if (document.activeElement && panel.contains(document.activeElement)) document.activeElement.blur();
    editing = false;
    controls.mouseButtons.LEFT = THREE.MOUSE.ROTATE;
    endChain();
    addCursor = null;
    selId = null;
    hoverId = null;
    hStart.visible = hEnd.visible = cursorDot.visible = winPreview.visible = false;
    winHover = null;
    clearLabels();
    panel.classList.remove('show');
    layer.classList.remove('show');
    canvas.style.cursor = '';
    if (editBtn) editBtn.classList.remove('on');
    const pg = pageEl();
    if (pg) pg.style.display = '';
    api.setEditState({ editing: false, selId: null, hoverId: null });
    api.fitView();
  }

  if (editBtn) editBtn.addEventListener('click', () => (editing ? exit() : enter()));
  const winBtn = document.getElementById('winBtn');
  if (winBtn) winBtn.addEventListener('click', () => {
    if (editing && tool === 'window') { exit(); return; }
    enter();
    setTool('window');
  });

  return {
    exit,
    isEditing: () => editing,
  };
}
