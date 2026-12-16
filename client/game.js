'use strict';

// Fabriek.io — client (fase 1)
// - rendert de wereld (gras/water/erts) op een canvas
// - camera volgt de speler, zoom met de muiswiel
// - WASD/pijltjes sturen input naar de server (server is autoritair)
// - muisklik op erts = minen (server beoordeelt afstand)
// - chat + inventory-HUD

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

// ---------------- config (moet overeenkomen met server/world.js)
const RES = {
  science_red: { code: null, color: '#f36962', dark: '#8a302f' },
  science_green: { code: null, color: '#79d597', dark: '#38744c' },
  steel_plate: { code: null, color: '#9ab6cf', dark: '#455d72' },
  stone_brick: { code: null, color: '#ac775f', dark: '#5e4035' },
  coal:   { code: 2, color: '#4a4a4a', dark: '#232323', light: '#787878', name: 'Kolen' },
  iron:   { code: 3, color: '#3f9b9b', dark: '#256e6e', light: '#84d8d8', name: 'IJzererts' },
  copper: { code: 4, color: '#96502c', dark: '#5e3018', light: '#cf8352', name: 'Kopererts' },
  stone:  { code: 5, color: '#9a9a92', dark: '#6f6f68', light: '#d0d0c6', name: 'Steen' },
  wood:   { code: 6, color: '#ad7443', dark: '#624128', light: '#e1ae70', name: 'Hout' },
  copper_ingot: { code: null, color: '#e08a4a', dark: '#8a4a24', light: '#ffb37a', name: 'Koperen staaf' },
  iron_ingot:   { code: null, color: '#c0c0cc', dark: '#6f6f78', light: '#f0f0f5', name: 'IJzeren staaf' },
  copper_wire:  { code: null, color: '#d8b04a', dark: '#8a6a1f', light: '#ffe08a', name: 'Koperdraad' },
  basic_chip:   { code: null, color: '#4ad17a', dark: '#24783f', light: '#8affb0', name: 'Basic chip' },
  gear:         { code: null, color: '#8a8f98', dark: '#4a4f58', light: '#c8cdd6', name: 'Tandwiel' },
  water:        { code: null, color: '#4aa3ff', dark: '#1e4f8a', light: '#9fd4ff', name: 'Water' },
  steam:        { code: null, color: '#d8dde5', dark: '#7a8088', light: '#ffffff', name: 'Stoom' },
};
// Artikelnamen voor inventaris, crafting en machinepanelen.
const ITEMS = {
  science_red: { name: 'Rode science' },
  science_green: { name: 'Groene science' },
  steel_plate: { name: 'Stalen plaat' },
  stone_brick: { name: 'Baksteen' },
  coal:          { name: 'Kolen' },
  iron:          { name: 'IJzererts' },
  copper:        { name: 'Kopererts' },
  stone:         { name: 'Steen' },
  wood:          { name: 'Hout' },
  copper_ingot:  { name: 'Koperen staaf' },
  iron_ingot:    { name: 'IJzeren staaf' },
  copper_wire:   { name: 'Koperdraad' },
  basic_chip:    { name: 'Basic chip' },
  gear:          { name: 'Tandwiel' },
  water:         { name: 'Water' },
  steam:         { name: 'Stoom' },
};
const itemName = (id) => (ITEMS[id] ? ITEMS[id].name : id);
// hand-craft recepten (moet overeenkomen met de server-CRAFT)
let CRAFT_UI = [
  { id: 'copper_wire', n: 1, inputs: [['copper_ingot', 1]] },
  { id: 'basic_chip',  n: 1, inputs: [['iron_ingot', 1], ['copper_wire', 1]] },
  { id: 'gear',        n: 2, inputs: [['iron_ingot', 1]] },
];
const AC_CRAFT_TIME = 1000; // ms per autocrafter-item (zelfde tempo als hand-craften)
const T_WATER = 1;
const T_TREE = RES.wood.code;
const T_OIL = 7;
const T_ROCK = 8;
const T_CLIFF = 9;
const PLAYER_SPEED = 4.2;

// ---------------- staat
let ws, joined = false;
let tutorialStage = null;
let tutorialStageComplete = false;
let cheatEnabled = false;
let technologies = {};
let researchState = { queue: [], progress: {}, completed: [] };
let techByRecipe = {};
let craftCounts = {};
let world = null;            // {w,h,tiles:Uint8Array,amount:Float32Array}
let myId = null;
let self = null;             // de eigen speler (locally)
let players = new Map();     // id -> {x,y,tx,ty,name,mt,mining,color}
let camera = { x: 0, y: 0, zoom: 1.15, tzoom: 1.15 };
let mineTarget = null;       // {x,y}
let selfMine = null;         // lokale spiegel van mijn mining-status
let keys = {};
let mouse = { x: 0, y: 0, tileX: -1, tileY: -1 };
const dropped = new Map(); // id -> {id,res,n,x,y} items op de grond
let dragging = null;       // {origin}: slot waar een stapel net is opgepakt
let tilePatch = null;      // tileIndex -> patchId (-1)
let patchUnits = null;     // patchId -> {left,max}
let lastT = performance.now();

// --- machines
let buildingMap = new Map();   // "x,y" -> building (miner staat op linkerboven)
let buildingsById = new Map(); // id -> building
let beltItems = new Map();     // id -> {id,res,n,x,y,tx,ty}
let beltCargoInputs = new Map();
let pipeState = {};            // buildingId -> {w:water,s:stoom} (bepaalt pijp-animatie)
let netEnergy = {};            // netId -> energie in het stroomnet (laatste sync)
let placing = null;           // {type, rot} van de machine die we plaatsen
let openPanel = null;         // {kind:'chest'|'miner', id}
let hotbarEls = [];
const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]]; // 0=rechts,1=omlaag,2=links,3=omhoog
const MINER_CAP = 64;
const BUILD_DEFS = {
  miner:    { name: 'Miner',    size: 2 },
  chest:    { name: 'Kist',     size: 1 },
  inserter: { name: 'Inserter', size: 1 },
  belt:     { name: 'Loopband', size: 1 },
  oven:     { name: 'Oven',     size: 1 },
  autocrafter: { name: 'Autocrafter', size: 2 },
  pump:      { name: 'Waterpomp',       size: 1 },
  pipe:      { name: 'Pijp',            size: 1 },
  boiler:    { name: 'Boiler',          size: 2 },
  generator: { name: 'Stoomgenerator',  size: 2 },
  pole:      { name: 'Stroompaal',      size: 1 },
  lab:       { name: 'Onderzoekslab', size: 3 },
  inserter_long: { name: 'Long-handed inserter', size: 1 },
  inserter_fast: { name: 'Fast inserter', size: 1 },
  underground: { name: 'Underground belt', size: 1 },
  splitter: { name: 'Splitter', size: 2 },
  steel_furnace: { name: 'Steel furnace', size: 2 },
  ...Industry.buildings,
  burner_miner: { name: 'Burner miner', size: 2 },
  burner_inserter: { name: 'Burner inserter', size: 1 },
};
Object.assign(ITEMS, BUILD_DEFS, Object.fromEntries(Object.entries(Industry.names).map(([id, name]) => [id, { name }])));
for (const id of Object.keys(BUILD_DEFS)) RES[id] = { code: null, color: '#91a5b7', dark: '#344959' };
const ASSEMBLERS = new Set(['autocrafter', 'assembler2']);
const PROCESSORS = new Set(['oil_refinery', 'chemical_plant']);
const OVENS = new Set(['oven', 'steel_furnace']);
const MINERS = new Set(['miner', 'burner_miner']);
const BURNERS = new Set(['burner_miner', 'burner_inserter']);
const INSERTERS = { burner_inserter: { len: .50, swing: .10, color: '#b67b50' }, inserter: { len: .50, swing: .10, color: '#7a8896' }, inserter_long: { len: 1.40, swing: .14, color: '#ba5d53' }, inserter_fast: { len: .50, swing: .24, color: '#5a9ed6' }, inserter_stack: { len: .55, swing: .25, color: '#83ae60' } };
const slotRegistry = new WeakMap(); // slot-element -> {kind, id, slot}
let fps = 0, fpsAcc = 0, fpsN = 0;

const TILE = 32; // pixels per tegel bij zoom 1

// ---------------- util
function hash01(n) {
  n = Math.imul(n ^ (n >>> 15), 2246822519);
  n = Math.imul(n ^ (n >>> 13), 3266489917);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
function resIdOfTile(code) {
  for (const k of Object.keys(RES)) if (RES[k].code === code) return k;
  return null;
}
function playerColor(id) {
  const h = hash01(id * 2654435761);
  return `hsl(${Math.floor(h * 360)}, 65%, 60%)`;
}

// ---------------- canvas / camera
function resize() {
  canvas.width = innerWidth * devicePixelRatio;
  canvas.height = innerHeight * devicePixelRatio;
  canvas.style.width = innerWidth + 'px';
  canvas.style.height = innerHeight + 'px';
}
addEventListener('resize', resize);
resize();

function screenToWorld(sx, sy) {
  return {
    x: (sx - innerWidth / 2) / (TILE * camera.zoom) + camera.x,
    y: (sy - innerHeight / 2) / (TILE * camera.zoom) + camera.y,
  };
}

// ---------------- netwerk
function connect(name, tutorial = false) {
  const url = (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + (tutorial ? '/tutorial' : '');
  ws = new WebSocket(url);

  ws.onopen = () => ws.send(JSON.stringify({ t: 'join', name }));

  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    switch (m.t) {
      case 'init': {
        world = {
          w: m.world.w, h: m.world.h,
          tiles: new Uint8Array(m.world.tiles),
          amount: new Float32Array(m.world.amount),
          vegetation: new Uint8Array(m.world.vegetation || m.world.w * m.world.h),
          spawn: m.world.spawn,
          oil: m.world.oil || {},
          patches: m.world.patches || [],
          largeRocks: new Map(),
        };
        tilePatch = new Int32Array(world.w * world.h).fill(-1);
        world.patches.forEach((patch, pid) => {
          const anchor = patch.idxs[0];
          const largeRock = patch.idxs.length === 4 && world.tiles[anchor] === T_ROCK;
          for (const t of patch.idxs) {
            tilePatch[t] = pid;
            if (largeRock) world.largeRocks.set(t, anchor);
          }
        });
        patchUnits = new Array(world.patches.length).fill(null);
        myId = m.you;
        technologies = m.technologies || {};
        techByRecipe = Object.fromEntries(Object.entries(technologies).flatMap(([tech, data]) => data.unlocks.map((id) => [id, tech])));
        researchState = m.research || researchState;
        buildResearchPanel();
        renderResearch();
        tutorialStage = m.tutorialStep ?? null;
        if (m.recipes) {
          CRAFT_UI = Object.entries(m.recipes).map(([id, r]) => ({ id, inputs: Object.entries(r.inputs), n: r.output.n, ms: r.ms, machineOnly: r.machineOnly }));
          buildCraftPanel();
        }
        setCheatMode(m.cheat === true);
        const me = m.players.find((b) => b.id === m.you);
        for (const d of (m.dropped || [])) dropped.set(d.id, d);
        for (const b of (m.buildings || [])) applyBuilding(b);
        receiveBeltItems(m.beltitems || []);
        for (const b of m.players) if (b.id !== m.you) addPlayer(b);
        ensureSelf();
        if (me) {
          self.inv = me.inv;
          resizeInventory(me.inv.slots.length);
          self.name = me.name;
          self.color = me.color || playerColor(myId);
          self.car = me.car;
          self.tx = self.x = me.x;
          self.ty = self.y = me.y;
        }
        renderInventory();
        camera.x = self.x; camera.y = self.y;
        document.getElementById('join').style.display = 'none';
        joined = true;
        if (tutorial) {
          document.getElementById('tutorialExit').hidden = false;
          renderTutorial(m.tutorialStep, m.tutorialComplete);
        }
        document.getElementById('sideMenu').hidden = false;
        break;
      }
      case 'tutorial': {
        if (m.destination) {
          const [x, y] = m.destination;
          camera.x = self.tx = self.x = x;
          camera.y = self.ty = self.y = y;
          mineTarget = null;
          keys = {};
          placing = null;
          dragging = null;
          closePanel();
          invCraftEl.hidden = true;
        }
        renderTutorial(m.step, m.complete);
        break;
      }
      case 'join': addPlayer(m.p); break;
      case 'leave': {
        const p = players.get(m.id);
        if (p && m.id !== myId) players.delete(m.id);
        break;
      }
      case 'pos': {
        for (const b of m.players) {
          if (b.id === myId) {
            self.tx = b.x; self.ty = b.y; self.car = b.car;
            self.mine = !!b.mining; self.mt = b.mt; self.craft = b.craft || 0;
          } else {
            const p = players.get(b.id) || addPlayer(b);
            p.tx = b.x; p.ty = b.y; p.car = b.car; p.mt = b.mt; p.mining = b.mining; p.craft = b.craft || 0;
          }
        }
        break;
      }
      case 'cqueue': {
        setCraftBadges(m.counts || {}); // per-recept counts, sneller dan wachten op pos
        break;
      }
      case 'mined': {
        if (m.by >= 0) FactoryAudio.play(m.res === 'wood' ? 'chop' : 'mine', nearbySound(m.x, m.y));
        const pid = m.patch;
        if (pid != null && world.patches && world.patches[pid]) {
          const patch = world.patches[pid];
          const frac = m.max > 0 ? m.left / m.max : 0;
          const first = patch.idxs[0];
          const detailChanged = world.tiles[first] === T_TREE || Math.ceil(world.amount[first] * 4) !== Math.ceil(Math.fround(frac) * 4);
          for (const t of patch.idxs) world.amount[t] = frac;
          patchUnits[pid] = { left: m.left, max: m.max };
          if (m.cleared) {
            for (const t of patch.idxs) {
              world.tiles[t] = 0;
              world.amount[t] = 0;
              world.largeRocks.delete(t);
            }
            if (mineTarget && tilePatch[mineTarget.y * world.w + mineTarget.x] === pid) {
              mineTarget = null; send({ t: 'stopmine' });
            }
          }
          if (detailChanged || m.cleared) WorldArt.invalidate(world, patch.idxs);
        } else {
          const idx = m.y * world.w + m.x;
          if (m.cleared) { world.tiles[idx] = 0; world.amount[idx] = 0; }
          else if (world.amount[idx] != null) world.amount[idx] = m.left;
          if (idx >= 0 && idx < world.tiles.length) WorldArt.invalidate(world, [idx]);
          if (m.cleared && mineTarget && mineTarget.x === m.x && mineTarget.y === m.y) mineTarget = null;
        }
        break;
      }
      case 'chat': addChat(m.from, m.text, false); break;
      case 'ai': receiveHelpReply(m); break;
      case 'cheat': setCheatMode(m.enabled === true); break;
      case 'research': updateResearch(m.state); break;
      case 'drop': dropped.set(m.item.id, m.item); break;
      case 'pickup': dropped.delete(m.id); break;
      case 'inv': {
        if (self) {
          self.inv = m.inv;
          resizeInventory(m.inv.slots.length);
          renderInventory();
        }
        if (placing && !placing.free && !m.inv.slots.some((slot) => slot?.id === placing.type)) {
          placing = null;
          updateHotbar();
        }
        break;
      }
      case 'place':
        applyBuilding(m.b);
        if (m.clearedVegetation?.length) {
          for (const index of m.clearedVegetation) world.vegetation[index] = 0;
          WorldArt.invalidate(world, m.clearedVegetation);
        }
        FactoryAudio.play('build', nearbySound(m.b.x, m.b.y));
        break;
      case 'remove':
        removeBuilding(m.id);
        FactoryAudio.play('remove', nearbySound(m.x, m.y));
        break;
      case 'craftdone': FactoryAudio.play('craft'); break;
      case 'bupdate': updateBuilding(m); break;
      case 'belts': receiveBeltItems(m.items || []); pipeState = m.pipes || {}; break;
      case 'nets':
        netEnergy = { ...m.nets };
        if (openPanel) renderPanel();
        break;
      case 'perr': toast(m.msg); break;
    }
  };

  ws.onclose = (event) => {
    if (joined) setTimeout(() => location.reload(), 1200);
    else toast(event.reason || 'Kan geen verbinding maken met de server. Probeer opnieuw.');
  };
}

function nearbySound(x, y) {
  if (!self || !Number.isFinite(x) || !Number.isFinite(y)) return 0;
  const distance = Math.hypot(x + .5 - self.x, y + .5 - self.y);
  return Math.max(0, 1 - distance / 14) ** 2;
}

function addPlayer(b) {
  const p = {
    id: b.id, name: b.name, x: b.x, y: b.y, tx: b.x, ty: b.y,
    color: b.color || playerColor(b.id), car: b.car, mt: null, mining: false,
    facing: 'south', step: 0, stride: 0,
  };
  players.set(b.id, p);
  return p;
}

function ensureSelf() {
  if (self) return;
  self = { id: myId, name: '', x: world.spawn.x, y: world.spawn.y,
           tx: world.spawn.x, ty: world.spawn.y,
           color: playerColor(myId), facing: 'south', step: 0, stride: 0,
           inv: { slots: new Array(16).fill(null), cursor: null }, mt: null, mine: false };
}

function send(obj) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(obj)); }

// ---------------- machines: helpers
function bpKey(x, y) { return x + ',' + y; }

// footprint van een type op (x,y)
function footprint(type, x, y, rot = 0) {
  const size = BUILD_DEFS[type].size;
  if (type !== 'generator' && Industry.beltKind(type) !== 'splitter' && size > 1) {
    const fp = [];
    for (let dy = 0; dy < size; dy++) for (let dx = 0; dx < size; dx++) fp.push([x + dx, y + dy]);
    return fp;
  }
  if (Industry.beltKind(type) === 'splitter') return [[x, y], [x + rot % 2, y + 1 - rot % 2]];
  // stoomgenerator 2x6: even rot = 6 breed x 2 hoog, oneven rot = 2 breed x 6 hoog
  if (type === 'generator') {
    const fp = [];
    if (rot % 2 === 0) { for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) fp.push([x + i, y + j]); }
    else { for (let i = 0; i < 2; i++) for (let j = 0; j < 6; j++) fp.push([x + i, y + j]); }
    return fp;
  }
  // waterpomp 1x2: (x,y) = landhelft, rot wijst naar de waterhelft
  if (type === 'pump') { const [dx, dy] = DIRS[rot % 4]; return [[x, y], [x + dx, y + dy]]; }
  return [[x, y]];
}

// bouwt een lokaal geldigheids-voorspel (server blijft autoritair)
function placeValid(type, x, y, rot = 0) {
  if (!world) return false;
  if (type === 'pump') {
    // waterhelft moet op het water staan, landhelft op land
    const [dx, dy] = DIRS[rot % 4];
    const wx = x + dx, wy = y + dy;
    if (wx < 0 || wy < 0 || wx >= world.w || wy >= world.h) return false;
    if (world.tiles[wy * world.w + wx] !== T_WATER) return false;
    const land = world.tiles[y * world.w + x];
    if (land === T_WATER || land === T_TREE || land === T_OIL || land === T_ROCK || land === T_CLIFF) return false;
    if (buildingMap.has(bpKey(x, y)) || buildingMap.has(bpKey(wx, wy))) return false;
    if (self && Math.abs(self.x - (x + 0.5)) < 0.7 && Math.abs(self.y - (y + 0.5)) < 0.7) return false;
    return true;
  }
  for (const [fx, fy] of footprint(type, x, y, rot)) {
    if (fx < 0 || fy < 0 || fx >= world.w || fy >= world.h) return false;
    const code = world.tiles[fy * world.w + fx];
    if (code === T_WATER || code === T_TREE || code === T_ROCK || code === T_CLIFF || (code === T_OIL && type !== 'pumpjack')) return false;
    if (buildingMap.has(bpKey(fx, fy))) return false;
    for (const p of players.values()) {
      if (Math.abs(p.x - (fx + 0.5)) < 0.7 && Math.abs(p.y - (fy + 0.5)) < 0.7) return false;
    }
    if (self && Math.abs(self.x - (fx + 0.5)) < 0.7 && Math.abs(self.y - (fy + 0.5)) < 0.7) return false;
  }
  if (type === 'pumpjack' && world.tiles[(y + 1) * world.w + x + 1] !== T_OIL) return false;
  // miner moet op erts staan
  if (MINERS.has(type)) {
    let onOre = false;
    for (const [fx, fy] of footprint(type, x, y, rot)) {
      if (world.tiles[fy * world.w + fx] > T_WATER && world.tiles[fy * world.w + fx] < T_TREE) onOre = true;
    }
    if (!onOre) return false;
  }
  return true;
}

function buildingAtTile(tx, ty) {
  // eerst exacte match, dan binnen een miner-footprint
  return buildingMap.get(bpKey(tx, ty)) || null;
}

// ---------------- machines: render
// Machines die stroom verbruiken (spiegel van server POWER_CONSUMERS; geen pomp!) — zonder stroom flitst er een ⚡
const POWER_CONSUMERS = new Set(['miner', ...Object.keys(INSERTERS).filter((type) => !BURNERS.has(type)), ...ASSEMBLERS, 'lab', ...Object.keys(Industry.buildings).filter((id) => Industry.buildings[id].power)]);

// Flitsend ⚡-badge op machines zonder stroom (geen net of leeg net)
function hasBurnableFuel(b) {
  return b.fuel >= (b.fuelId === 'wood' ? 2 : 1);
}

function drawPowerWarning(b, cx, cy, ts, t) {
  const burner = BURNERS.has(b.type);
  const ok = burner ? b.fuel || b.charge || b.buf : b.powered;
  if (ok) return;
  let left = b.x, right = b.x, top = b.y;
  for (const [x, y] of footprint(b.type, b.x, b.y, b.rot)) {
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, y);
  }
  const px = ((left + right + 1) / 2 - cx) * ts + innerWidth / 2;
  const py = (top + 0.18 - cy) * ts + innerHeight / 2;
  const blink = 0.25 + 0.75 * Math.abs(Math.sin(t * 5));
  ctx.save();
  ctx.globalAlpha = blink;
  ctx.fillStyle = 'rgba(150, 30, 30, 0.75)';
  ctx.beginPath(); ctx.arc(px, py, ts * 0.34, 0, 7); ctx.fill();
  ItemIcons.draw(ctx, burner ? 'heat' : 'power', px, py, Math.max(12, ts * 0.52));
  ctx.restore();
}

function drawBelt(b, sx, sy, ts, t, valid) {
  const inputs = BeltPath.inputs(b, buildingAtTile);
  const cargo = beltCargoInputs.get(bpKey(b.x, b.y));
  if (cargo) for (const direction of cargo) if (!inputs.includes(direction)) inputs.push(direction);
  const main = inputs.includes(b.rot) ? b.rot : inputs[0];
  const point = {};
  ctx.save();
  ctx.translate(sx, sy);
  ctx.scale(ts, ts);
  ctx.lineCap = 'butt';
  ctx.beginPath();
  for (const direction of inputs) {
    BeltPath.point(b.rot, direction, 0, point);
    ctx.moveTo(point.x, point.y);
    BeltPath.point(b.rot, direction, 1, point);
    ctx.quadraticCurveTo(0, 0, point.x, point.y);
  }
  ctx.strokeStyle = '#202a29';
  ctx.lineWidth = .82;
  ctx.stroke();
  ctx.strokeStyle = valid ? '#67716b' : '#9d6559';
  ctx.lineWidth = .74;
  ctx.stroke();
  ctx.strokeStyle = valid ? '#2e3b3d' : '#553431';
  ctx.lineWidth = .58;
  ctx.stroke();

  for (const direction of inputs) {
    const end = direction === main ? 1 : .53;
    const phase = ((t * (b.type === 'belt_fast' ? 3.2 : 1.6)) % .25 + .25) % .25;
    for (let u = phase; u < end; u += .25) {
      BeltPath.point(b.rot, direction, u, point);
      ctx.save();
      ctx.translate(point.x, point.y);
      ctx.rotate(point.angle);
      ctx.strokeStyle = '#151d1f99';
      ctx.lineWidth = .026;
      ctx.beginPath(); ctx.moveTo(0, -.26); ctx.lineTo(0, .26); ctx.stroke();
      ctx.strokeStyle = valid ? (b.type === 'belt_fast' ? '#e57563' : '#d9af66') : '#c98773';
      ctx.lineWidth = .037;
      ctx.beginPath(); ctx.moveTo(-.058, -.085); ctx.lineTo(.027, 0); ctx.lineTo(-.058, .085); ctx.stroke();
      ctx.restore();
    }
  }
  ctx.restore();
}

function pipeConnections(b) {
  const connections = [];
  DIRS.forEach(([dx, dy], direction) => {
    const neighbor = buildingAtTile(b.x + dx, b.y + dy);
    if (!neighbor) return;
    if (['pipe', 'pump', 'boiler', 'generator'].includes(neighbor.type)
      || (Industry.buildings[neighbor.type] && Industry.fluidPorts({ ...neighbor, ...neighbor.industry })
        .some(port => port.x === b.x && port.y === b.y))) {
      connections.push(direction);
    }
  });
  return connections.length ? connections : [b.rot, (b.rot + 2) % 4];
}

function pipePath(connections, flow) {
  const path = new Path2D();
  const point = (direction, distance) => DIRS[direction].map(component => component * distance);
  if (connections.length === 2) {
    const [first, second] = connections[0] === flow ? [...connections].reverse() : connections;
    path.moveTo(...point(first, .5));
    if ((first + 2) % 4 !== second) {
      path.lineTo(...point(first, .27));
      path.quadraticCurveTo(0, 0, ...point(second, .27));
    }
    path.lineTo(...point(second, .5));
  } else {
    for (const direction of connections) {
      const edge = point(direction, .5);
      if (direction === (flow + 2) % 4 && flow >= 0) {
        path.moveTo(...edge);
        path.lineTo(0, 0);
      } else {
        path.moveTo(0, 0);
        path.lineTo(...edge);
      }
    }
  }
  return path;
}

function drawPipe(b, sx, sy, ts, t, valid) {
  const state = pipeState[b.id] || {};
  const fluid = state.f || (state.s ? 'steam' : state.w ? 'water' : null);
  const flow = (state.f ? state.fd : state.s ? state.sd : state.wd) ?? -1;
  const path = pipePath(pipeConnections(b), flow);
  ctx.save();
  ctx.translate(sx, sy);
  ctx.scale(ts, ts);
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'round';
  for (const [width, color] of [
    [.37, '#202b30'], [.29, valid ? '#94a4a2' : '#96675e'], [.20, valid ? '#435d64' : '#5e3b36'],
  ]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke(path);
  }
  if (fluid) {
    ctx.strokeStyle = valid ? Industry.liquids[fluid] : '#e07070';
    ctx.lineWidth = .09;
    ctx.lineCap = 'round';
    ctx.setLineDash([.15, .31]);
    ctx.lineDashOffset = flow < 0 ? 0 : -((t * .65) % .46);
    ctx.stroke(path);
  }
  ctx.restore();
}

function drawFluidPorts(b, cx, cy, ts, valid) {
  for (const [x, y] of footprint(b.type, b.x, b.y, b.rot)) {
    const sx = (x + .5 - cx) * ts + innerWidth / 2;
    const sy = (y + .5 - cy) * ts + innerHeight / 2;
    for (const [dx, dy] of DIRS) {
      const neighbor = buildingAtTile(x + dx, y + dy);
      if (neighbor?.type !== 'pipe') continue;
      const state = pipeState[neighbor.id];
      const fluid = state?.s ? '#d9e7e7' : state?.w ? '#70bfd0' : '#829496';
      ctx.save();
      ctx.translate(sx + dx * ts * .5, sy + dy * ts * .5);
      ctx.rotate(Math.atan2(dy, dx));
      WorldArt.chassis(ctx, -ts * .19, -ts * .215, ts * .38, ts * .43, 'iron', valid);
      ctx.fillStyle = valid ? fluid : '#996053';
      ctx.fillRect(-ts * .23, -ts * .105, ts * .46, ts * .21);
      ctx.fillStyle = '#e5eee77c';
      ctx.fillRect(-ts * .22, -ts * .092, ts * .44, ts * .035);
      ctx.restore();
    }
  }
}

function drawIndustry(b, cx, cy, ts, t, valid) {
  const def = BUILD_DEFS[b.type];
  const cxOffset = def.size / 2;
  const sx = ((b.car?.vx ?? b.x + cxOffset) - cx) * ts + innerWidth / 2;
  const sy = ((b.car?.vy ?? b.y + cxOffset) - cy) * ts + innerHeight / 2;
  const w = ts * def.size;
  if (b.type === 'car') {
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate((b.car?.heading ?? b.rot * Math.PI / 2) + Math.PI / 2);
    ItemIcons.draw(ctx, 'car', 0, 0, ts * 1.28);
    ctx.restore();
    return;
  }
  const finish = b.type === 'oil_refinery' ? 'copper' : b.type === 'storage_tank' ? 'steel' : 'teal';
  WorldArt.staticMachine(ctx, b.type, sx, sy, w, w, valid, finish, .99);
  const state = b.industry || {};
  for (const port of Industry.fluidPorts({ ...b, ...state })) {
    const [dx, dy] = [port.x + .5 - b.x - cxOffset, port.y + .5 - b.y - cxOffset];
    const px = sx + (dx - Math.sign(dx) * (Math.abs(dx) > Math.abs(dy) ? .56 : 0)) * ts;
    const py = sy + (dy - Math.sign(dy) * (Math.abs(dy) > Math.abs(dx) ? .56 : 0)) * ts;
    const contents = pipeState[buildingAtTile(port.x, port.y)?.id];
    const fluid = state.tank?.id || port.id || contents?.f || (contents?.w ? 'water' : contents?.s ? 'steam' : null);
    ctx.fillStyle = '#28333a';
    ctx.beginPath(); ctx.arc(px, py, ts * .205, 0, 7); ctx.fill();
    ctx.fillStyle = Industry.liquids[fluid] || '#869497';
    ctx.beginPath(); ctx.arc(px, py, ts * .126, 0, 7); ctx.fill();
  }
  if (state.running) {
    ctx.fillStyle = 'rgba(242,192,109,' + (.7 + .25 * Math.sin(t * 5 + b.id)) + ')';
    ctx.beginPath(); ctx.arc(sx + w * .27, sy + w * .24, ts * .09, 0, 7); ctx.fill();
  }
}

function drawBuilding(b, cx, cy, ts, ghost, valid, t = 0) {
  const { x, y, type, rot } = b;
  const kind = Industry.beltKind(type);
  if (MINERS.has(type)) {
    const sx = (x + 1 - cx) * ts + innerWidth / 2;
    const sy = (y + 1 - cy) * ts + innerHeight / 2;
    ctx.globalAlpha = ghost ? .6 : 1;
    WorldArt.staticMachine(ctx, type, sx, sy, ts * 2, ts * 2, valid, type === 'burner_miner' ? 'copper' : 'iron', 1.13);
    if (!ghost && b.active) {
      for (let i = 0; i < 4; i++) {
        const phase = (t * 2.4 + i * .25) % 1;
        const direction = i % 2 === 0 ? -1 : 1;
        ctx.fillStyle = `rgba(221,193,142,${.76 * (1 - phase)})`;
        ctx.beginPath();
        ctx.arc(sx + direction * ts * (.08 + phase * .55), sy + ts * (.57 - phase * .29),
          ts * (.052 + phase * .054), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    if (!ghost) drawPowerWarning(b, cx, cy, ts, t);
    return;
  }
  const sx = (x + 0.5 - cx) * ts + innerWidth / 2;
  const sy = (y + 0.5 - cy) * ts + innerHeight / 2;
  ctx.globalAlpha = ghost ? 0.6 : 1;
  if (type === 'chest') {
    WorldArt.staticMachine(ctx, type, sx, sy, ts, ts, valid, 'wood', 1.17);
  } else if (INSERTERS[type]) {
    const arm = INSERTERS[type];
    WorldArt.chassis(ctx, sx - ts * .41, sy - ts * .41, ts * .82, ts * .82, type === 'burner_inserter' ? 'copper' : 'iron', valid);
    ctx.fillStyle = valid ? arm.color : '#8a5050';
    ctx.beginPath(); ctx.arc(sx, sy, ts * 0.26, 0, 7); ctx.fill();
    ctx.fillStyle = valid ? '#4a5560' : '#5a3030';
    ctx.beginPath(); ctx.arc(sx, sy, ts * 0.14, 0, 7); ctx.fill();

    // arm: volgt server-status.
    // b.buf gevuld  → arm beweegt naar duw-kant (swing=1) en houdt item vast.
    // b.buf leeg    → arm beweegt terug naar pak-kant (swing=0), lege tang.
    // De lerp duurt ~500ms (matches INSERTER_HOLD op server) voor vloeiende beweging.
    const d = DIRS[rot % 4];
    const frontAngle = Math.atan2(d[1], d[0]);
    const target = b.buf ? 1 : 0;
    if (b._swing == null) b._swing = target;
    b._swing += (target - b._swing) * arm.swing; // ~500ms om doel te bereiken
    if (Math.abs(target - b._swing) < 0.01) b._swing = target;
    const swing = b._swing;
    const holding = !!b.buf;
    const ang = frontAngle + swing * Math.PI;
    const len = ts * arm.len;
    const ax = sx + Math.cos(ang) * len;
    const ay = sy + Math.sin(ang) * len;

    // De metalen grijparm houdt zijn bestaande draaianimatie.
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ax, ay);
    ctx.strokeStyle = '#252b2b';
    ctx.lineWidth = Math.max(4, ts * .22);
    ctx.stroke();
    ctx.strokeStyle = valid ? arm.color : '#ad6c63';
    ctx.lineWidth = Math.max(3, ts * .15);
    ctx.stroke();
    ctx.strokeStyle = '#efead194';
    ctx.lineWidth = Math.max(.8, ts * .037);
    ctx.stroke();

    // tang (gripper) aan het uiteinde: twee pootjes in een V
    const open = holding ? 0.30 : 0.55 + 0.14 * Math.sin(t * 3.2 + b.id);
    const gLen = ts * 0.26;
    ctx.strokeStyle = valid ? '#e2e8f0' : '#e08080';
    ctx.lineWidth = Math.max(2, ts * 0.09);
    for (const side of [-1, 1]) {
      const ga = ang + side * open;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(ax + Math.cos(ga) * gLen, ay + Math.sin(ga) * gLen);
      ctx.stroke();
    }
    // knoopje op de tang
    ctx.fillStyle = valid ? '#e2e8f0' : '#e08080';
    ctx.beginPath(); ctx.arc(ax, ay, Math.max(2, ts * 0.07), 0, 7); ctx.fill();

    // vastgehouden item: alleen zichtbaar wanneer de inserter écht een item vasthoudt
    if (holding && ITEMS[b.buf.res]) {
      const hx = ax + Math.cos(ang) * ts * 0.18;
      const hy = ay + Math.sin(ang) * ts * 0.18;
      ItemIcons.draw(ctx, b.buf.res, hx, hy, Math.max(10, ts * 0.39));
    }
    ctx.lineCap = 'butt';
  } else if (type === 'lab') {
    const bx = sx + ts, by = sy + ts;
    const frame = ts * 2.82;
    WorldArt.chassis(ctx, bx - frame / 2, by - frame / 2, frame, frame, 'teal', valid);
    const glass = ctx.createRadialGradient(bx - ts * .36, by - ts * .5, 0, bx, by, ts * 1.08);
    glass.addColorStop(0, '#66868c');
    glass.addColorStop(.55, '#3c6169');
    glass.addColorStop(1, '#1d303b');
    ctx.fillStyle = glass;
    ctx.beginPath(); ctx.arc(bx, by - ts * 0.09, ts * 1.03, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#a0bab3';
    ctx.lineWidth = Math.max(1.2, ts * .045);
    ctx.beginPath(); ctx.arc(bx, by - ts * 0.09, ts * 0.94, 0, Math.PI * 2); ctx.stroke();
    for (const [i, id] of ['science_red', 'science_green'].entries()) {
      const px = bx + (i - 0.5) * ts * 0.73;
      const filled = b.science?.some((slot) => slot.id === id && (slot.n > 0 || slot.charge > 0));
      ctx.fillStyle = '#6e9aaf';
      ctx.fillRect(px - ts * 0.085, by - ts * 0.54, ts * 0.17, ts * 0.27);
      ctx.beginPath();
      ctx.moveTo(px - ts * 0.08, by - ts * 0.40);
      ctx.lineTo(px - ts * 0.27, by + ts * 0.18);
      ctx.lineTo(px + ts * 0.27, by + ts * 0.18);
      ctx.lineTo(px + ts * 0.08, by - ts * 0.40);
      ctx.closePath();
      ctx.fillStyle = filled ? RES[id].color : '#395866';
      ctx.fill();
    }
    ctx.strokeStyle = '#d7e8d98c';
    ctx.lineWidth = Math.max(1, ts * .065);
    ctx.beginPath(); ctx.arc(bx, by - ts * .09, ts * .78, Math.PI * 1.12, Math.PI * 1.65); ctx.stroke();
    const tech = technologies[researchState.queue[0]];
    const active = !ghost && b.powered && tech?.packs.every((id) =>
      b.science.some((slot) => slot.id === id && (slot.n > 0 || slot.charge > 0)));
    ctx.fillStyle = active ? '#74dcd2' : '#54727f';
    ctx.fillRect(bx - ts * 0.40, by + ts * 1.05, ts * 0.80, ts * 0.08);
  } else if (kind === 'underground' || kind === 'splitter') {
    for (const [fx, fy] of footprint(type, x, y, rot)) {
      const px = (fx + 0.5 - cx) * ts + innerWidth / 2;
      const py = (fy + 0.5 - cy) * ts + innerHeight / 2;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(rot * Math.PI / 2);
      WorldArt.chassis(ctx, -ts * .5, -ts * .43, ts, ts * .86, 'iron', valid);
      ctx.fillStyle = type.endsWith('_fast') ? '#c36557' : '#d0a45f';
      ctx.fillRect(-ts * 0.38, -ts * 0.31, ts * 0.76, ts * 0.12);
      ctx.fillRect(-ts * 0.38, ts * 0.19, ts * 0.76, ts * 0.12);
      ctx.fillStyle = '#13232b';
      if (kind === 'underground') {
        const end = b.exit ? -ts * .47 : ts * .14;
        ctx.fillRect(end, -ts * .36, ts * .33, ts * .72);
        WorldArt.chassis(ctx, end + ts * .03, -ts * .35, ts * .27, ts * .15, 'copper', valid);
      } else {
        WorldArt.chassis(ctx, -ts * .13, -ts * .5, ts * .24, ts, 'copper', valid);
      }
      ctx.fillStyle = '#ffdf91';
      ctx.beginPath(); ctx.moveTo(ts * 0.17, 0); ctx.lineTo(-ts * 0.11, -ts * 0.12); ctx.lineTo(-ts * 0.11, ts * 0.12); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  } else if (kind === 'belt') {
    drawBelt(b, sx, sy, ts, t, valid);
  } else if (type === 'pump') {
    const [dx, dy] = DIRS[rot];
    const wx = sx + dx * ts, wy = sy + dy * ts;
    const pulse = .5 + .5 * Math.sin(t * 2.8 + (b.id || 0));
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(wx, wy);
    ctx.strokeStyle = '#24353b'; ctx.lineWidth = ts * .29; ctx.stroke();
    ctx.strokeStyle = '#8faeaa'; ctx.lineWidth = ts * .17; ctx.stroke();
    ctx.lineCap = 'butt';
    ctx.fillStyle = '#23353b';
    ctx.beginPath(); ctx.arc(wx, wy, ts * .30, 0, 7); ctx.fill();
    ctx.strokeStyle = '#8ea8a4';
    ctx.lineWidth = ts * .07;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(147,216,215,' + (.25 + pulse * .32) + ')';
    ctx.lineWidth = Math.max(1, ts * .035);
    ctx.beginPath(); ctx.arc(wx, wy, ts * (.34 + pulse * .10), 0, 7); ctx.stroke();
    WorldArt.staticMachine(ctx, type, sx, sy, ts, ts, valid, 'teal', 1.09);
  } else if (type === 'pipe') {
    drawPipe(b, sx, sy, ts, t, valid);
  } else if (type === 'boiler') {
    // stalen ketel met vuurdeur + voortgangsbalk (2x2)
    const seed = b.id || 0;
    const bx = (x + 1 - cx) * ts + innerWidth / 2;   // midden van 2x2
    const by = (y + 1 - cy) * ts + innerHeight / 2;
    const w2 = ts * 2;
    WorldArt.staticMachine(ctx, type, bx, by, w2, w2, valid, 'copper', 1.07);
    drawFluidPorts(b, cx, cy, ts, valid);
    const { boilerCycleMs, steamPerCycle, boilerSteamCapacity } = Industry.steamPower;
    const busy = !ghost && hasBurnableFuel(b) && b.water >= 1 &&
      (b.out?.n || 0) + steamPerCycle <= boilerSteamCapacity;
    const glow = busy ? 0.5 + 0.5 * Math.sin(t * 6 + seed) : 0;
    if (busy) {
      const light = ctx.createRadialGradient(bx - ts * .23, by + ts * .18, 0, bx - ts * .23, by + ts * .18, ts * .45);
      light.addColorStop(0, 'rgba(255,172,78,' + (.18 + .24 * glow) + ')');
      light.addColorStop(1, '#ff813500');
      ctx.fillStyle = light;
      ctx.fillRect(bx - ts * .73, by - ts * .3, ts, ts);
    }
    if (b.prog > 0 && b.prog < boilerCycleMs) {
      const bw = ts * 1.6, bh = Math.max(3, ts * 0.14);
      const bby = by - ts * 0.9;
      ctx.fillStyle = 'rgba(0,0,0,.45)';
      ctx.fillRect(bx - bw / 2, bby, bw, bh);
      ctx.fillStyle = '#d8dde5';
      ctx.fillRect(bx - bw / 2, bby, bw * Math.min(1, b.prog / boilerCycleMs), bh);
    }
  } else if (type === 'generator') {
    // stoomgenerator: grote kast met bliksem, gele gloed als hij levert (2x6)
    const seed = b.id || 0;
    const horiz = rot % 2 === 0;
    const gw = horiz ? ts * 6 : ts * 2;
    const gh = horiz ? ts * 2 : ts * 6;
    const gsx = horiz ? (x + 3 - cx) * ts + innerWidth / 2 : (x + 1 - cx) * ts + innerWidth / 2;
    const gsy = horiz ? (y + 1 - cy) * ts + innerHeight / 2 : (y + 3 - cy) * ts + innerHeight / 2;
    const hasNet = b.net != null;
    WorldArt.chassis(ctx, gsx - gw * .48, gsy - gh * .45, gw * .96, gh * .9, 'steel', valid);
    ctx.save();
    ctx.translate(gsx, gsy);
    ctx.rotate(rot * Math.PI / 2);
    for (const offset of [-1.57, 1.57]) ItemIcons.draw(ctx, 'generator', ts * offset, -ts * .045, ts * 2.18);
    WorldArt.chassis(ctx, -ts * .66, -ts * .50, ts * 1.32, ts, 'copper', valid);
    for (const offset of [-.40, -.22, .22, .40]) {
      ctx.fillStyle = '#243236';
      ctx.fillRect(ts * (offset - .04), -ts * .27, ts * .08, ts * .54);
    }
    ctx.restore();
    drawFluidPorts(b, cx, cy, ts, valid);
    const active = hasNet && (b.steam || 0) > 0;
    if (active) {
      const glow = 0.5 + 0.5 * Math.sin(t * 8 + seed);
      ctx.save();
      ctx.globalAlpha = 0.25 + glow * 0.3;
      ctx.fillStyle = '#ffe066';
      ctx.beginPath(); ctx.arc(gsx, gsy, Math.min(gw, gh) * 0.4, 0, 7); ctx.fill();
      ctx.restore();
    }
    const baseA = ghost ? 0.6 : 1;
    ctx.globalAlpha = active ? baseA : baseA * 0.5;
    ItemIcons.draw(ctx, 'power', gsx, gsy, ts * 0.79);
    ctx.globalAlpha = baseA;
  } else if (Industry.poles[type]) {
    // stroompaal met dwarsbalk, knopje verlicht als het net stroom levert
    const seed = b.id || 0;
    const on = b.net != null && (netEnergy[b.net] || 0) > 0;
    const span = BUILD_DEFS[type].size;
    ItemIcons.draw(ctx, type, sx + (span - 1) * ts / 2, sy + (span - 1) * ts / 2, ts * span * 1.12);
    ctx.fillStyle = on ? `rgba(255,224,102,${0.7 + 0.3 * Math.sin(t * 5 + seed)})` : '#3a3f47';
    ctx.beginPath(); ctx.arc(sx, sy - ts * 0.32, ts * 0.12, 0, 7); ctx.fill();
    // vaag 5x5 aura-kader
    ctx.strokeStyle = on ? 'rgba(255,224,102,0.15)' : 'rgba(160,170,180,0.12)';
    ctx.lineWidth = Math.max(1, ts * 0.05);
    const cover = Industry.poles[type].coverage;
    const offset = (span - 1) / 2;
    ctx.strokeRect(sx + ts * (offset - cover - .5), sy + ts * (offset - cover - .5), ts * (cover * 2 + 1), ts * (cover * 2 + 1));
  } else if (OVENS.has(type)) {
    const size = BUILD_DEFS[type].size;
    const sx = (x + size / 2 - cx) * ts + innerWidth / 2;
    const sy = (y + size / 2 - cy) * ts + innerHeight / 2;
    const tile = ts * size;
    WorldArt.staticMachine(ctx, type, sx, sy, tile, tile, valid, type === 'steel_furnace' ? 'steel' : 'brick', 1.10);
    const firing = !ghost && b.active;
    const flameX = sx + tile * .025, flameY = sy + tile * .105;
    if (firing) {
      const glow = .38 + .20 * Math.sin(t * 6 + b.id);
      const light = ctx.createRadialGradient(flameX, flameY, 0, flameX, flameY, tile * .33);
      light.addColorStop(0, 'rgba(255,176,77,' + glow + ')');
      light.addColorStop(1, '#f0803600');
      ctx.fillStyle = light;
      ctx.fillRect(flameX - tile * .34, flameY - tile * .34, tile * .68, tile * .68);
      for (let i = 0; i < 3; i++) {
        const phase = (t * 2.8 + i / 3) % 1;
        const sparkX = flameX + tile * (.11 * (i - 1) + .022 * Math.sin(t * 9 + i));
        ctx.fillStyle = `rgba(255,215,121,${1 - phase})`;
        ctx.beginPath();
        ctx.arc(sparkX, flameY + tile * (.07 - phase * .19), tile * .028, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.fillStyle = '#382321a0';
      ctx.beginPath(); ctx.ellipse(flameX, flameY, tile * .15, tile * .115, 0, 0, 7); ctx.fill();
    }
  } else if (ASSEMBLERS.has(type)) {
    // 2x2 machine: staalblauwe kast, draaiend tandwiel + voortgangsbalk
    // (sx/sy hier = midden van de 2x2, overschaduwt de 1x1-versies)
    const size = BUILD_DEFS[type].size;
    const sx = (x + size / 2 - cx) * ts + innerWidth / 2;
    const sy = (y + size / 2 - cy) * ts + innerHeight / 2;
    const w = ts * size;
    ctx.globalAlpha = ghost ? 0.55 : 1;
    const hasRecipe = !!(b.ac && b.ac.recipe);
    const busy = !ghost && b.active;
    WorldArt.staticMachine(ctx, type, sx, sy, w, w, valid, 'teal', 1.07);
    const gearY = sy + ts * .02;
    ctx.save();
    ctx.translate(sx - ts * .035, gearY);
    ctx.fillStyle = '#293936';
    ctx.beginPath(); ctx.arc(0, 0, ts * .37, 0, 7); ctx.fill();
    ctx.rotate(busy ? t * 4 + b.id : 0);
    ItemIcons.draw(ctx, 'gear', 0, 0, ts * .91);
    ctx.restore();
    // geselecteerd recept (klein item-icoon onder het tandwiel)
    if (hasRecipe) ItemIcons.draw(ctx, b.ac.recipe, sx, sy + ts * 0.53, ts * 0.64);
    // voortgangsbalk
    if (b.ac) {
      const bw = w * 0.8;
      const bh = Math.max(4, ts * 0.12);
      const by = sy + w / 2 - bh - ts * 0.1;
      ctx.fillStyle = 'rgba(0,0,0,.45)';
      ctx.fillRect(sx - bw / 2, by, bw, bh);
      const frac = Math.min(1, Math.max(0, (b.ac.prog || 0) / craftDuration(b.ac.recipe)));
      if (frac > 0) {
        ctx.fillStyle = '#7fd1b0';
        ctx.fillRect(sx - bw / 2, by, bw * frac, bh);
      }
    }
    ctx.globalAlpha = 1;
    if (!ghost) drawPowerWarning(b, cx, cy, ts, t); // autocrafter = stroomverbruiker
    return;
  } else if (Industry.buildings[type]) {
    drawIndustry(b, cx, cy, ts, t, valid);
  }
  if ((POWER_CONSUMERS.has(type) || BURNERS.has(type)) && !ghost) drawPowerWarning(b, cx, cy, ts, t); // 1x1 (inserter)
  ctx.globalAlpha = 1;
}

function receiveBeltItems(items) {
  const next = new Map();
  beltCargoInputs = new Map();
  for (const item of items) {
    const previous = beltItems.get(item.id);
    next.set(item.id, {
      ...item, tx: item.x, ty: item.y,
      x: previous?.x ?? item.x, y: previous?.y ?? item.y,
    });
    if (item.from != null) {
      const key = bpKey(item.bx, item.by);
      if (!beltCargoInputs.has(key)) beltCargoInputs.set(key, new Set());
      beltCargoInputs.get(key).add(item.from);
    }
  }
  beltItems = next;
}

function drawBelts(cx, cy, ts, dt) {
  for (const it of beltItems.values()) {
    if (it.res === 'water' || it.res === 'steam') continue; // die zie je in de pijp-animatie
    if (!ITEMS[it.res]) continue;
    const smooth = Math.min(1, dt * 30);
    it.x += (it.tx - it.x) * smooth;
    it.y += (it.ty - it.y) * smooth;
    const sx = (it.x - cx) * ts + innerWidth / 2;
    const sy = (it.y - cy) * ts + innerHeight / 2;
    const size = Math.max(12, ts * .53);
    if (sx < -size || sy < -size || sx > innerWidth + size || sy > innerHeight + size) continue;
    ItemIcons.draw(ctx, it.res, sx, sy, size);
    if (it.n > 1 && ts >= 26) {
      ctx.save();
      ctx.font = `700 ${Math.max(8, ts * .23)}px Segoe UI, sans-serif`;
      ctx.textAlign = 'right';
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#172328';
      ctx.fillStyle = '#f9ecc9';
      ctx.strokeText(it.n, sx + size / 2, sy + size / 2);
      ctx.fillText(it.n, sx + size / 2, sy + size / 2);
      ctx.restore();
    }
  }
}

// ---------------- machines: netwerk-updates
function applyBuilding(m) {
  const b = m;
  if (ASSEMBLERS.has(b.type)) b.ac = { prog: b.progress || 0, recipe: b.recipe, inputs: b.inputs, out: b.out };
  if (b.type === 'pipe') { b.water = 0; b.steam = 0; } // vloeistofniveau komt via de belts-sync
  buildingsById.set(b.id, b);
  for (const [fx, fy] of footprint(b.type, b.x, b.y, b.rot)) buildingMap.set(bpKey(fx, fy), b);
}
function removeBuilding(id) {
  const b = buildingsById.get(id);
  if (!b) return;
  for (const [fx, fy] of footprint(b.type, b.x, b.y, b.rot)) {
    if (buildingMap.get(bpKey(fx, fy)) === b) buildingMap.delete(bpKey(fx, fy));
  }
  buildingsById.delete(id);
  if (openPanel && openPanel.id === id) closePanel();
}
function updateBuilding(m) {
  const b = buildingsById.get(m.id);
  if (!b) return;
  if (m.car) {
    buildingMap.delete(bpKey(b.x, b.y));
    b.car = m.car;
    b.x = m.car.x; b.y = m.car.y;
    buildingMap.set(bpKey(b.x, b.y), b);
  }
  if (m.industry) b.industry = m.industry;
  if (m.storage) b.storage = m.storage;
  if (m.science) b.science = m.science;
  if ('store' in m) b.store = m.store;
  if ('active' in m) b.active = m.active;
  if ('powered' in m) b.powered = m.powered;
  // buf kan null zijn (item geplaatst) — update altijd wanneer het veld present is
  if ('buf' in m) {
    if (m.buf) b._lastRes = m.buf.res; // onthoud laatste res voor animatie
    b.buf = m.buf;
  }
  if (m.burner) Object.assign(b, m.burner);
  if (m.oven) { b.fuel = m.oven.fuel; b.fuelId = m.oven.fuelId; b.ore = m.oven.ore; b.out = m.oven.out; }
  if (m.ac) b.ac = m.ac;
  if (m.boiler) { b.fuel = m.boiler.fuel; b.fuelId = m.boiler.fuelId; b.water = m.boiler.water; b.out = m.boiler.out; b.prog = m.boiler.prog; }
  if (m.gen) { b.steam = m.gen.steam; b.net = m.gen.net; }
  if (m.pole) b.net = m.pole.net;
  if (POWER_CONSUMERS.has(b.type) && 'net' in m) b.net = m.net; // stroomnet van verbruikermachines
  if (openPanel && openPanel.id === m.id) renderPanel();
}

// ---------------- keybindings (bewerkbaar via het controls-menu)
const BUILD_ORDER = Object.keys(BUILD_DEFS);
const DEFAULT_BINDS = {
  up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD',
  rotate: 'KeyR', inv: 'KeyI', craft: 'KeyC', chat: 'KeyY', research: 'KeyT', beltEnd: 'KeyF', vehicle: 'KeyE',
  hot: ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0', 'KeyQ', 'KeyL', 'KeyZ', 'KeyX', 'KeyB', 'KeyV', 'KeyG'],
};
function loadBinds() {
  try {
    const raw = JSON.parse(localStorage.getItem('fabriek_binds') || 'null');
    if (!raw || !Array.isArray(raw.hot)) return { ...DEFAULT_BINDS, hot: [...DEFAULT_BINDS.hot] };
    return { ...DEFAULT_BINDS, ...raw, hot: BUILD_ORDER.map((_, index) => raw.hot[index] || DEFAULT_BINDS.hot[index]) };
  } catch { return { ...DEFAULT_BINDS, hot: [...DEFAULT_BINDS.hot] }; }
}
let BINDS = loadBinds();
function saveBinds() { localStorage.setItem('fabriek_binds', JSON.stringify(BINDS)); }
function keyName(code) {
  if (!code) return '–';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Arrow')) return { ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→' }[code];
  return code;
}
function bindTargets() { // [target, label]
  return [
    ['up', 'Bewegen omhoog'], ['down', 'Bewegen omlaag'],
    ['left', 'Bewegen links'], ['right', 'Bewegen rechts'],
    ['rotate', 'Draaien'], ['inv', 'Inventaris'], ['craft', 'Craften'], ['chat', 'Chat openen'],
    ['research', 'Onderzoek'], ['beltEnd', 'Ondergrondse band · in-/uitgang'], ['vehicle', 'Instappen / uitstappen'],
    ...BUILD_ORDER.map((t, i) => ['hot:' + i, BUILD_DEFS[t].name + ' (hotbar)']),
  ];
}
function bindCodeFor(target) {
  return target.startsWith('hot:') ? BINDS.hot[+target.slice(4)] : BINDS[target];
}

// ---------------- input
addEventListener('keydown', (e) => {
  if (document.activeElement === chatInput) {
    if (e.key === 'Enter') sendChat();
    if (e.key === 'Escape') chatInput.blur();
    return; // gewoon typen in de chat blijft mogelijk
  }
  if (rebindKey) { doRebind(e); return; }
  keys[e.code] = true;
  if (e.code === BINDS.inv) { showInvCraft('inv'); return; }
  if (e.code === BINDS.craft) { showInvCraft('craft'); return; }
  if (e.code === BINDS.research) { if (!e.repeat) toggleResearch(); return; }
  if (e.code === BINDS.vehicle && joined) { if (!e.repeat) send({ t: 'vehicle' }); return; }
  if (e.code === BINDS.beltEnd && Industry.beltKind(placing?.type) === 'underground') {
    if (!e.repeat) { placing.exit = !placing.exit; updateHotbar(); }
    return;
  }
  // hotbar: gecoördineerde toetsen kiezen machine-type
  const hi = BINDS.hot.indexOf(e.code);
  if (cheatEnabled && hi >= 0) selectPlacing(BUILD_ORDER[hi], true);
  if (e.code === BINDS.rotate && placing) {
    placing.rot = (placing.rot + 1) % 4; updateHotbar();
  }
  if (e.code === 'Escape') {
    if (placing) { placing = null; updateHotbar(); }
    else if (!researchPanel.hidden) researchPanel.hidden = true;
    else if (openPanel) closePanel();
    else if (bindPanel && !bindPanel.hidden) { bindPanel.hidden = true; rebindKey = null; renderBindList(); }
    else if (invCraftEl && !invCraftEl.hidden) invCraftEl.hidden = true;
    else stopMine();
  }
  if (e.code === BINDS.chat) { chatInput.focus(); e.preventDefault(); }
});
addEventListener('keyup', (e) => { keys[e.code] = false; });
addEventListener('blur', () => {
  for (const code of Object.keys(keys)) keys[code] = false;
  dragging = null;
  if (joined) sendInput();
});

canvas.addEventListener('mousemove', (e) => {
  mouse.x = e.clientX; mouse.y = e.clientY;
});
canvas.addEventListener('mousedown', (e) => {
  if (!joined) return;
  const w = screenToWorld(e.clientX, e.clientY);
  const tx = Math.floor(w.x), ty = Math.floor(w.y);

  // rechtermuisknop: sloop / annuleer
  if (e.button === 2) {
    if (placing) { placing = null; updateHotbar(); return; }
    if (self?.inv?.cursor) { send({ t: 'dropworld', single: true }); return; }
    const b = buildingAtTile(tx, ty);
    if (b) send({ t: 'demolish', x: tx, y: ty });
    return;
  }
  if (e.button !== 0) return;

  // plaatsen-modus actief?
  if (placing) {
    send({ t: 'place', type: placing.type, x: tx, y: ty, rot: placing.rot, free: placing.free, exit: placing.exit });
    return;
  }

  const b = buildingAtTile(tx, ty);
  const isMachine = b && (b.type === 'chest' || MINERS.has(b.type) || b.type === 'burner_inserter' || OVENS.has(b.type) || b.type === 'lab' || ASSEMBLERS.has(b.type) || b.type === 'boiler' || b.type === 'generator' || Industry.poles[b.type] || b.type === 'pump' || b.industry || b.type === 'car');

  // paneel open + klik buiten op een machine = sluiten
  if (openPanel && !isMachine) { closePanel(); return; }

  // klik op kist/miner/oven = paneel openen / wisselen
  if (isMachine) { openBuilding(b); return; }

  // eerst: gedropt item oppakken?
  let closest = null, closestD = 0.5;
  for (const it of dropped.values()) {
    const d = Math.hypot(it.x - w.x, it.y - w.y);
    // Bij overlap ligt het laatst getekende voorwerp bovenop.
    if (d < closestD || (closest && d === closestD)) { closest = it; closestD = d; }
  }
  if (closest) { send({ t: 'pickup', id: closest.id }); return; }

  // minen
  if (!world || tx < 0 || ty < 0 || tx >= world.w || ty >= world.h) return;
  const code = world.tiles[ty * world.w + tx];
  if ((code > T_WATER && code <= T_TREE || code === T_ROCK) && !self?.car) {
    if (mineTarget && mineTarget.x === tx && mineTarget.y === ty) {
      stopMine();
    } else {
      mineTarget = { x: tx, y: ty };
      send({ t: 'mine', x: tx, y: ty });
    }
  }
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

addEventListener('wheel', (e) => {
  // pinch-zoom (Ctrl+wheel / trackpad-pinch) blokkeren: die zou de HELE browserpagina
  // visueel zoomen → HUD/chat links afgesneden. Game-zoom werkt alleen met het muiswiel.
  if (e.ctrlKey) { e.preventDefault(); return; }
  if (e.target !== canvas || e.deltaY === 0) return;
  const f = e.deltaY < 0 ? 1.09 : 1 / 1.09;
  camera.tzoom = Math.min(4.5, Math.max(0.45, (camera.tzoom || camera.zoom) * f));
}, { passive: false });

function stopMine() {
  mineTarget = null;
  send({ t: 'stopmine' });
}

let lastInputSent = '';
function sendInput() {
  let mx = 0, my = 0;
  if (keys[BINDS.up] || keys.ArrowUp) my -= 1;
  if (keys[BINDS.down] || keys.ArrowDown) my += 1;
  if (keys[BINDS.left] || keys.ArrowLeft) mx -= 1;
  if (keys[BINDS.right] || keys.ArrowRight) mx += 1;
  const s = mx + ',' + my;
  if (s !== lastInputSent) { lastInputSent = s; send({ t: 'input', mx, my }); }
}

// ---------------- chat
const chatInput = document.getElementById('chatInput');
const chatMsgs = document.getElementById('chatMsgs');
const aiMsgs = document.getElementById('aiMsgs');
const chatEl = document.getElementById('chat');
let aiMode = false;
let aiPending = null;

function addChat(from, text, sys, transcript = chatMsgs) {
  const div = document.createElement('div');
  if (sys) {
    div.className = 'sys';
    div.textContent = text;
  } else {
    const f = document.createElement('span');
    f.className = 'from';
    f.textContent = from + ': ';
    div.appendChild(f);
    div.appendChild(document.createTextNode(text));
  }
  transcript.appendChild(div);
  while (transcript.children.length > 60) transcript.firstChild.remove();
  transcript.scrollTop = transcript.scrollHeight;
  return div;
}

function setAiMode(enabled) {
  aiMode = enabled;
  chatEl.classList.toggle('ai-mode', enabled);
  chatMsgs.hidden = enabled;
  aiMsgs.hidden = !enabled;
  chatInput.maxLength = enabled ? 400 : 120;
  chatInput.placeholder = enabled ? 'Vraag iets over Fabriek.io…' : 'Typ een bericht of /ai…';
  chatInput.setAttribute('aria-label', enabled ? 'Vraag aan de spelhulp' : 'Spelchat');
  const transcript = enabled ? aiMsgs : chatMsgs;
  transcript.scrollTop = transcript.scrollHeight;
}

function receiveHelpReply(message) {
  aiPending?.remove();
  aiPending = null;
  addChat('Spelhulp', message.text, message.error, aiMsgs);
}

function sendChat() {
  const text = chatInput.value.trim();
  if (!text) { chatInput.blur(); return; }
  const command = /^\/ai(?:\s+([\s\S]+))?$/i.exec(text);
  if (command && !command[1]) {
    chatInput.value = '';
    setAiMode(!aiMode);
    return;
  }
  if (command || aiMode) {
    if (command) setAiMode(true);
    if (aiPending) return;
    if (!joined || ws?.readyState !== 1) {
      addChat(null, 'Je bent niet verbonden met de gameserver.', true, aiMsgs);
      return;
    }
    const question = command ? command[1] : text;
    chatInput.value = '';
    addChat('Jij', question, false, aiMsgs);
    aiPending = addChat(null, 'Spelhulp denkt na…', true, aiMsgs);
    send({ t: 'ai', text: question });
    return;
  }
  send({ t: 'chat', text });
  chatInput.value = '';
  if (/^\/\s*cheat$/i.test(text)) chatInput.blur();
  else addChat('Jij', text);
}

// De gewone chat wordt helder wanneer het inputveld focus heeft.
chatInput.addEventListener('focus', () => chatEl.classList.add('active'));
chatInput.addEventListener('blur', () => chatEl.classList.remove('active'));

// ---------------- HUD
const invEl = document.getElementById('inv');
const zoomEl = document.getElementById('zoom');
const onlineEl = document.getElementById('online');
const fpsEl = document.getElementById('fps');
const statusEl = document.getElementById('status');
const miningTextEl = document.getElementById('miningText');
const miningIconEl = document.getElementById('miningIcon');

const SLOT_COUNT = 16;
const slotEls = [];
const slotItemEls = [];
const slotCountEls = [];
let cursorItemEl = null;

function handleSlotMouseDown(event, element, target) {
  event.preventDefault();
  event.stopPropagation();
  const holding = Boolean(self?.inv?.cursor);
  if (event.button === 0) {
    dragging = { origin: holding ? null : element };
    if (!holding) send({ t: 'grab', slot: target.slot, src: target });
  } else if (event.button === 2) {
    const item = target.kind === 'inv' && self?.inv?.slots[target.slot];
    if (!holding && !event.shiftKey && item && BUILD_DEFS[item.id]) {
      invCraftEl.hidden = true;
      selectPlacing(item.id);
      return;
    }
    send({ t: 'rightslot', slot: target.slot, target });
  }
}

function resizeInventory(count) {
  while (slotEls.length > count) {
    slotEls.pop().remove();
    slotItemEls.pop(); slotCountEls.pop();
  }
  for (let i = slotEls.length; i < count; i++) {
    const slot = document.createElement('div');
    slot.className = 'slot';
    slot.innerHTML = '<div class="slot-item"></div><span class="slot-count"></span>';
    const target = { kind: 'inv', slot: i };
    slotRegistry.set(slot, target);
    slot.addEventListener('mousedown', (e) => handleSlotMouseDown(e, slot, target));
    slot.addEventListener('contextmenu', (e) => e.preventDefault());
    invEl.appendChild(slot);
    slotEls.push(slot);
    slotItemEls.push(slot.querySelector('.slot-item'));
    slotCountEls.push(slot.querySelector('.slot-count'));
  }
}

function buildInventory() {
  resizeInventory(SLOT_COUNT);
  // zwevende stapel die de muis volgt
  cursorItemEl = document.createElement('div');
  cursorItemEl.className = 'cursor-item';
  cursorItemEl.hidden = true;
  cursorItemEl.innerHTML = '<div class="slot-item"></div><span class="slot-count"></span>';
  document.body.appendChild(cursorItemEl);
  addEventListener('mousemove', (e) => {
    if (!cursorItemEl.hidden) {
      cursorItemEl.style.left = (e.clientX + 16) + 'px';
      cursorItemEl.style.top = (e.clientY - 22) + 'px';
    }
  });
  // loslaten tijdens slepen: op een slot = plaatsen, buiten de inventaris = droppen
  addEventListener('mouseup', (e) => {
    if (!dragging || e.button !== 0) return;
    const { origin } = dragging;
    dragging = null;
    const el = document.elementFromPoint(e.clientX, e.clientY);
    const slotEl = el && el.closest ? el.closest('.slot') : null;
    if (slotEl) {
      const target = slotRegistry.get(slotEl);
      if (target && slotEl !== origin) send({ t: 'dropslot', slot: target.slot, dst: target });
      return;
    }
    const invPanel = invCraftEl;
    const panelVisible = panelEl && !panelEl.hidden;
    if (invPanel && !invPanel.hidden && invPanel.contains(el)) {
      // op het paneel (maar niet op een slot) losgelaten: blijft in de cursor
    } else if (panelVisible && panelEl.contains(el)) {
      // op het machine-paneel: blijft in de cursor
    } else {
      send({ t: 'dropworld' });
    }
  });
}
function renderInventory() {
  const inv = self ? self.inv : null;
  for (let i = 0; i < slotEls.length; i++) {
    const s = inv?.slots[i];
    const itemEl = slotItemEls[i];
    const countEl = slotCountEls[i];
    if (s && ITEMS[s.id]) {
      ItemIcons.show(itemEl, s.id);
      itemEl.style.display = 'flex';
      slotEls[i].title = `${itemName(s.id)} × ${s.n}${BUILD_DEFS[s.id] ? ' · rechterklik om te bouwen' : ''}`;
      countEl.textContent = s.n;
      countEl.style.display = 'block';
    } else {
      ItemIcons.show(itemEl);
      itemEl.style.display = 'none';
      countEl.style.display = 'none';
      slotEls[i].title = '';
    }
  }
  const c = inv ? inv.cursor : null;
  const curItem = cursorItemEl.querySelector('.slot-item');
  const curCount = cursorItemEl.querySelector('.slot-count');
  if (c && ITEMS[c.id]) {
    cursorItemEl.hidden = false;
    cursorItemEl.title = `${itemName(c.id)}${c.n > 1 ? ' (' + c.n + ')' : ''}`;
    ItemIcons.show(curItem, c.id);
    curItem.style.display = 'flex';
    curCount.textContent = c.n;
    curCount.style.display = 'block';
  } else {
    cursorItemEl.hidden = true;
    curItem.style.display = 'none';
    curCount.style.display = 'none';
  }
}

// ---------------- render
const TREE_PALETTES = [
  ['#23472c', '#30603a', '#447846', '#6b9652'],
  ['#204338', '#2a5a46', '#3b7454', '#60935f'],
  ['#35492b', '#49663a', '#63814a', '#8ba35d'],
];

function drawTree(ctx, sx, sy, ts, seed, remaining) {
  const size = ts * (0.83 + hash01(seed * 19 + 3) * 0.30);
  const x = sx + (hash01(seed * 31 + 2) - 0.5) * ts * 0.26;
  const y = sy + (hash01(seed * 43 + 7) - 0.5) * ts * 0.19;
  const palette = TREE_PALETTES[Math.floor(hash01(seed * 67 + 11) * TREE_PALETTES.length)];
  const side = hash01(seed * 83 + 13) < 0.5 ? -1 : 1;
  const crownY = y - size * 0.14;

  ctx.fillStyle = 'rgba(20,35,22,.30)';
  ctx.beginPath();
  ctx.ellipse(x + size * 0.14, y + size * 0.26, size * 0.45, size * 0.25, 0.30, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#533922';
  ctx.fillRect(x - size * 0.06, y + size * 0.04, size * 0.12, size * 0.32);
  ctx.fillStyle = '#9b7145';
  ctx.fillRect(x - size * 0.06, y + size * 0.04, size * 0.04, size * 0.30);

  const lobe = (dx, dy, rx, ry) => {
    const px = x + dx * size * side, py = crownY + dy * size;
    ctx.moveTo(px + rx * size, py);
    ctx.ellipse(px, py, rx * size, ry * size, 0, 0, Math.PI * 2);
  };

  ctx.fillStyle = palette[0];
  ctx.beginPath();
  lobe(0, 0.06, 0.41, 0.35);
  lobe(-0.25, -0.02, 0.24, 0.24);
  lobe(0.25, 0.02, 0.25, 0.26);
  lobe(0.05, -0.21, 0.25, 0.22);
  ctx.fill();

  ctx.fillStyle = palette[1];
  ctx.beginPath();
  lobe(-0.13, -0.03, 0.28, 0.24);
  lobe(0.13, -0.10, 0.29, 0.26);
  lobe(-0.01, -0.21, 0.22, 0.18);
  ctx.fill();

  ctx.fillStyle = palette[2];
  ctx.beginPath();
  lobe(-0.14, -0.16, 0.20, 0.15);
  lobe(0.08, -0.25, 0.17, 0.13);
  ctx.fill();
  if (ts >= 19) {
    ctx.fillStyle = palette[3];
    ctx.beginPath();
    lobe(-0.19, -0.20, 0.088, 0.045);
    lobe(0.06, -0.29, 0.068, 0.042);
    ctx.fill();
  }

  if (remaining < 1) {
    ctx.fillStyle = '#d6a86a';
    ctx.fillRect(x - size * 0.06, y + size * 0.27, size * 0.11 * (1 - remaining), size * 0.05);
  }
}

function updatePersonPosition(person, dt) {
  const follow = Math.min(1, dt * 12);
  const dx = (person.tx - person.x) * follow;
  const dy = (person.ty - person.y) * follow;
  person.x += dx;
  person.y += dy;
  const distance = Math.hypot(dx, dy);
  if (!person.car && distance > dt * .3) {
    person.facing = EngineerArt.face(dx, dy, person.facing);
    person.step = (person.step + distance * 10) % (Math.PI * 2);
    person.stride = Math.sin(person.step);
  } else {
    person.step = 0;
    person.stride = 0;
  }
}

// Teken elektrische draden tussen stroompalen die aan elkaar gekoppeld zijn:
// zelfde net EN binnen elkaars reach (spiegt de server-logic van rebuildNets).
// Daardoor zie je exact welke palen in één net zitten en waar de koppelingsgaten zitten.
function drawPowerWires(cx, cy, ts, t) {
  const poles = [];
  for (const b of buildingsById.values()) {
    if (!Industry.poles[b.type] || b.net == null) continue;
    const size = Industry.buildings[b.type]?.size || 1;
    const wx = b.x + size / 2;
    const wy = b.y + size / 2;
    // aanslagpunt = de kop van de paal (net boven het tegelmidden)
    const sx = (wx - cx) * ts + innerWidth / 2;
    const sy = (wy - cy) * ts + innerHeight / 2 - ts * 0.45;
    poles.push({ x: wx, y: wy, sx, sy, net: b.net, reach: Industry.poles[b.type].reach });
  }
  const n = poles.length;
  if (n < 2) return;

  // alle geldige kanten (zelfde net + binnen bereik), gesorteerd op afstand
  const edges = [];
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const a = poles[i], b = poles[j];
      if (a.net !== b.net) continue;
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (d > Math.min(a.reach, b.reach)) continue;
      edges.push({ i, j, d });
    }
  }
  if (edges.length === 0) return;
  edges.sort((p, q) => p.d - q.d);

  // Kruskal (union-find): per net één minimale boom, dus geen dubbele draden of lusjes.
  const parent = new Array(n).fill(-1);
  const find = (x) => { while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; } return x; };
  const chosen = [];
  for (const e of edges) {
    if (parent[e.i] === -1) parent[e.i] = e.i;
    if (parent[e.j] === -1) parent[e.j] = e.j;
    const ri = find(e.i), rj = find(e.j);
    if (ri === rj) continue; // zou een lus vormen -> sla over
    parent[ri] = rj;
    chosen.push(e);
  }

  for (const e of chosen) {
    const a = poles[e.i], b = poles[e.j];
    if (Math.max(a.sx, b.sx) < -80 || Math.min(a.sx, b.sx) > innerWidth + 80 ||
        Math.max(a.sy, b.sy) < -80 || Math.min(a.sy, b.sy) > innerHeight + 80) continue;
    const on = (netEnergy[a.net] || 0) > 0;
    const dist = Math.hypot(a.sx - b.sx, a.sy - b.sy);
    const mx = (a.sx + b.sx) / 2;
    const my = (a.sy + b.sy) / 2 + Math.min(40, dist * 0.12); // zacht zakkende draad
    ctx.strokeStyle = on ? 'rgba(255,224,120,0.9)' : 'rgba(120,128,138,0.65)';
    ctx.lineWidth = Math.max(1, ts * 0.05);
    ctx.beginPath();
    ctx.moveTo(a.sx, a.sy);
    ctx.quadraticCurveTo(mx, my, b.sx, b.sy);
    ctx.stroke();
  }
}

function draw() {
  requestAnimationFrame(draw);

  const now = performance.now();
  const elapsed = (now - lastT) / 1000;
  const dt = Math.min(0.1, elapsed);
  lastT = now;
  fpsAcc += elapsed; fpsN++;
  if (fpsAcc >= 0.5) {
    fps = Math.round(fpsN / fpsAcc);
    fpsEl.textContent = fps;
    fpsAcc = 0; fpsN = 0;
  }

  // input + spiegel van mijn mining-status
  if (joined) sendInput();
  selfMine = self ? self.mt : null;

  // eigen beweging lokal voorspellen + smooth volgen
  if (self) {
    updatePersonPosition(self, dt);
    const offset = self.car ? 0 : .5;
    const follow = Math.min(1, dt * 5);
    camera.x += (self.x + offset - camera.x) * follow;
    camera.y += (self.y + offset - camera.y) * follow;
  }
  for (const p of players.values()) updatePersonPosition(p, dt);

  // smooth zoom: ease naar het doelzoomniveau
  camera.zoom += (camera.tzoom - camera.zoom) * Math.min(1, dt * 14);
  if (Math.abs(camera.tzoom - camera.zoom) < 0.001) camera.zoom = camera.tzoom;
  const zoomLabel = camera.zoom.toFixed(2) + 'x';
  if (zoomEl.textContent !== zoomLabel) zoomEl.textContent = zoomLabel;

  const ts = TILE * camera.zoom;
  const { x: cx, y: cy } = camera;
  ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
  ctx.clearRect(0, 0, innerWidth, innerHeight);

  // wereldrand buiten de kaart
  ctx.fillStyle = '#0b0f14';
  ctx.fillRect(0, 0, innerWidth, innerHeight);
  if (!world) return;

  const x0 = Math.max(0, Math.floor(cx - innerWidth / 2 / ts));
  const x1 = Math.min(world.w, Math.ceil(cx + innerWidth / 2 / ts) + 1);
  const y0 = Math.max(0, Math.floor(cy - innerHeight / 2 / ts));
  const y1 = Math.min(world.h, Math.ceil(cy + innerHeight / 2 / ts) + 1);

  const t = now / 1000;
  const ox = innerWidth / 2 - cx * ts;
  const oy = innerHeight / 2 - cy * ts;
  WorldArt.cachedTerrain(ctx, world, x0, y0, x1, y1, ox, oy, ts, t, drawTree);

  // mijn doel: ring
  if (selfMine && world.amount[selfMine.y * world.w + selfMine.x] > 0) {
    const sx = (selfMine.x + 0.5 - cx) * ts + innerWidth / 2;
    const sy = (selfMine.y + 0.5 - cy) * ts + innerHeight / 2;
    ctx.strokeStyle = '#ffd479';
    ctx.lineWidth = Math.max(2, ts * 0.09);
    ctx.strokeRect(sx - ts / 2, sy - ts / 2, ts, ts);
  }

  // hover-tegel
  if (mouse.tileX >= 0 && world.amount[mouse.tileY * world.w + mouse.tileX] > 0) {
    const sx = (mouse.tileX + 0.5 - cx) * ts + innerWidth / 2;
    const sy = (mouse.tileY + 0.5 - cy) * ts + innerHeight / 2;
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(sx - ts / 2, sy - ts / 2, ts, ts);
  }

  // draden tussen gekoppelde stroompalen (achter de palen)
  drawPowerWires(cx, cy, ts, t);

  // machines (bovenop de tegels)
  for (const b of buildingsById.values()) {
    if (b.x + 7 < x0 || b.x > x1 + 3 || b.y + 7 < y0 || b.y > y1 + 3) continue;
    drawBuilding(b, cx, cy, ts, false, true, t);
  }
  // items op loopbanden
  drawBelts(cx, cy, ts, dt);

  // ghost-preview tijdens plaatsen
  if (placing) {
    const gx = mouse.tileX, gy = mouse.tileY;
    if (gx >= 0 && gy >= 0 && gx < world.w && gy < world.h) {
      const ok = placeValid(placing.type, gx, gy, placing.rot);
      drawBuilding({ type: placing.type, x: gx, y: gy, rot: placing.rot, exit: placing.exit }, cx, cy, ts, true, ok);
      // rood/groen kader over de footprint
      for (const [fx, fy] of footprint(placing.type, gx, gy, placing.rot)) {
        const sx = (fx + 0.5 - cx) * ts + innerWidth / 2;
        const sy = (fy + 0.5 - cy) * ts + innerHeight / 2;
        ctx.strokeStyle = ok ? 'rgba(90,220,120,.9)' : 'rgba(230,80,80,.9)';
        ctx.lineWidth = 2;
        ctx.strokeRect(sx - ts / 2, sy - ts / 2, ts, ts);
      }
    }
  }

  for (const [x, y, size = 1] of tutorialHighlights) {
    ctx.strokeStyle = '#f6d775';
    ctx.lineWidth = 3;
    ctx.strokeRect((x - cx) * ts + innerWidth / 2, (y - cy) * ts + innerHeight / 2, size * ts, size * ts);
  }

  // gedropte items op de grond
  for (const it of dropped.values()) {
    if (!ITEMS[it.res]) continue;
    const sx = (it.x - cx) * ts + innerWidth / 2;
    const sy = (it.y - cy) * ts + innerHeight / 2;
    const extent = Math.max(16, ts * 0.69);
    const padding = extent + 12;
    if (sx < -padding || sy < -padding || sx > innerWidth + padding || sy > innerHeight + padding) continue;
    ItemIcons.draw(ctx, it.res, sx, sy, extent);
    ctx.fillStyle = 'rgba(255,255,255,.9)';
    ctx.textAlign = 'center';
    ctx.font = `700 ${Math.max(9, ts * 0.26)}px Segoe UI, sans-serif`;
    ctx.fillText(it.n, sx, sy + extent / 2 + Math.max(7, ts * 0.21));
  }

  // De eigen speler wordt als laatste getekend als personages elkaar overlappen.
  for (const p of players.values()) drawPerson(p, p.name, p.mining, ox, oy, ts, t);
  if (self) drawPerson(self, 'Jij', self.mine, ox, oy, ts, t);

  // mouse-tegel bijwerken
  const mw = screenToWorld(mouse.x, mouse.y);
  mouse.tileX = Math.floor(mw.x); mouse.tileY = Math.floor(mw.y);

  // HUD
  const onlineLabel = String(players.size + 1);
  if (onlineEl.textContent !== onlineLabel) onlineEl.textContent = onlineLabel;
  const mt = self.mt;
  if (self.mine && mt) {
    statusEl.hidden = false;
    const r = world.tiles[mt.y * world.w + mt.x];
    const rName = RES[resIdOfTile(r)]?.name || '?';
    const pid = tilePatch ? tilePatch[mt.y * world.w + mt.x] : -1;
    const u = (pid >= 0 && patchUnits) ? patchUnits[pid] : null;
    const fraction = world.amount[mt.y * world.w + mt.x] || 0;
    const amt = u ? u.left : Math.round(fraction * (world.patches[pid]?.max ?? 1));
    ItemIcons.show(miningIconEl, r === T_TREE ? 'axe' : 'pick');
    miningTextEl.textContent = r === T_TREE
      ? `Kappen · ${amt} hout resterend`
      : r === T_ROCK ? `Rots breken · ${amt} steen resterend` : `Mijnen: ${rName} (veld: ${amt} resterend)`;
  } else {
    const idx = mouse.tileY * world.w + mouse.tileX;
    const rate = mouse.tileX >= 0 && mouse.tileX < world.w && world.oil[idx];
    statusEl.hidden = !rate;
    if (rate) {
      ItemIcons.show(miningIconEl, 'crude_oil');
      miningTextEl.textContent = `Oliebron · ${rate} olie/s`;
    }
  }
}

function drawPerson(p, name, mining, ox, oy, ts, time) {
  if (p.car) return;
  const sx = ox + (p.x + .5) * ts;
  const sy = oy + (p.y + .5) * ts;
  const padding = 3 * ts + 40;
  if (sx < -padding || sy < -padding || sx > innerWidth + padding || sy > innerHeight + padding) return;

  const target = mining && p.mt;
  const facing = target ? EngineerArt.face(target.x + .5 - p.x, target.y + .5 - p.y, p.facing) : p.facing;
  const tool = target ? (world.tiles[target.y * world.w + target.x] === T_TREE ? 'axe' : 'pick') : null;
  EngineerArt.draw(ctx, sx, sy, ts, p.color, facing, target ? 0 : p.stride, tool, time);

  const labelY = sy - ts * .56 - 4;
  ctx.textAlign = 'center';
  ctx.font = `600 ${Math.max(11, ts * .3)}px Segoe UI, sans-serif`;
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(0,0,0,.8)';
  ctx.strokeText(name, sx, labelY);
  ctx.fillStyle = p.color;
  ctx.fillText(name, sx, labelY);
  if (target) {
    ctx.fillStyle = '#ffd479';
    ctx.beginPath();
    ctx.arc(ox + (target.x + .5) * ts, oy + (target.y + .5) * ts, Math.max(2.5, ts * .1), 0, Math.PI * 2);
    ctx.fill();
  }
  // craft-laadbar onder het personage
  const craft = p.craft;
  if (craft) {
    const w = Math.max(36, ts * 1.1), h = Math.max(7, ts * .18);
    const iconSize = Math.max(16, ts * .5);
    const by = sy + ts * .51 + iconSize + 4;
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    ctx.fillRect(sx - w / 2, by, w, h);
    ctx.fillStyle = '#7fd1b0';
    ctx.fillRect(sx - w / 2, by, w * Math.min(1, Math.max(0, craft.prog)), h);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1;
    ctx.strokeRect(sx - w / 2, by, w, h);
    // icon van het item dat bezig is + que-teller
    ctx.font = `${Math.max(11, ts * .28)}px Segoe UI, sans-serif`;
    ctx.fillStyle = '#fff';
    ItemIcons.draw(ctx, craft.id, sx - (craft.n > 1 ? iconSize * 0.45 : 0), by - iconSize / 2 - 1, iconSize);
    if (craft.n > 1) ctx.fillText(`×${craft.n}`, sx + iconSize * 0.48, by - 4);
  }
}

// ---------------- hotbar
function setCheatMode(enabled) {
  cheatEnabled = enabled;
  document.getElementById('hotbar').hidden = !enabled;
  if (!enabled && placing?.free) placing = null;
  updateHotbar();
}

function selectPlacing(type, free = false) {
  if (free && !cheatEnabled) return;
  if (openPanel) closePanel();
  if (placing && placing.type === type && placing.free === free) {
    placing = null;               // nogmaals kiezen = annuleren
  } else {
    placing = { type, rot: placing ? placing.rot : 0, free, exit: false };
  }
  updateHotbar();
}
function updateHotbar() {
  for (const el of hotbarEls) {
    const type = el.dataset.type;
    el.classList.toggle('active', !!(placing?.free && placing.type === type));
    el.classList.toggle('placing', !!(placing?.free && placing.type === type));
    if (placing?.free && placing.type === type) {
      el.querySelector('.hb-rot').textContent =
        ['→', '↓', '←', '↑'][placing.rot % 4];
    }
  }
  const hint = document.getElementById('buildHint');
  if (hint) {
    if (placing) {
      hint.hidden = false;
      hint.textContent = `${BUILD_DEFS[placing.type].name} — klik om te plaatsen · ${keyName(BINDS.rotate)} draait (${['rechts','omlaag','links','omhoog'][placing.rot % 4]}) · rechtermuisknop/Esc annuleert` + (Industry.beltKind(placing.type) === 'underground'
        ? ` · ${keyName(BINDS.beltEnd)} wisselt (${placing.exit ? 'uitgang' : 'ingang'})` : '');
    } else hint.hidden = true;
  }
}

function buildHotbar() {
  const bar = document.getElementById('hotbar');
  if (!bar) return;
  bar.innerHTML = '';
  hotbarEls.length = 0;
  const order = BUILD_ORDER;
  order.forEach((type, i) => {
    const def = BUILD_DEFS[type];
    const el = document.createElement('div');
    el.className = 'hb-slot';
    el.dataset.type = type;
    el.innerHTML =
      `<span class="hb-key">${BINDS.hot[i] ? keyName(BINDS.hot[i]) : ''}</span>` +
      `<span class="hb-rot"></span>`;
    el.prepend(ItemIcons.element(type, 'hb-icon'));
    el.title = def.name;
    el.addEventListener('mousedown', (e) => {
      e.preventDefault(); e.stopPropagation();
      selectPlacing(type, true);
    });
    bar.appendChild(el);
    hotbarEls.push(el);
  });
}

// ---------------- machine-paneel (kist / miner)
const panelEl = document.getElementById('machinePanel');
const labResearchBtn = document.getElementById('labResearchBtn');
const panelTitleEl = document.getElementById('machineTitle');
const panelSlotsEl = document.getElementById('machineSlots');
const legendEl = document.getElementById('machineLegend');
let panelSlots = [];

function buildPanelSlots(n, labels) {
  panelSlotsEl.innerHTML = '';
  panelSlots.length = 0;
  panelSlotsEl.classList.toggle('labeled', !!(labels && labels.length));
  for (let i = 0; i < n; i++) {
    const slot = document.createElement('div');
    slot.className = 'slot mslot';
    slot.innerHTML = '<div class="slot-item"></div><span class="slot-count"></span>';
    slot.addEventListener('mousedown', (e) => {
      const target = slotRegistry.get(slot);
      if (target) handleSlotMouseDown(e, slot, target);
    });
    slot.addEventListener('contextmenu', (e) => e.preventDefault());
    if (labels && labels.length) {
      const cell = document.createElement('div');
      cell.className = 'mslot-cell';
      cell.appendChild(slot);
      const cap = document.createElement('div');
      cap.className = 'slot-label';
      cap.textContent = labels[i] || '';
      cell.appendChild(cap);
      panelSlotsEl.appendChild(cell);
    } else {
      panelSlotsEl.appendChild(slot);
    }
    panelSlots.push({ el: slot, item: slot.querySelector('.slot-item'), count: slot.querySelector('.slot-count'), slotIdx: i, kind: 'm', id: null });
  }
}

let acRecipeRow = null;    // recept-keuzerij in het autocrafter-paneel
let acRecipeEls = new Map();
let acPanelRecipe = null;

// in-slots (per materiaal van het recept) + output-slot voor de autocrafter
function acSlotCount(b) {
  const rec = b.ac?.recipe ? CRAFT_UI.find(c => c.id === b.ac.recipe) : null;
  return (rec ? rec.inputs.length : 0) + 1;
}
function acSlotLabels(b) {
  const rec = b.ac?.recipe ? CRAFT_UI.find(c => c.id === b.ac.recipe) : null;
  const labels = rec ? rec.inputs.map(([id, n]) => `${n}× ${itemName(id)}`) : [];
  labels.push(`⬆ ${b.ac && b.ac.recipe ? itemName(b.ac.recipe) : 'resultaat'}`);
  return labels;
}
function buildAcRecipeRow(b) {
  if (!acRecipeRow) {
    acRecipeRow = document.createElement('div');
    acRecipeRow.className = 'ac-recipe-row';
  }
  // zorg dat de rij echt in het DOM staat (was eventueel via remove() gedetacht)
  if (acRecipeRow.parentNode !== panelSlotsEl.parentNode) {
    panelSlotsEl.parentNode.insertBefore(acRecipeRow, panelSlotsEl);
  }
  acRecipeRow.innerHTML = '';
  acRecipeEls.clear();
  const mkBtn = (key, label) => {
    const btn = document.createElement('button');
    btn.className = 'ac-recipe' + (key === ((b.ac || b.industry)?.recipe ?? null) ? ' active' : '');
    const text = document.createElement('span');
    text.textContent = label;
    if (key) btn.append(ItemIcons.element(key));
    btn.append(text);
    const process = Industry.processes[key];
    if (process) {
      const ingredients = Object.entries({ ...process.inputs, ...process.fluids }).map(([id, n]) => `${n}× ${itemName(id)}`);
      btn.title = `${ingredients.join(' + ')} → ${process.output.n}× ${itemName(process.output.id)} · ${process.seconds}s`;
    } else btn.title = label;
    btn.addEventListener('mousedown', (e) => {
      e.preventDefault(); e.stopPropagation();
      if (e.button !== 0) return;
      if (key === ((b.ac || b.industry)?.recipe ?? null)) return;
      send({ t: 'acreceipt', id: b.id, recipe: key }); // null = geen recept
    });
    acRecipeEls.set(key, btn);
    acRecipeRow.appendChild(btn);
  };
  const recipes = PROCESSORS.has(b.type)
    ? Object.entries(Industry.processes).filter(([, r]) => r.machine === b.type).map(([id]) => id)
    : CRAFT_UI.map((recipe) => recipe.id);
  for (const id of recipes) if (!recipeLock(id)) mkBtn(id, itemName(id));
  mkBtn(null, '✖ geen');
}

function openBuilding(b) {
  openPanel = { kind: b.type, id: b.id };
  labResearchBtn.hidden = b.type !== 'lab';
  const title = document.createElement('span');
  title.textContent = itemName(b.type);
  panelTitleEl.replaceChildren(ItemIcons.element(b.type), title);
  if (acRecipeRow && acRecipeRow.parentNode) acRecipeRow.remove();
  acRecipeEls.clear();
  if (ASSEMBLERS.has(b.type) || PROCESSORS.has(b.type)) buildAcRecipeRow(b);
  const labels = OVENS.has(b.type) ? ['⬇ Grondstof', '⬇ Brandstof', '⬆ Product']
    : b.type === 'burner_miner' ? ['Product', 'Brandstof']
    : b.type === 'burner_inserter' ? ['Brandstof']
    : b.type === 'lab' ? ['Rode science', 'Groene science']
    : b.type === 'boiler' || b.type === 'car' ? ['Brandstof']
    : ASSEMBLERS.has(b.type) ? acSlotLabels(b) : null;
  buildPanelSlots(b.type === 'chest' ? 16
    : OVENS.has(b.type) ? 3
    : b.type === 'lab' || b.type === 'burner_miner' ? 2
    : b.type === 'boiler' ? 1
    : b.type === 'generator' ? 0
    : ASSEMBLERS.has(b.type) ? acSlotCount(b)
    : b.industry ? 0
    : 1, labels);
  acPanelRecipe = b.ac?.recipe ?? null;
  if (legendEl) {
    legendEl.textContent =
      OVENS.has(b.type) ? 'Brandstof per beurt · 1 kool of 2 hout' + (b.type === 'steel_furnace' ? ' · dubbele snelheid' : '') :
      b.type === 'boiler' ? '1 water + (1 kool of 2 hout) → 10 stoom per 2 seconden' :
      b.type === 'generator' ? '2 energie per stoom · maximaal 5 energie/s · pauzeert bij een vol of losgekoppeld net' :
      Industry.poles[b.type] ? 'Verbindt stroomnetten' :
      b.type === 'pump' ? '5 water/s → aangesloten pijpen' :
      '';
    legendEl.hidden = b.type === 'chest' || b.type === 'miner';
  }
  if (panelEl) panelEl.hidden = false;
  // registratie voor loslaten: slot-element -> doel
  for (const ps of panelSlots) slotRegistry.set(ps.el, { kind: 'm', id: b.id, slot: ps.slotIdx });
  renderPanel();
}

function closePanel() {
  openPanel = null;
  if (panelEl) panelEl.hidden = true;
  for (const ps of panelSlots) slotRegistry.delete(ps.el);
  if (acRecipeRow && acRecipeRow.parentNode) acRecipeRow.remove();
  acRecipeEls.clear();
}

function industryStatus(b) {
  const state = b.industry;
  if (b.type === 'storage_tank') {
    return state.tank?.n > .01 ? itemName(state.tank.id) + ' · ' + Math.floor(state.tank.n) + ' / 25000' : 'Tank leeg · sluit een pijp aan';
  }
  if (b.type === 'car') {
    const driver = b.car.driver;
    return (driver === myId ? keyName(BINDS.vehicle) + ' · uitstappen' : driver ? 'Bezet' : keyName(BINDS.vehicle) + ' · instappen') +
      ' · kool of hout in de brandstofsleuf';
  }
  const lines = [];
  if (POWER_CONSUMERS.has(b.type) && !b.powered) lines.push('Geen stroom');
  if (b.type === 'pumpjack') lines.push('Oliebron · ' + state.oilRate + '/s');
  if (b.type === 'fluid_pump') lines.push(state.running ? 'Pompt vloeistof' : 'Sluit aan op twee pijpen');
  const recipe = Industry.processes[state.recipe];
  if (recipe) {
    lines.push(itemName(state.recipe) + ' · ' + Math.floor(state.progress / recipe.seconds * 100) + '%');
    const ports = Industry.fluidPorts({ ...b, ...state });
    const compass = (port) => {
      const center = Math.floor(BUILD_DEFS[b.type].size / 2);
      const dx = port.x - b.x - center, dy = port.y - b.y - center;
      const side = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'oost' : 'west') : (dy > 0 ? 'zuid' : 'noord');
      const lateral = dx * -DIRS[b.rot][1] + dy * DIRS[b.rot][0];
      return side + (lateral < 0 ? ' · links' : lateral > 0 ? ' · rechts' : '');
    };
    for (const port of ports) {
      if (!port.output) lines.push(itemName(port.id) + ' ' + Math.floor(state.fluids[port.id] || 0) +
        '/' + recipe.fluids[port.id] + ' · ' + compass(port));
      else lines.push(itemName(port.id) + ' ' + Math.floor(state.liquidOut?.n || 0) + ' · uitgang ' + compass(port));
    }
  } else if (['oil_refinery', 'chemical_plant'].includes(b.type)) {
    lines.push('Kies een recept');
  }
  return lines.join(' · ');
}

function renderPanel() {
  if (!openPanel) return;
  const b = buildingsById.get(openPanel.id);
  if (!b) { closePanel(); return; }
  if (PROCESSORS.has(b.type) && (acPanelRecipe !== b.industry.recipe || panelSlots.length !== b.industry.inputs.length + 1)) {
    acPanelRecipe = b.industry.recipe;
    const recipe = Industry.processes[b.industry.recipe];
    const inputs = b.industry.inputs.map((slot) => `${recipe.inputs[slot.id]}× ${itemName(slot.id)}`);
    buildPanelSlots(inputs.length + 1, [...inputs, 'Product']);
    for (const ps of panelSlots) slotRegistry.set(ps.el, { kind: 'm', id: b.id, slot: ps.slotIdx });
  }
  // autocrafter: recept gewisseld? → in-slots opnieuw opbouwen
  if (ASSEMBLERS.has(b.type) && acPanelRecipe !== (b.ac?.recipe ?? null)) {
    const labels = acSlotLabels(b);
    buildPanelSlots(acSlotCount(b), labels);
    acPanelRecipe = b.ac?.recipe ?? null;
    for (const ps of panelSlots) slotRegistry.set(ps.el, { kind: 'm', id: b.id, slot: ps.slotIdx });
  }
  const fuel = b.fuel > 0 ? { id: b.fuelId || 'coal', n: b.fuel } : null;
  const slots = b.type === 'chest' ? (b.storage || []) :
    b.type === 'burner_miner' ? [b.store, fuel] :
    b.type === 'burner_inserter' ? [fuel] :
    OVENS.has(b.type) ? [
      b.ore || null,
      b.fuel > 0 ? { id: b.fuelId || 'coal', n: b.fuel } : null,
      b.out || null,
    ] :
    ASSEMBLERS.has(b.type) ? [...(b.ac ? b.ac.inputs : []), b.ac ? b.ac.out : null] :
    PROCESSORS.has(b.type) ? [...b.industry.inputs, b.industry.out] :
    b.type === 'car' ? [b.car.fuel ? { id: b.car.fuelId || 'coal', n: b.car.fuel } : null] :
    b.type === 'boiler' ? [
      b.fuel > 0 ? { id: b.fuelId || 'coal', n: b.fuel } : null,
    ] :
    b.type === 'lab' ? b.science.map((slot) => slot.n || slot.charge ? slot : null) :
    b.type === 'generator' ? [] :
    (b.store ? [b.store] : [null]);
  for (const [key, el] of acRecipeEls) el.classList.toggle('active', key === ((b.ac || b.industry)?.recipe ?? null));
  // autocrafter-paneel: voortgang bijwerken
  if (ASSEMBLERS.has(b.type)) {
    if (legendEl) {
      const rec = b.ac && b.ac.recipe;
      if (rec) {
        const frac = Math.min(1, Math.max(0, (b.ac.prog || 0) / craftDuration(rec)));
        legendEl.textContent = `maakt ${itemName(rec)} · ${Math.floor(frac * 100)}%`;
        legendEl.hidden = false;
      } else {
        legendEl.textContent = 'kies een recept om te starten';
        legendEl.hidden = false;
      }
    }
  }
  // boiler/generator/paal: net-status in de legenda
  if (legendEl && !legendEl.hidden) {
    if (b.type === 'generator') {
      legendEl.textContent = `stoombuffer: ${Math.floor(b.steam || 0)} · ` + (b.net == null
        ? 'geen stroompaal in aura — levert niks op'
        : `net: ${netEnergy[b.net] || 0} energie opgeslagen`);
    } else if (Industry.poles[b.type]) {
      legendEl.textContent = b.net == null
        ? 'geen net' : `net: ${netEnergy[b.net] || 0} energie opgeslagen`;
    } else if (b.type === 'boiler') {
      const pct = b.prog > 0 ? ` · ${Math.floor(Math.min(1, b.prog / Industry.steamPower.boilerCycleMs) * 100)}%` : '';
      legendEl.textContent = `water: ${Math.floor(b.water || 0)} · stoombuffer: ${b.out ? Math.floor(b.out.n) : 0}` + pct + ' · 10 stoom per 2 s · 1 kool of 2 hout';
    } else if (b.type === 'lab') {
      const active = technologies[researchState.queue[0]];
      legendEl.textContent = !b.powered ? 'Geen stroom'
        : !active ? `Kies een onderzoek met ${keyName(BINDS.research)}` : active.packs.every((id) => b.science.some((slot) => slot.id === id && (slot.n || slot.charge)))
          ? active.name : 'Wacht op science packs';
    } else if (b.industry || b.type === 'car') {
      legendEl.textContent = industryStatus(b);
    } else if (BURNERS.has(b.type)) {
      legendEl.textContent = b.fuel || b.charge
        ? 'Brandstof: hout of kool' + (b.charge ? ` · ${b.charge} beurten op huidige lading` : '')
        : 'Brandstof nodig · voeg hout of kool toe';
    } else if (POWER_CONSUMERS.has(b.type)) {
      legendEl.textContent = b.net == null
        ? 'Geen stroom · buiten bereik van een paal'
        : b.powered ? `Net: ${netEnergy[b.net] || 0} energie opgeslagen` : 'Geen stroom';
    }
  }
  const n = panelSlots.length;
  for (let i = 0; i < n; i++) {
    const ps = panelSlots[i];
    const s = slots[i] || null;
    if (s && ITEMS[s.id]) {
      ItemIcons.show(ps.item, s.id);
      ps.item.style.display = 'flex';
      ps.el.title = `${itemName(s.id)} × ${s.n}${s.charge ? ` · ${Math.round(s.charge * 100)}% in gebruik` : ''}`;
      ps.count.textContent = s.n || (s.charge ? `${Math.round(s.charge * 100)}%` : '');
      ps.count.style.display = 'block';
    } else {
      ItemIcons.show(ps.item);
      ps.item.style.display = 'none';
      ps.count.style.display = 'none';
      ps.el.title = '';
    }
  }
}

// ---------------- inventaris + craft (tabpaneel)
const invCraftEl = document.getElementById('invCraft');
const tabInvEl = document.getElementById('tabInv');
const tabCraftEl = document.getElementById('tabCraft');
const invTabEl = document.getElementById('invTab');
const craftTabEl = document.getElementById('craftTab');

function setInvCraftTab(tab) {
  if (!invCraftEl) return;
  const isInv = tab === 'inv';
  invCraftEl.classList.toggle('crafting', !isInv);
  tabInvEl.classList.toggle('active', isInv);
  tabCraftEl.classList.toggle('active', !isInv);
  invTabEl.hidden = !isInv;
  craftTabEl.hidden = isInv;
}
function showInvCraft(tab) {
  if (!invCraftEl) return;
  const current = tabCraftEl.classList.contains('active') ? 'craft' : 'inv';
  if (!invCraftEl.hidden && current === tab) invCraftEl.hidden = true;
  else { invCraftEl.hidden = false; setInvCraftTab(tab); }
}
function initInvCraftTabs() {
  if (!tabInvEl || !tabCraftEl) return;
  tabInvEl.addEventListener('click', () => setInvCraftTab('inv'));
  tabCraftEl.addEventListener('click', () => setInvCraftTab('craft'));
}

// craft-badges (queue-tellers) in sync houden met de server: per recept, alleen zichtbaar als er iets in de queue zit
function setCraftBadges(counts) {
  craftCounts = counts;
  for (const el of document.querySelectorAll('.craft-q')) {
    const n = counts[el.dataset.id] || 0;
    el.hidden = n === 0;
    if (n > 0) el.textContent = n;
  }
}

function buildCraftPanel() {
  const partGrid = document.getElementById('partCraftSlots');
  const buildingGrid = document.getElementById('buildingCraftSlots');
  partGrid.replaceChildren();
  buildingGrid.replaceChildren();
  const guided = tutorialStage !== null && tutorialStage < 5;
  const recipes = guided ? CRAFT_UI.filter(recipe => tutorialStage === 1 && recipe.id === 'gear') : CRAFT_UI;
  const note = document.getElementById('tutorialCraftNote');
  note.hidden = !guided || recipes.length > 0;
  note.textContent = note.hidden ? '' : 'Volg de opdracht op het scherm.';
  document.getElementById('buildingCraftGroup').hidden = !recipes.some((r) => BUILD_DEFS[r.id]);
  for (const { id, inputs, n, machineOnly } of recipes) {
    const slot = document.createElement('button');
    slot.type = 'button';
    slot.className = 'craft-slot';
    const icon = ItemIcons.element(id, 'craft-icon');
    const queue = document.createElement('span');
    queue.className = 'craft-q';
    queue.hidden = true;
    queue.dataset.id = id;
    const name = document.createElement('span');
    name.className = 'craft-name';
    name.textContent = n > 1 ? `${itemName(id)} ×${n}` : itemName(id);
    const costs = document.createElement('span');
    costs.className = 'craft-costs';
    for (const [ingredient, amount] of inputs) {
      const cost = document.createElement('span');
      cost.className = 'item-quantity';
      cost.append(ItemIcons.element(ingredient), String(amount));
      costs.appendChild(cost);
    }
    const recipe = inputs.map(([ingredient, amount]) => `${amount}× ${itemName(ingredient)}`).join(' + ');
    slot.title = `${n}× ${itemName(id)} — ${recipe}`;
    const lock = recipeLock(id);
    if (guided && tutorialStageComplete) { slot.disabled = true; }
    else if (lock) { slot.disabled = true; slot.title += ` · Onderzoek eerst ${lock}`; }
    else if (machineOnly) { slot.disabled = true; slot.title += ' · Alleen in een assembling machine'; }
    slot.setAttribute('aria-label', slot.title);
    slot.append(icon, queue, name, costs);
    slot.addEventListener('click', () => send({ t: 'craft', id }));
    slot.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      send({ t: 'cunqueue', id });
    });
    (BUILD_DEFS[id] ? buildingGrid : partGrid).appendChild(slot);
  }
  setCraftBadges(craftCounts);
}

// ---------------- gedeeld onderzoek
const researchPanel = document.getElementById('researchPanel');
const researchCards = new Map();

function recipeLock(id) {
  const tech = techByRecipe[id];
  return tech && !researchState.completed.includes(tech) ? technologies[tech].name : null;
}

function craftDuration(id) {
  return CRAFT_UI.find((recipe) => recipe.id === id)?.ms || AC_CRAFT_TIME;
}

function toggleResearch() {
  if (!joined || !Object.keys(technologies).length) return;
  researchPanel.hidden = !researchPanel.hidden;
  if (!researchPanel.hidden) renderResearch();
}

function buildResearchPanel() {
  const list = document.getElementById('researchTech');
  list.replaceChildren();
  researchCards.clear();
  for (const [id, tech] of Object.entries(technologies)) {
    const card = document.createElement('article');
    card.className = 'research-card';
    const name = document.createElement('h3');
    name.textContent = tech.name;
    const cost = document.createElement('p');
    cost.className = 'research-cost';
    for (const pack of tech.packs) {
      const quantity = document.createElement('span');
      quantity.className = 'item-quantity';
      const icon = ItemIcons.element(pack);
      icon.alt = itemName(pack);
      quantity.append(icon, String(tech.units));
      cost.appendChild(quantity);
    }
    cost.append(` · ${tech.seconds} s per set`);
    const unlocks = document.createElement('p');
    unlocks.className = 'research-cost';
    for (const recipe of tech.unlocks) {
      const item = document.createElement('span');
      item.className = 'item-quantity';
      item.append(ItemIcons.element(recipe), itemName(recipe));
      unlocks.appendChild(item);
    }
    const progress = document.createElement('progress');
    progress.max = tech.units;
    progress.setAttribute('aria-label', tech.name);
    const actions = document.createElement('div');
    actions.className = 'research-actions';
    const status = document.createElement('span');
    status.className = 'research-card-status';
    const start = document.createElement('button');
    start.type = 'button';
    start.textContent = 'Start';
    start.addEventListener('click', () => send({ t: 'research', action: 'start', id }));
    const queue = document.createElement('button');
    queue.type = 'button';
    queue.addEventListener('click', () => send({ t: 'research', action: researchState.queue.includes(id) ? 'remove' : 'queue', id }));
    actions.append(status, start, queue);
    card.append(name, cost, unlocks, progress, actions);
    list.appendChild(card);
    researchCards.set(id, { card, progress, status, start, queue });
  }
}

function renderResearch() {
  const active = researchState.queue[0];
  const waiting = researchState.queue.slice(1).map((id) => technologies[id].name);
  document.getElementById('researchNow').textContent = active
    ? `Actief · ${technologies[active].name}` : 'Geen actief onderzoek';
  const queueInfo = document.getElementById('researchQueue');
  queueInfo.textContent = waiting.join(' → ');
  queueInfo.hidden = !waiting.length;
  for (const [id, { card, progress, status, start, queue }] of researchCards) {
    const tech = technologies[id];
    const done = researchState.completed.includes(id);
    const missing = tech.requires.filter((required) => !researchState.completed.includes(required));
    const position = researchState.queue.indexOf(id);
    card.classList.toggle('research-active', id === active);
    card.classList.toggle('research-completed', done);
    progress.value = researchState.progress[id] || 0;
    status.textContent = done ? 'Voltooid' : position === 0
      ? `${Math.floor(progress.value / tech.units * 100)}%`
      : position > 0 ? `Wachtrij · ${position}`
      : missing.length ? `Vereist ${missing.map((required) => technologies[required].name).join(' en ')}` : 'Beschikbaar';
    start.hidden = done || position === 0;
    start.disabled = missing.length > 0;
    queue.hidden = done;
    queue.textContent = position === 0 ? 'Stop' : position > 0 ? 'Verwijder' : 'Wachtrij +';
  }
}

function updateResearch(state) {
  const unlocked = state.completed.length !== researchState.completed.length;
  researchState = state;
  if (unlocked) {
    FactoryAudio.play('research');
    buildCraftPanel();
    const building = openPanel && buildingsById.get(openPanel.id);
    if (building && (ASSEMBLERS.has(building.type) || PROCESSORS.has(building.type))) buildAcRecipeRow(building);
  }
  if (!researchPanel.hidden) renderResearch();
  if (openPanel) renderPanel();
}

document.getElementById('researchBtn').addEventListener('click', toggleResearch);
document.getElementById('researchClose').addEventListener('click', toggleResearch);
document.getElementById('labResearchBtn').addEventListener('click', () => {
  if (researchPanel.hidden) toggleResearch();
});

// ---------------- toast
let toastEl = null, toastTimer = null;
function toast(msg) {
  if (!toastEl) {
    toastEl = document.createElement('div');
    toastEl.className = 'toast';
    document.body.appendChild(toastEl);
  }
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2500);
}

// ---------------- start
for (const el of document.querySelectorAll('[data-ui-icon]')) el.prepend(ItemIcons.element(el.dataset.uiIcon));
buildInventory();
buildHotbar();
buildCraftPanel();
initInvCraftTabs();
const savedName = localStorage.getItem('fabriek_name') || '';
document.getElementById('nameInput').value = savedName;
document.getElementById('nameInput').focus();

const tutorialPanel = document.getElementById('tutorial');
let tutorialHighlights = [];

function tutorialKey(binding) {
  const key = document.createElement('kbd');
  key.textContent = keyName(binding);
  return key;
}

function renderTutorial(step, complete = false) {
  tutorialStage = step;
  tutorialStageComplete = complete;
  buildCraftPanel();
  const steps = [
    {
      title: '1. Verzamel steenkool',
      action: ['Klik terwijl je stilstaat op de geel gemarkeerde steenkooltegel. Wacht tot je een stuk hebt gewonnen.'],
      why: 'Grondstoffen haal je uit de wereld. Steenkool is brandstof voor onder andere ovens en boilers.',
      expected: 'De steenkool verschijnt in je inventaris.',
      result: 'Je hebt steenkool gewonnen. Bij de volgende oefenplek vind je nieuw materiaal in een kist.',
      highlights: [[48, 25]],
    },
    {
      title: '2. Maak een tandwiel',
      action: ['Klik op de gemarkeerde kist en druk op ', tutorialKey(BINDS.inv), ' om je inventaris te openen. Sleep een stapel ijzerstaven naar een vrij vakje. Druk op ', tutorialKey(BINDS.craft), ' en klik op Tandwiel.'],
      why: 'Bij craften zet een recept grondstoffen of onderdelen om in iets nieuws. Tandwielen zijn bijvoorbeeld nodig voor waterpompen.',
      expected: 'E?n ijzerstaaf levert twee tandwielen op.',
      result: 'Je hebt twee tandwielen gemaakt. Bij de oven leer je hoe je zelf ijzerstaven maakt.',
      highlights: [[26, 104]],
    },
    {
      title: '3. Smelt ijzer in de oven',
      action: ['Haal ijzererts en steenkool uit de kist met je inventaris open via ', tutorialKey(BINDS.inv), '. Klik op de oven en sleep het erts naar Grondstof en de steenkool naar Brandstof.'],
      why: 'De oven verbrandt steenkool om ijzererts te smelten. Zodra beide vakken gevuld zijn, begint hij vanzelf.',
      expected: 'Na enkele seconden verschijnt een ijzerstaaf in het vak Product.',
      result: 'De oven heeft een ijzerstaaf gemaakt. De volgende machine gebruikt steenkool om water te verwarmen.',
      highlights: [[174, 128], [175, 129]],
    },
    {
      title: '4. Maak stoom in de boiler',
      action: ['Volg de pijpen van de waterpomp naar de boiler. Open je inventaris met ', tutorialKey(BINDS.inv), ', haal steenkool uit de kist en sleep die naar Brandstof in de boiler.'],
      why: 'De pomp levert water. De boiler verwarmt het water met steenkool en stuurt de stoom via een aparte leiding naar de generator.',
      expected: 'De generator ontvangt stoom. Om daar stroom van te maken heeft hij nog een stroompaal nodig.',
      result: 'De stoom heeft de generator bereikt. Je gaat nu naar de andere kant van de opstelling om het stroomnet aan te sluiten.',
      highlights: [[117, 69], [119, 66, 2]],
    },
    {
      title: '5. Sluit de generator aan',
      action: ['Haal de stroompalen uit de kist. Open je inventaris met ', tutorialKey(BINDS.inv), ', rechtsklik op de stroompaal en plaats die met een linksklik op het gemarkeerde vak.'],
      why: 'De generator zet stoom om in elektriciteit. Een stroompaal binnen bereik sluit hem aan op het net. Via palen kun je de stroom naar machines brengen.',
      expected: 'Het stroomnet laadt op. Klik op de generator om de status te bekijken.',
      result: 'Het stroomnet levert elektriciteit. Rond de tutorial af om een werkende fabriek te bezoeken.',
      highlights: [[124, 69], [125, 65]],
    },
    {
      title: 'Voorbeeldfabriek',
      action: ['Volg de productielijn van links naar rechts. De elektrische miner wint kopererts. De armen en banden voeren het erts naar de oven. Daarna maakt de autocrafter koperdraad en stopt een arm die in de laatste kist.'],
      why: 'Volg de stroomdraden naar het westen om de generator, boiler en waterpomp te bekijken.',
      expected: 'Klik op de machines om hun inhoud en voortgang te zien. Je kunt in deze wereld verder bouwen.',
      highlights: [],
    },
  ];
  const current = steps[step];
  tutorialHighlights = current.highlights;
  document.getElementById('tutorialTitle').textContent = current.title;
  document.getElementById('tutorialHint').replaceChildren(...current.action);
  document.getElementById('tutorialWhy').textContent = current.why || '';
  document.getElementById('tutorialExpected').textContent = current.expected || '';
  document.getElementById('tutorialStatus').textContent = complete ? current.result : '';
  const next = document.getElementById('tutorialNext');
  next.hidden = !complete;
  next.textContent = step === steps.length - 2 ? 'Tutorial afronden' : 'Volgende oefening';
  tutorialPanel.hidden = false;
}

document.getElementById('tutorialNext').addEventListener('click', () => {
  if (tutorialStageComplete) send({ t: 'tutorialNext', step: tutorialStage });
});
document.getElementById('tutorialExit').addEventListener('click', () => location.reload());
document.getElementById('tutorialBtn').addEventListener('click', () => start(true));

function start(tutorial = false) {
  if (joined || (ws && ws.readyState !== WebSocket.CLOSED)) return;
  void FactoryAudio.activate();
  const name = document.getElementById('nameInput').value.trim() || 'Speler';
  localStorage.setItem('fabriek_name', name);
  connect(name, tutorial);
}
document.getElementById('joinBtn').addEventListener('click', () => start());
document.getElementById('nameInput').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') start();
});

// ---------------- menu links onder: naam + controls (keybinds)
const bindPanel = document.getElementById('bindPanel');
const bindList = document.getElementById('bindList');
let rebindKey = null; // target in opname, bijv. 'up' of 'hot:3'

function renderBindList() {
  bindList.innerHTML = '';
  for (const [target, label] of bindTargets()) {
    const row = document.createElement('div');
    row.className = 'bindRow';
    const lab = document.createElement('span');
    lab.textContent = label;
    const k = document.createElement('span');
    k.className = 'bindKey' + (rebindKey === target ? ' listen' : '');
    k.textContent = rebindKey === target ? '…druk op een toets' : keyName(bindCodeFor(target));
    k.title = 'Klik om te wijzigen';
    k.addEventListener('mousedown', (e) => {
      e.preventDefault();
      if (rebindKey) return;
      rebindKey = target;
      renderBindList();
    });
    row.appendChild(lab); row.appendChild(k);
    bindList.appendChild(row);
  }
}
function doRebind(e) {
  e.preventDefault(); e.stopPropagation();
  if (e.code === 'Escape') { rebindKey = null; renderBindList(); return; }
  if (e.code === BINDS.chat) { rebindKey = null; renderBindList(); return; } // chat-toets niet als bind gebruiken
  const code = e.code;
  for (const [t, label] of bindTargets()) {
    if (t !== rebindKey && bindCodeFor(t) === code) {
      toast('Toets al in gebruik voor: ' + label);
      return;
    }
  }
  if (rebindKey.startsWith('hot:')) BINDS.hot[+rebindKey.slice(4)] = code;
  else BINDS[rebindKey] = code;
  saveBinds();
  rebindKey = null;
  renderBindList(); buildHotbar(); updateHotbar();
}

document.getElementById('controlsBtn').addEventListener('click', () => {
  bindPanel.hidden = !bindPanel.hidden;
  if (!bindPanel.hidden) { rebindKey = null; renderBindList(); }
});
document.getElementById('bindClose').addEventListener('click', () => {
  bindPanel.hidden = true; rebindKey = null; renderBindList();
});
document.getElementById('bindReset').addEventListener('click', () => {
  BINDS = { ...DEFAULT_BINDS, hot: [...DEFAULT_BINDS.hot] };
  saveBinds(); rebindKey = null;
  renderBindList(); buildHotbar(); updateHotbar();
});

requestAnimationFrame(draw);
