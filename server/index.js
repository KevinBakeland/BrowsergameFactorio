'use strict';

// Fabriek.io — multiplayer-server (fase 2: wereld, mijnen, machines)
// Geen frameworks nodig naast express + ws. De game-state leeft hier;
// clients sturen input, de server integrateert beweging, mijnwerk en
// machines (dus geen cheats, iedereen sieht identieke wereld).

const path = require('path');
const express = require('express');
const http = require('http');
const { WebSocketServer } = require('ws');
const { generateWorld, RES } = require('./world');

const PORT = process.env.PORT || 3000;
const SEED = process.env.WORLD_SEED ? Number(process.env.WORLD_SEED) : 1337;

const TICK_MS = 50;              // 20 updates per seconde
const PLAYER_SPEED = 5.2;        // tegels per seconde (verhoogd: map is 2x zo groot)
const MINE_SPEED = 1.4;          // ertseenheden per seconde
const MINE_RANGE = 1.6;          // max afstand (tegelcentrum) om te minen
const WATER = 1;                 // tegelcode water (zie world.js)
const INV_SLOTS = 16;            // aantal inventaris-slots
const STACK_MAX = 100;           // max items per stapel

// --- machines
const BUILD_RANGE = 6;           // max afstand (tegelcentrum) om te bouwen
const MINER_CAP = 64;            // interne buffer van een miner
const CHEST_SLOTS = 16;          // slots in een kist
const BELT_SPEED = 1.6;          // tegels per seconde op een loopband
const BELT_GAP = 0.5;            // min. afstand tussen items op dezelfde band (congestie)
const INSERTER_HOLD  = 500;      // ms: arm beweegt pak-kant → duw-kant (of terug)
const INSERTER_RETRY = 200;      // ms: herhaal place-probe quando band vol is
const OVEN_CYCLE = 2000;         // ms per gesmolten ingot (1 erts + 1 kool -> 1 ingot)
const OVEN_OUT_CAP = 100;        // max ingot in het oven-output-slot
const AC_CRAFT_TIME = 1000;      // ms per autocrafter-item (zelfde tempo als hand-craften)
const AC_OUT_CAP = 100;          // max items in het autocrafter-outputslot
// --- elektriciteit (geakkoord plan 2026-11-18)
const PUMP_RATE = 5;             // water/sec die de waterpomp in de pijp duwt
const BOILER_WATER_CAP = 100;    // waterbuffer in de boiler (via pijpen)
const BOILER_CYCLE = 1000;       // ms: 1 water + 1 kool -> 10 stoom
const BOILER_OUT_CAP = 100;      // stoombuffer in de boiler (via pijpen)
const GEN_STEAM_CAP = 20;        // stoombuffer in de stoomgenerator
const GEN_RATE = 5;              // stoom/sec verbruikt -> energie/sec in het net
const POLE_RADIUS = 2;           // stroompaal-aura: 5x5 tiles (Chebyshev <= 2)
const NET_POOL_CAP = 1000;       // max energie per net
const POWER_CONSUMERS = new Set(['miner', 'inserter', 'autocrafter']); // machines die stroom verbruiken (geen pomp!)
const POWER_DRAIN = { miner: 1, inserter: 1, autocrafter: 1 };        // energie/sec per machine
const PIPE_FLUID_CAP = 100;      // max water EN stoom per pijptegel (continue model)
const PIPE_DIFFUSION = 6.0;      // diffusie: vloeistof stroomt rijk->arm door het net
const PIPE_TO_MACHINE = 60;      // water/stoom per sec pomp->pijp, pijp->boiler/generator
const PIPE_EPS = 0.1;            // onder deze waarde is een pijp 'vrij' voor de andere vloeistof
const ADJ8 = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];
// smelt-recipes: ertstegel -> ingot (1 erts + 1 kool)
const SMELT = { copper: 'copper_ingot', iron: 'iron_ingot' };
const OVEN_FUEL = 'coal';
const BOILER_FUEL = OVEN_FUEL;   // boiler draait ook op kool
// hand-crafting (direct, zonder machine): materialen uit je inventaris -> resultaat.
// Data-gedreven: meer recepten = één regel hieronder.
const CRAFT_TIME = 1000;      // ms per craft-item
const CRAFT_QUEUE_MAX = 50;  // max items per craft-queue
const CRAFT = {
  copper_wire: { inputs: { copper_ingot: 1 }, output: { id: 'copper_wire', n: 1 } },
  basic_chip:  { inputs: { iron_ingot: 1, copper_wire: 1 }, output: { id: 'basic_chip', n: 1 } },
  gear:        { inputs: { iron_ingot: 1 }, output: { id: 'gear', n: 2 } },
};
const ITEM_NAMES = {
  coal: 'kolen', iron: 'ijzererts', copper: 'kopererts', stone: 'steen',
  copper_ingot: 'koperen staaf', iron_ingot: 'ijzeren staaf', copper_wire: 'koperdraad',
  basic_chip: 'basic chip', gear: 'tandwiel',
  water: 'water', steam: 'stoom',
};
const itemName = (id) => ITEM_NAMES[id] || id;
const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]]; // rot 0=rechts, 1=omlaag, 2=links, 3=omhoog

const world = generateWorld(SEED);
const { w: MAP_W, h: MAP_H, tiles, amount, spawn, patchOf, patches } = world;
const patchTotal = patches.map((p) => p.total); // overgebleven eenheden per veld
const tileAt = (x, y) => (x >= 0 && y >= 0 && x < MAP_W && y < MAP_H) ? tiles[y * MAP_W + x] : -1;
const isWater = (x, y) => tileAt(x, y) === WATER;

// ---------------------------------------------------------------- state
let nextId = 1;
const players = new Map(); // id -> player
const droppedItems = new Map(); // id -> {id,res,n,x,y} (items op de grond)
let nextDropId = 1;

// --- machine-state
const buildings = new Map(); // "x,y" -> building
const bById = new Map();     // id -> building
let nextBldId = 1;
let nextBeltItemId = 1;

// --- stroomnetten: netId -> { energy }; palen in 8-richtings-verbinding = 1 net
const nets = new Map();
let nextNetId = 1;
let lastNetSync = 0;

// (Her)bereken stroomnetten: welke palen vormen één net en welke generators
// staan in de aura van een paal. Let op: energie in de pool reset bij verandering.
function rebuildNets() {
  nets.clear();
  nextNetId = 1;
  const poles = [...buildings.values()].filter((b) => b.type === 'pole');
  for (const pole of poles) pole.net = null;
  for (const pole of poles) {
    if (pole.net) continue;
    const netId = nextNetId++;
    const stack = [pole];
    pole.net = netId;
    while (stack.length) {
      const cur = stack.pop();
      for (const [dx, dy] of ADJ8) {
        const nb = buildings.get(bkey(cur.x + dx, cur.y + dy));
        if (nb && nb.type === 'pole' && !nb.net) { nb.net = netId; stack.push(nb); }
      }
    }
    nets.set(netId, { energy: 0 });
  }
  // Generators EN verbruikermachines koppelen aan het net van een paal in de aura
  for (const m of buildings.values()) {
    if (m.type !== 'generator' && !POWER_CONSUMERS.has(m.type)) continue;
    m.net = null;
    const [mcx, mcy] = fpCenter(m);
    for (const pole of poles) {
      // Chebyshev-afstand MIDDEN machine <-> MIDDEN paaltegel (5x5 aura = straal 2)
      if (pole.net && Math.max(Math.abs(mcx - (pole.x + 0.5)), Math.abs(mcy - (pole.y + 0.5))) <= POLE_RADIUS) {
        m.net = pole.net;
        break;
      }
    }
  }
}

// (Her)markeer het WATERNET van pijpen: elke pijp die (via buren) aan een
// pomp aansluit blijft een waterpijp (b.waterNet=true). Daarin duwt de boiler
// GEEN stoom, zodat de wateraansvoerlijn van de boiler nooit op stoom
// omschakelt en nooit leegloopt. Alleen topologie-afhankelijk, dus herroepen
// bij place/demolish.
function rebuildWaterNets() {
  for (const b of buildings.values()) if (b.type === 'pipe') b.waterNet = false;
  for (const p of buildings.values()) {
    if (p.type !== 'pump') continue;
    for (const pipe of footprintNeighborPipes(p)) {
      if (pipe.waterNet) continue;
      const stack = [pipe];
      pipe.waterNet = true;
      while (stack.length) {
        const cur = stack.pop();
        for (const [dx, dy] of DIRS) {
          const nb = buildings.get(bkey(cur.x + dx, cur.y + dy));
          if (nb && nb.type === 'pipe' && !nb.waterNet) { nb.waterNet = true; stack.push(nb); }
        }
      }
    }
  }
}

function makePlayer(name, ws) {
  const id = nextId++;
  const p = {
    id,
    name: String(name || `Speler${id}`).slice(0, 20),
    x: spawn.x + (Math.random() - 0.5),
    y: spawn.y + (Math.random() - 0.5),
    mx: 0, my: 0,          // inrichting uit input
    mineTarget: null,     // {x,y} de geklikte tegel
    minePatch: null,      // id van het ertsveld dat gemined wordt
    mineProgress: 0,
    inv: { slots: new Array(INV_SLOTS).fill(null), cursor: null },
    mining: false,
    craftQueue: [],   // rij van recept-ids (front = bezig)
    craftProg: 0,     // ms in het huidige item
    ws,
  };
  players.set(id, p);
  return p;
}

function playerBrief(p) {
  return { id: p.id, name: p.name, x: p.x, y: p.y, mining: !!p.mineTarget, inv: p.inv };
}

// ---------------------------------------------------------------- machines
function bkey(x, y) { return x + ',' + y; }

function footprint(type, x, y, rot = 0) {
  if (type === 'miner' || type === 'autocrafter') return [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]];
  // boiler is 2x2
  if (type === 'boiler') return [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]];
  // stoomgenerator is 2x6: even rot = 6 breed x 2 hoog, oneven rot = 2 breed x 6 hoog
  if (type === 'generator') {
    const fp = [];
    if (rot % 2 === 0) { for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) fp.push([x + i, y + j]); }
    else { for (let i = 0; i < 2; i++) for (let j = 0; j < 6; j++) fp.push([x + i, y + j]); }
    return fp;
  }
  // waterpomp is 1x2: (x,y) = landhelft, rot wijst naar de waterhelft
  if (type === 'pump') { const [dx, dy] = DIRS[rot % 4]; return [[x, y], [x + dx, y + dy]]; }
  return [[x, y]];
}

// zit tegel (x,y) binnen het footprint van gebouw b?
function inFootprint(b, x, y) {
  for (const [fx, fy] of footprint(b.type, b.x, b.y, b.rot)) if (fx === x && fy === y) return true;
  return false;
}

// midden van het footprint van gebouw b (voor afvoer bij 2x2 / 2x6)
function fpCenter(b) {
  const fp = footprint(b.type, b.x, b.y, b.rot);
  let mx = 0, my = 0;
  for (const [fx, fy] of fp) { mx += fx + 0.5; my += fy + 0.5; }
  return [mx / fp.length, my / fp.length];
}

// unieke pijpen die (omnidirectioneel) aan het footprint van b aansluiten
function footprintNeighborPipes(b) {
  const seen = new Set();
  const out = [];
  for (const [fx, fy] of footprint(b.type, b.x, b.y, b.rot)) {
    for (const [dx, dy] of DIRS) {
      const nb = buildings.get(bkey(fx + dx, fy + dy));
      if (nb && nb.type === 'pipe' && !seen.has(nb.id)) { seen.add(nb.id); out.push(nb); }
    }
  }
  return out;
}

// Pijpen aangesloten op het footprint van b, met per pijp de richting d VAN de
// pijp naar het aangeliegende footprint-tegel (= de kant van de machine).
// Poort = waar de buis zit: boiler/generator koppelen automatisch aan elke
// aangesloten pijp (welke vloeistof er mag, controleert tickPipes per pijp).
function machinePipePorts(b) {
  const seen = new Set();
  const out = [];
  for (const [fx, fy] of footprint(b.type, b.x, b.y, b.rot)) {
    for (const [dx, dy] of DIRS) {
      const p = buildings.get(bkey(fx + dx, fy + dy));
      if (!p || p.type !== 'pipe' || seen.has(p.id)) continue;
      seen.add(p.id);
      out.push({ pipe: p, d: dirBetween(p, { x: fx, y: fy }) });
    }
  }
  return out;
}

// DIRS-index van vloeistofbeweging van punt a naar aangrenzend punt b
function dirBetween(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  return dx === 1 ? 0 : dx === -1 ? 2 : dy === 1 ? 1 : 3;
}

// gebouw op tegel (ook binnen een groter footprint: 2x2, 2x6, pomp-waterhelft)
function buildingOnTile(x, y) {
  const b = buildings.get(bkey(x, y));
  if (b && inFootprint(b, x, y)) return b;
  // een gebouw staat op een andere anker-tegel maar dekt deze tegel
  // (max footprint 6 breed/hoog => zoeken binnen +-6 van de anker)
  for (let ax = x + 6; ax >= x - 6; ax--) {
    for (let ay = y + 6; ay >= y - 6; ay--) {
      if (ax === x && ay === y) continue;
      const o = buildings.get(bkey(ax, ay));
      if (o && inFootprint(o, x, y)) return o;
    }
  }
  return null;
}

function bestPatchFor(fp) {
  const counts = new Map();
  for (const [fx, fy] of fp) {
    const pid = tiles[fy * MAP_W + fx] > 1 ? patchOf[fy * MAP_W + fx] : -1;
    if (pid >= 0 && patchTotal[pid] > 0) counts.set(pid, (counts.get(pid) || 0) + 1);
  }
  let best = -1, bn = 0;
  for (const [pid, n] of counts) if (n > bn) { bn = n; best = pid; }
  return best;
}

function canPlace(type, x, y, rot = 0) {
  const fp = footprint(type, x, y, rot);
  const [wdx, wdy] = DIRS[rot % 4];
  const isPumpWater = (fx, fy) => type === 'pump' && fx === x + wdx && fy === y + wdy;
  for (const [fx, fy] of fp) {
    if (fx < 0 || fy < 0 || fx >= MAP_W || fy >= MAP_H) return { ok: false, msg: 'buiten de kaart' };
    if (type === 'pump') {
      if (isPumpWater(fx, fy)) {
        // waterhelft moet op het water staan (speler/gebouw kunnen daar niet zijn)
        if (!isWater(fx, fy)) return { ok: false, msg: 'de waterkant van de pomp moet op het water staan' };
        if (buildingOnTile(fx, fy)) return { ok: false, msg: 'al bebouwd' };
        continue;
      }
      if (isWater(fx, fy)) return { ok: false, msg: 'de landkant van de pomp mag niet op water' };
    } else if (isWater(fx, fy)) {
      return { ok: false, msg: 'mag niet in het water' };
    }
    if (buildingOnTile(fx, fy)) return { ok: false, msg: 'al bebouwd' };
    for (const q of players.values()) {
      if (Math.floor(q.x) === fx && Math.floor(q.y) === fy) return { ok: false, msg: 'er staat een speler' };
    }
  }
  if (type === 'miner' && bestPatchFor(footprint(type, x, y)) < 0) {
    return { ok: false, msg: 'een miner moet op erts staan' };
  }
  return { ok: true };
}

function makeBuilding(type, x, y, rot) {
  const b = { id: nextBldId++, type, x, y, rot };
  if (type === 'chest') b.storage = new Array(CHEST_SLOTS).fill(null);
  if (type === 'miner') { b.store = null; b.patch = -1; b.progress = 0; b.active = false; }
  if (type === 'inserter') { b.cool = 0; b.buf = null; }
  if (type === 'belt') b.items = [];
  if (type === 'oven') { b.fuel = 0; b.ore = null; b.out = null; b.progress = 0; }
  if (type === 'autocrafter') { b.recipe = null; b.inputs = []; b.out = null; b.progress = 0; }
  if (type === 'pump') b.flow = 0;                     // tijdsaccu (2 water/s)
  if (type === 'pipe') {
    b.water = 0; b.steam = 0;                           // continue vloeistof (omnidirectioneel)
    b.fw = [0, 0, 0, 0]; b.fs = [0, 0, 0, 0];           // per-tick netto uitstroom per richting
    b.sw = [0, 0, 0, 0]; b.ss = [0, 0, 0, 0];           // gladde (EMA) uitstroom per richting
    b.fwd = -1; b.fsd = -1;                             // dominante stroomrichting (water/stoom)
  }
  if (type === 'boiler') { b.fuel = 0; b.water = 0; b.out = null; b.progress = 0; }
  if (type === 'generator') { b.steam = 0; b.net = null; b.progress = 0; b._fsteam = -1; }
  if (type === 'pole' || POWER_CONSUMERS.has(type)) b.net = null;
  buildings.set(bkey(x, y), b);
  bById.set(b.id, b);
  return b;
}

function bupdate(b) {
  const m = { t: 'bupdate', id: b.id };
  if (b.type === 'chest') m.storage = b.storage;
  if (b.type === 'miner') m.store = b.store;
  if (b.type === 'inserter') m.buf = b.buf;
  if (b.type === 'oven') m.oven = { fuel: b.fuel, ore: b.ore, out: b.out };
  if (b.type === 'autocrafter') m.ac = { prog: b.progress, recipe: b.recipe, inputs: b.inputs, out: b.out };
  if (b.type === 'boiler') m.boiler = { fuel: Math.floor(b.fuel), water: Math.floor(b.water), out: b.out, prog: b.progress }; // vloeistofniveaus als gehele getallen (geen komma's in de UI)
  if (b.type === 'generator') m.gen = { steam: Math.floor(b.steam), net: b.net };
  if (POWER_CONSUMERS.has(b.type)) m.net = b.net;
  if (b.type === 'pole') m.pole = { net: b.net };
  broadcast(m);
}

function collectBeltItems() {
  const out = [];
  for (const b of buildings.values()) {
    if (b.type !== 'belt') continue;
    for (const it of b.items) out.push({ id: it.id, res: it.res, n: it.n, x: it.x, y: it.y });
  }
  return out;
}

function dropGround(res, n, x, y) {
  const item = {
    id: nextDropId++, res, n,
    x: clamp(x, 0.2, MAP_W - 0.2),
    y: clamp(y, 0.2, MAP_H - 0.2),
  };
  droppedItems.set(item.id, item);
  broadcast({ t: 'drop', item });
}

function briefBuilding(b) {
  const o = { id: b.id, type: b.type, x: b.x, y: b.y, rot: b.rot };
  if (b.type === 'chest') o.storage = b.storage;
  if (b.type === 'miner') { o.store = b.store; o.patch = b.patch; }
  if (b.type === 'inserter') o.buf = b.buf;
  if (b.type === 'oven') { o.fuel = b.fuel; o.ore = b.ore; o.out = b.out; }
  if (b.type === 'autocrafter') { o.recipe = b.recipe; o.inputs = b.inputs; o.out = b.out; o.progress = b.progress; }
  if (b.type === 'boiler') { o.fuel = b.fuel; o.water = b.water; o.out = b.out; o.progress = b.progress; }
  if (b.type === 'generator') { o.steam = Math.floor(b.steam); o.net = b.net; }
  if (POWER_CONSUMERS.has(b.type)) o.net = b.net;
  if (b.type === 'pole') o.net = b.net;
  return o;
}

// ---------------------------------------------------------------- net
const app = express();
app.use(express.static(path.join(__dirname, '..', 'client')));
const server = http.createServer(app);
const wss = new WebSocketServer({ server });

function send(p, msg) {
  if (p.ws && p.ws.readyState === 1) p.ws.send(JSON.stringify(msg));
}
function broadcast(msg, except) {
  const s = JSON.stringify(msg);
  for (const p of players.values()) {
    if (p !== except && p.ws && p.ws.readyState === 1) p.ws.send(s);
  }
}

wss.on('connection', (ws) => {
  ws.on('message', (buf) => {
    let msg;
    try { msg = JSON.parse(buf.toString()); } catch { return; }
    const p = ws.player;
    switch (msg.t) {
      case 'join': {
        const player = p || makePlayer(msg.name, ws);
        ws.player = player;
        // nieuwe speler: volledige wereld + iedereen
        send(player, {
          t: 'init',
          you: player.id,
          world: { w: MAP_W, h: MAP_H, spawn, tiles: Array.from(tiles), amount: Array.from(amount), patches },
          players: [...players.values()].map(playerBrief),
          dropped: [...droppedItems.values()],
          buildings: [...buildings.values()].map(briefBuilding),
          beltitems: collectBeltItems(),
        });
        // anderen: aankondigen
        if (!p) broadcast({ t: 'join', p: playerBrief(player) }, player);
        chatAll(`${player.name} joined de fabriek`);
        break;
      }
      case 'input': {
        if (!p) return;
        p.mx = clamp(Math.round(msg.mx || 0), -1, 1);
        p.my = clamp(Math.round(msg.my || 0), -1, 1);
        break;
      }
      case 'mine': {
        if (!p) return;
        const x = Math.floor(msg.x), y = Math.floor(msg.y);
        if (x === p.mineTarget?.x && y === p.mineTarget?.y) return;
        const idx = y * MAP_W + x;
        const pid = tiles[idx] > 1 ? patchOf[idx] : -1;
        p.mineTarget = { x, y };
        p.minePatch = pid;
        p.mineProgress = 0;
        p.mining = pid >= 0 && patchTotal[pid] > 0 && patchInRange(p, pid);
        break;
      }
      case 'stopmine': {
        if (!p) return;
        p.mineTarget = null;
        p.minePatch = null;
        p.mineProgress = 0;
        p.mining = false;
        break;
      }
      case 'chat': {
        if (!p) return;
        const text = String(msg.text).slice(0, 200);
        if (!text) return;
        // zender heeft zijn bericht al lokaal in de chat gezet
        broadcast({ t: 'chat', from: p.name, text }, p);
        break;
      }
      case 'grab': {
        if (!p) return;
        grabFrom(p, msg.src || { kind: 'inv' }, Math.floor(msg.slot));
        sendInv(p);
        break;
      }
      case 'dropslot': {
        if (!p) return;
        dropTo(p, msg.dst || { kind: 'inv' }, Math.floor(msg.slot));
        sendInv(p);
        break;
      }
      case 'dropworld': {
        if (!p) return;
        const cur = p.inv.cursor;
        if (!cur) return;
        if (cur.id === 'water' || cur.id === 'steam') { p.inv.cursor = null; sendInv(p); return; } // vloeistoffen verdampen — ze vallen nooit op de grond
        const a = Math.random() * Math.PI * 2;
        const item = {
          id: nextDropId++, res: cur.id, n: cur.n,
          x: clamp(p.x + Math.cos(a) * 0.4, 0.2, MAP_W - 0.2),
          y: clamp(p.y + Math.sin(a) * 0.4, 0.2, MAP_H - 0.2),
        };
        p.inv.cursor = null;
        droppedItems.set(item.id, item);
        sendInv(p);
        broadcast({ t: 'drop', item });
        break;
      }
      case 'pickup': {
        if (!p) return;
        const item = droppedItems.get(msg.id);
        if (!item) return;
        if (item.res === 'water' || item.res === 'steam') return; // vloeistoffen worden niet opgepakt
        if (Math.hypot(item.x - p.x, item.y - p.y) > MINE_RANGE + 0.3) return;
        const cap = freeCapacity(p.inv, item.res);
        if (cap <= 0) return;
        const take = Math.min(cap, item.n);
        addItem(p.inv, item.res, take);
        item.n -= take;
        droppedItems.delete(msg.id);
        sendInv(p);
        if (item.n > 0) {
          broadcast({ t: 'drop', item: { id: msg.id, res: item.res, n: item.n, x: item.x, y: item.y } });
        } else {
          broadcast({ t: 'pickup', id: msg.id, by: p.id });
        }
        break;
      }
      case 'place': {
        if (!p) return;
        const { type } = msg;
        if (!['miner', 'chest', 'inserter', 'belt', 'oven', 'autocrafter', 'pump', 'pipe', 'boiler', 'generator', 'pole'].includes(type)) return;
        const x = Math.floor(msg.x), y = Math.floor(msg.y);
        const rot = ((Math.floor(msg.rot || 0) % 4) + 4) % 4;
        const fp = footprint(type, x, y, rot);
        const inR = fp.some(([fx, fy]) => Math.hypot(fx + 0.5 - p.x, fy + 0.5 - p.y) <= BUILD_RANGE);
        if (!inR) { send(p, { t: 'perr', msg: 'te ver weg om te bouwen' }); return; }
        const chk = canPlace(type, x, y, rot);
        if (!chk.ok) { send(p, { t: 'perr', msg: chk.msg }); return; }
        const b = makeBuilding(type, x, y, rot);
        if (type === 'miner') b.patch = bestPatchFor(fp);
        if (type === 'pole' || type === 'generator' || POWER_CONSUMERS.has(type)) {
          rebuildNets();
          // net-toewijzing kan voor elke machine veranderen -> sync generators + verbruikers
          for (const nb of buildings.values()) if (nb.type === 'generator' || POWER_CONSUMERS.has(nb.type)) bupdate(nb);
        }
        rebuildWaterNets();
        broadcast({ t: 'place', b: briefBuilding(b) });
        break;
      }
      case 'demolish': {
        if (!p) return;
        const x = Math.floor(msg.x), y = Math.floor(msg.y);
        const b = buildingOnTile(x, y);
        if (!b) return;
        if (Math.hypot(b.x + 0.5 - p.x, b.y + 0.5 - p.y) > BUILD_RANGE) {
          send(p, { t: 'perr', msg: 'te ver weg om te slopen' });
          return;
        }
        // EERST uit de wereld verwijderen, daarna netten herbouwen — anders
        // herbouwt rebuildNets het net van de paal die er nog in staat en
        // blijft de generator laden op een verweesd net zonder paal.
        buildings.delete(bkey(b.x, b.y));
        bById.delete(b.id);
        if (b.type === 'chest') {
          for (const s of b.storage) if (s) dropGround(s.id, s.n, b.x + 0.5, b.y + 0.5);
        }
        if (b.type === 'miner' && b.store) dropGround(b.store.id, b.store.n, b.x + 0.5, b.y + 0.5);
        if (b.type === 'belt') for (const it of b.items) dropGround(it.res, it.n, it.x, it.y); // pijp: vloeistof verdwijnt, geen drop
        if (b.type === 'oven') {
          if (b.fuel > 0) dropGround(OVEN_FUEL, b.fuel, b.x + 0.5, b.y + 0.5);
          if (b.ore) dropGround(b.ore.id, b.ore.n, b.x + 0.5, b.y + 0.5);
          if (b.out) dropGround(b.out.id, b.out.n, b.x + 0.5, b.y + 0.5);
        }
        if (b.type === 'autocrafter') {
          for (const s of b.inputs) if (s && s.n > 0) dropGround(s.id, s.n, b.x + 0.5, b.y + 1.5);
          if (b.out) dropGround(b.out.id, b.out.n, b.x + 0.5, b.y + 1.5);
        }
        if (b.type === 'boiler') {
          const [bcx, bcy] = fpCenter(b);
          if (b.fuel > 0) dropGround(BOILER_FUEL, b.fuel, bcx, bcy);
          // water + stoombuffer verdampen bij sloop — vloeistoffen droppen nooit
        }
        // generator: stoombuffer verdampen bij sloop — vloeistof drupt niet uit
        if (b.type === 'pole' || b.type === 'generator' || POWER_CONSUMERS.has(b.type)) {
          rebuildNets();
          for (const nb of buildings.values()) if (nb.type === 'generator' || POWER_CONSUMERS.has(nb.type)) bupdate(nb);
        }
        rebuildWaterNets();
        broadcast({ t: 'remove', x: b.x, y: b.y, id: b.id });
        break;
      }
      case 'craft': {
        if (!p) return;
        const r = CRAFT[msg.id];
        if (!r) return;
        if (p.craftQueue.length >= CRAFT_QUEUE_MAX) { send(p, { t: 'perr', msg: 'craft-queue is vol (max 50)' }); return; }
        // controleer of de HELE queue (inclusief dit item) betaald kan worden
        const need = queueCost(p, msg.id);
        for (const [id, n] of Object.entries(need)) {
          if (countItem(p, id) < n) { send(p, { t: 'perr', msg: `niet genoeg ${itemName(id)} voor de craft-queue` }); return; }
        }
        p.craftQueue.push(msg.id);
        send(p, { t: 'cqueue', counts: queueCounts(p) });
        break;
      }
      case 'cunqueue': {
        if (!p) return;
        if (p.craftQueue.length === 0) return;
        p.craftQueue.pop();
        if (p.craftQueue.length === 0) p.craftProg = 0;
        send(p, { t: 'cqueue', counts: queueCounts(p) });
        break;
      }
      case 'acreceipt': { // autocrafter: geselecteerd recept wisselen (null = geen)
        if (!p) return;
        const b = bById.get(msg.id);
        if (!b || b.type !== 'autocrafter') return;
        const cx = b.x + 1, cy = b.y + 1; // midden van 2x2
        if (Math.hypot(cx + 0.5 - p.x, cy + 0.5 - p.y) > BUILD_RANGE) { send(p, { t: 'perr', msg: 'te ver weg' }); return; }
        if (msg.recipe !== null && !CRAFT[msg.recipe]) return;
        b.recipe = msg.recipe;
        b.progress = 0;
        // in-slots = één slot per materiaal van het recept (oude materialen gaan weg)
        b.inputs = msg.recipe
          ? Object.keys(CRAFT[msg.recipe].inputs).map((id) => ({ id, n: 0 }))
          : [];
        bupdate(b);
        break;
      }
    }
  });

  ws.on('close', () => {
    const p = ws.player;
    if (!p) return;
    players.delete(p.id);
    broadcast({ t: 'leave', id: p.id });
    chatAll(`${p.name} verliet de fabriek`);
  });
});

// totaal aantal materialen dat de craft-queue nodig heeft (optioneel +1 nieuw item)
function queueCounts(p) {
  const c = {};
  for (const id of p.craftQueue) c[id] = (c[id] || 0) + 1;
  return c;
}
function queueCost(p, extraId) {
  const need = {};
  for (const id of p.craftQueue) {
    const r = CRAFT[id];
    for (const [iid, n] of Object.entries(r.inputs)) need[iid] = (need[iid] || 0) + n;
  }
  if (extraId) {
    const r = CRAFT[extraId];
    for (const [iid, n] of Object.entries(r.inputs)) need[iid] = (need[iid] || 0) + n;
  }
  return need;
}

function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function inRange(p, tx, ty) {
  return Math.hypot(tx + 0.5 - p.x, ty + 0.5 - p.y) <= MINE_RANGE;
}
function patchInRange(p, pid) {
  if (pid < 0) return false;
  for (const idx of patches[pid].idxs) {
    const tx = idx % MAP_W, ty = (idx / MAP_W) | 0;
    if (Math.hypot(tx + 0.5 - p.x, ty + 0.5 - p.y) <= MINE_RANGE) return true;
  }
  return false;
}
function chatAll(text, from = 'Server') {
  broadcast({ t: 'chat', from, text: String(text).slice(0, 200) });
}

// ---------------------------------------------------------------- containers
// De speler-inventaris is {slots:[..], cursor}. Een kist is {slots:[..]}
// (zelfde slotlogica), een miner heeft één buffer-slot {id,n} (max 64).

function addItem(inv, id, n) {
  for (let i = 0; i < inv.slots.length; i++) {
    const s = inv.slots[i];
    if (s && s.id === id && s.n < STACK_MAX) {
      const put = Math.min(STACK_MAX - s.n, n);
      s.n += put; n -= put;
      if (n <= 0) return true;
    }
  }
  for (let i = 0; i < inv.slots.length; i++) {
    if (!inv.slots[i]) {
      inv.slots[i] = { id, n: Math.min(STACK_MAX, n) };
      n -= inv.slots[i].n;
      if (n <= 0) return true;
    }
  }
  return n <= 0;
}

// Linkermuis op eigen inventaris-slot: pakken / samen voegen / wisselen.
function grabSlot(p, i) {
  const inv = p.inv;
  if (i < 0 || i >= inv.slots.length) return;
  const s = inv.slots[i];
  if (!s) { dropToSlot(p, i); return; }        // leeg slot + cursor = neerzetten
  if (!inv.cursor) {
    inv.cursor = s; inv.slots[i] = null;
  } else if (inv.cursor.id === s.id) {
    const move = Math.min(STACK_MAX - inv.cursor.n, s.n);
    inv.cursor.n += move; s.n -= move;
    if (s.n <= 0) inv.slots[i] = null;
  } else {
    inv.slots[i] = inv.cursor; inv.cursor = s;
  }
}

// Hoeveel items van een bepaalde soort nog ruimte hebben in de inventaris.
function freeCapacity(inv, id) {
  let cap = 0;
  for (const s of inv.slots) {
    if (!s) cap += STACK_MAX;
    else if (s.id === id) cap += STACK_MAX - s.n;
  }
  return cap;
}

// Totaal aantal items van een soort in de speler-inventaris.
function countItem(p, id) {
  let c = 0;
  for (const s of p.inv.slots) if (s && s.id === id) c += s.n;
  return c;
}

// Verwijder n items van een soort uit de speler-inventaris.
function removeItem(p, id, n) {
  for (let i = 0; i < p.inv.slots.length; i++) {
    const s = p.inv.slots[i];
    if (!s || s.id !== id) continue;
    const take = Math.min(s.n, n);
    s.n -= take; n -= take;
    if (s.n <= 0) p.inv.slots[i] = null;
    if (n <= 0) return;
  }
}

function dropToSlot(p, i) {
  const inv = p.inv;
  if (!inv.cursor) return;
  const s = inv.slots[i];
  if (!s) {
    inv.slots[i] = inv.cursor; inv.cursor = null;
  } else if (s.id === inv.cursor.id) {
    const move = Math.min(STACK_MAX - s.n, inv.cursor.n);
    if (move > 0) { s.n += move; inv.cursor.n -= move; if (inv.cursor.n <= 0) inv.cursor = null; }
  } else {
    inv.slots[i] = inv.cursor; inv.cursor = s;
  }
}

function sendInv(p) { send(p, { t: 'inv', inv: p.inv }); }

// Pak een slot op (uit de inventaris of een machine) -> cursor.
function grabFrom(p, src, slot) {
  const inv = p.inv;
  if (src.kind !== 'm') { grabSlot(p, slot); return; }
  const b = bById.get(src.id);
  if (!b) return;
  if (b.type === 'chest') {
    if (slot < 0 || slot >= b.storage.length) return;
    const s = b.storage[slot];
    if (!s) { dropTo(p, { kind: 'm', id: b.id }, slot); return; }
    if (!inv.cursor) {
      inv.cursor = s; b.storage[slot] = null;
    } else if (inv.cursor.id === s.id) {
      const move = Math.min(STACK_MAX - inv.cursor.n, s.n);
      inv.cursor.n += move; s.n -= move;
      if (s.n <= 0) b.storage[slot] = null;
    } else {
      b.storage[slot] = inv.cursor; inv.cursor = s;
    }
  } else if (b.type === 'miner') {
    const s = b.store;
    if (!s) {
      if (inv.cursor) dropTo(p, { kind: 'm', id: b.id }, 0);
      return;
    }
    if (!inv.cursor) {
      const take = Math.min(STACK_MAX, s.n);
      inv.cursor = { id: s.id, n: take };
      s.n -= take;
      if (s.n <= 0) b.store = null;
    } else if (inv.cursor.id === s.id) {
      const take = Math.min(STACK_MAX - inv.cursor.n, s.n);
      inv.cursor.n += take; s.n -= take;
      if (s.n <= 0) b.store = null;
    }
  } else if (b.type === 'oven') {
    // slot 0 = ore, slot 1 = brandstof (kool, als getal), slot 2 = uitgang
    if (slot === 1) {
      if (!b.fuel) {
        if (inv.cursor) dropTo(p, { kind: 'm', id: b.id }, 1);
        return;
      }
      if (!inv.cursor) {
        const take = Math.min(STACK_MAX, b.fuel);
        inv.cursor = { id: OVEN_FUEL, n: take };
        b.fuel -= take;
      } else if (inv.cursor.id === OVEN_FUEL) {
        const take = Math.min(STACK_MAX - inv.cursor.n, b.fuel);
        inv.cursor.n += take; b.fuel -= take;
      }
    } else {
      const s = slot === 0 ? b.ore : b.out;
      if (!s) {
        if (inv.cursor) dropTo(p, { kind: 'm', id: b.id }, slot);
        return;
      }
      if (!inv.cursor) {
        const take = Math.min(STACK_MAX, s.n);
        inv.cursor = { id: s.id, n: take };
        s.n -= take;
        if (s.n <= 0) { if (slot === 0) b.ore = null; else b.out = null; }
      } else if (inv.cursor.id === s.id) {
        const take = Math.min(STACK_MAX - inv.cursor.n, s.n);
        inv.cursor.n += take; s.n -= take;
        if (s.n <= 0) { if (slot === 0) b.ore = null; else b.out = null; }
      }
    }
  } else if (b.type === 'autocrafter') {
    // slot 0..n-1 = materialen van het recept, slot n = output
    const n = b.inputs.length;
    if (slot < n) {
      const s = b.inputs[slot];
      if (!s || s.n <= 0) { if (inv.cursor) dropTo(p, { kind: 'm', id: b.id }, slot); return; }
      if (!inv.cursor) {
        const take = Math.min(STACK_MAX, s.n);
        inv.cursor = { id: s.id, n: take };
        s.n -= take;
      } else if (inv.cursor.id === s.id) {
        const take = Math.min(STACK_MAX - inv.cursor.n, s.n);
        inv.cursor.n += take; s.n -= take;
      }
    } else if (slot === n) {
      const s = b.out;
      if (!s) { if (inv.cursor) dropTo(p, { kind: 'm', id: b.id }, slot); return; }
      if (!inv.cursor) {
        const take = Math.min(STACK_MAX, s.n);
        inv.cursor = { id: s.id, n: take };
        s.n -= take;
        if (s.n <= 0) b.out = null;
      } else if (inv.cursor.id === s.id) {
        const take = Math.min(STACK_MAX - inv.cursor.n, s.n);
        inv.cursor.n += take; s.n -= take;
        if (s.n <= 0) b.out = null;
      }
    }
  } else if (b.type === 'boiler') {
    // Alleen slot 0 (kool) is pakkbaar; water/stoom zijn vloeistof en blijven
    // in het pijpsysteem — ze komen nooit in een cursor of op de grond.
    if (slot !== 0) return;
    const have = b.fuel;
    if (have <= 0) { if (inv.cursor) dropTo(p, { kind: 'm', id: b.id }, 0); return; }
    if (!inv.cursor) {
      const take = Math.min(STACK_MAX, have);
      inv.cursor = { id: BOILER_FUEL, n: take };
      b.fuel -= take;
    } else if (inv.cursor.id === BOILER_FUEL) {
      const take = Math.min(STACK_MAX - inv.cursor.n, have);
      inv.cursor.n += take; b.fuel -= take;
    }
  } else if (b.type === 'generator') {
    return; // stoombuffer is vloeistof: niet te pakken
  } else { return; }
  bupdate(b);
}

// Cursor neerleggen in een slot (inventaris of machine).
function dropTo(p, dst, slot) {
  const inv = p.inv;
  if (dst.kind !== 'm') { dropToSlot(p, slot); return; }
  const b = bById.get(dst.id);
  if (!b || !inv.cursor) return;
  if (b.type === 'chest') {
    if (slot < 0 || slot >= b.storage.length) return;
    const s = b.storage[slot];
    if (!s) {
      b.storage[slot] = inv.cursor; inv.cursor = null;
    } else if (s.id === inv.cursor.id) {
      const move = Math.min(STACK_MAX - s.n, inv.cursor.n);
      s.n += move; inv.cursor.n -= move;
      if (inv.cursor.n <= 0) inv.cursor = null;
    } else {
      b.storage[slot] = inv.cursor; inv.cursor = s;
    }
  } else if (b.type === 'miner') {
    if (slot !== 0) return;
    if (!b.store) {
      const n = Math.min(MINER_CAP, inv.cursor.n);
      b.store = { id: inv.cursor.id, n };
      inv.cursor.n -= n;
      if (inv.cursor.n <= 0) inv.cursor = null;
    } else if (b.store.id === inv.cursor.id) {
      const move = Math.min(MINER_CAP - b.store.n, inv.cursor.n);
      if (move > 0) {
        b.store.n += move; inv.cursor.n -= move;
        if (inv.cursor.n <= 0) inv.cursor = null;
      }
    }
  } else if (b.type === 'oven') {
    // slot 0 = ore, slot 1 = brandstof (kool), slot 2 = uitgang
    if (slot === 1) {
      if (inv.cursor.id === OVEN_FUEL) {
        b.fuel += inv.cursor.n;
        inv.cursor = null;
      }
    } else if (slot === 0) {
      // alleen erts dat gesmolten kan worden, of zelfde erts samenvoegen
      if (!SMELT[inv.cursor.id]) return;
      if (!b.ore) {
        b.ore = { id: inv.cursor.id, n: 0 };
        b.ore.n += inv.cursor.n; inv.cursor = null;
      } else if (b.ore.id === inv.cursor.id) {
        b.ore.n += inv.cursor.n; inv.cursor = null;
      }
    } else if (slot === 2) {
      // alleen het bijpassende ertsluit (staaf) of zelfde soort samenvoegen
      const expected = b.ore ? SMELT[b.ore.id] : null;
      if (inv.cursor.id !== expected) return;
      if (!b.out) {
        b.out = { id: inv.cursor.id, n: 0 };
        b.out.n += inv.cursor.n; inv.cursor = null;
      } else if (b.out.id === inv.cursor.id) {
        const move = Math.min(OVEN_OUT_CAP - b.out.n, inv.cursor.n);
        if (move <= 0) return;
        b.out.n += move; inv.cursor.n -= move;
        if (inv.cursor.n <= 0) inv.cursor = null;
      }
    }
  } else if (b.type === 'autocrafter') {
    // in-slots: alleen het bijpassende item; output: alleen het recept-resultaat
    const n = b.inputs.length;
    if (slot < n) {
      const s = b.inputs[slot];
      if (!s || inv.cursor.id !== s.id) return;
      const move = Math.min(STACK_MAX - s.n, inv.cursor.n);
      if (move <= 0) return;
      s.n += move; inv.cursor.n -= move;
      if (inv.cursor.n <= 0) inv.cursor = null;
    } else if (slot === n) {
      const expected = b.recipe ? CRAFT[b.recipe].output.id : null;
      if (!expected || inv.cursor.id !== expected) return;
      if (!b.out) {
        b.out = { id: expected, n: inv.cursor.n };
        inv.cursor = null;
      } else {
        const move = Math.min(AC_OUT_CAP - b.out.n, inv.cursor.n);
        if (move <= 0) return;
        b.out.n += move; inv.cursor.n -= move;
        if (inv.cursor.n <= 0) inv.cursor = null;
      }
    }
  } else if (b.type === 'boiler') {
    // Alleen slot 0 (kool) is dropbaar; water/stoom zijn vloeistof en mogen
    // nooit het pijpsysteem verlaten (niet naar inventaris, niet naar de grond).
    if (slot !== 0 || inv.cursor.id !== BOILER_FUEL) return;
    b.fuel += inv.cursor.n;
    inv.cursor = null;
  } else if (b.type === 'generator') {
    return; // stoombuffer is vloeistof: niet dropbaar
  } else { return; }
  bupdate(b);
}

// ---------------------------------------------------------------- machine-ticks
// Elektriciteit: elke verbruikermachine (miner/inserter/autocrafter/pomp) zuigt
// POWER_DRAIN energie/sec uit het net van de dichtstbijzijnde paal in aura.
// Geen paal in de buurt of leeg net -> machine stopt volledig (b.powered=false).
function tickPower(dt) {
  for (const b of buildings.values()) {
    if (!POWER_CONSUMERS.has(b.type)) continue;
    const net = b.net != null ? nets.get(b.net) : null;
    b.powered = !!(net && net.energy > 0);
    if (b.powered) net.energy = Math.max(0, net.energy - POWER_DRAIN[b.type] * dt);
  }
}

function tickMiner(b, dt) {
  if (!b.powered) { b.active = false; b.progress = 0; return; } // geen stroom: mineert niet
  if (b.patch < 0 || patchTotal[b.patch] <= 0) { b.active = false; return; }
  const patch = patches[b.patch];
  // vol of andere soort in buffer -> pauze
  if (b.store && (b.store.n >= MINER_CAP || b.store.id !== patch.res)) {
    b.active = false;
    b.progress = 0;
    return;
  }
  b.active = true;
  b.progress += MINE_SPEED * dt;
  let got = 0;
  while (b.progress >= 1 && patchTotal[b.patch] > 0) {
    b.progress -= 1;
    patchTotal[b.patch] -= 1;
    if (!b.store) b.store = { id: patch.res, n: 0 };
    if (b.store.n >= MINER_CAP) break;
    b.store.n += 1;
    got++;
  }
  if (b.store && b.store.n >= MINER_CAP) b.progress = 0;
  if (got === 0) return;
  const frac = patchTotal[b.patch] / patch.max;
  for (const ti of patch.idxs) amount[ti] = frac;
  bupdate(b);
  if (patchTotal[b.patch] <= 0) {
    for (const ti of patch.idxs) { tiles[ti] = 0; amount[ti] = 0; }
    broadcast({ t: 'mined', x: b.x, y: b.y, res: patch.res, by: -1, patch: b.patch, left: 0, max: patch.max, cleared: true });
  } else {
    broadcast({ t: 'mined', x: b.x, y: b.y, res: patch.res, by: -1, patch: b.patch, left: patchTotal[b.patch], max: patch.max, cleared: false });
  }
}

function tickInserter(b, dt) {
  if (!b.powered) return; // geen stroom: arm bevriest waar-ie staat
  b.cool -= dt * 1000;
  if (b.cool > 0) return;
  const [gx, gy] = DIRS[b.rot];                 // kopkant: hier pakt hij
  const [px, py] = DIRS[(b.rot + 2) % 4];       // achterkant: hier duwt hij
  const gb = buildingOnTile(b.x + gx, b.y + gy);
  const pb = buildingOnTile(b.x + px, b.y + py);

  if (!b.buf) {
    // === FAZE 1: PAKKEN ===
    // Max 1 eenheid per cyclus. Na het pakken: pauze van INSERTER_HOLD ms
    // zodat de animatie de arm naar de duw-kant kan laten bewegen.
    let picked = false;
    if (gb) {
      if (gb.type === 'belt' && gb.items.length > 0) {
        let bi = 0;
        for (let i = 1; i < gb.items.length; i++) if (gb.items[i].u > gb.items[bi].u) bi = i;
        const it = gb.items[bi];
        b.buf = { res: it.res, n: 1, u: 0 };
        it.n -= 1;
        if (it.n <= 0) gb.items.splice(bi, 1);
        picked = true;
      } else if (gb.type === 'miner' && gb.store) {
        b.buf = { res: gb.store.id, n: 1, u: 0 };
        gb.store.n -= 1;
        if (gb.store.n <= 0) gb.store = null;
        bupdate(gb);
        picked = true;
      } else if (gb.type === 'chest') {
        for (let i = 0; i < gb.storage.length; i++) {
          const s = gb.storage[i];
          if (s) {
            b.buf = { res: s.id, n: 1, u: 0 };
            s.n -= 1;
            if (s.n <= 0) gb.storage[i] = null;
            bupdate(gb);
            picked = true;
            break;
          }
        }
      } else if (gb.type === 'oven' && gb.out) {
        b.buf = { res: gb.out.id, n: 1, u: 0 };
        gb.out.n -= 1;
        if (gb.out.n <= 0) gb.out = null;
        bupdate(gb);
        picked = true;
      } else if (gb.type === 'boiler' && gb.out) {
        b.buf = { res: gb.out.id, n: 1, u: 0 };
        gb.out.n -= 1;
        if (gb.out.n <= 0) gb.out = null;
        bupdate(gb);
        picked = true;
      } else if (gb.type === 'autocrafter') {
        // alleen het resultaat pakken — in-slots zijn voeding, mag de inserter niet leegzuigen
        if (gb.out) {
          b.buf = { res: gb.out.id, n: 1, u: 0 };
          gb.out.n -= 1;
          if (gb.out.n <= 0) gb.out = null;
          bupdate(gb);
          picked = true;
        }
      }
    }
    if (picked) {
      b.cool = INSERTER_HOLD; // arm beweegt naar duw-kant
      bupdate(b);
    } else {
      b.cool = 80; // niets te pakken, probeer binnenkort opnieuw
    }
  } else {
    // === FAZE 2: PLAATSEN ===
    // Probeer het vastgehouden item te plaatsen.
    // Sukt: INSERTER_HOLD ms (arm beweegt terug naar pak-kant).
    // Band vol: retry binnen INSERTER_RETRY ms (arm blijft op duw-kant met item).
    let placed = false;
    if (pb) {
      if (pb.type === 'belt') {
        const entryClear = !pb.items.some(it2 => it2.u < 0.5);
        if (entryClear) {
          const [dx, dy] = DIRS[pb.rot];
          pb.items.push({
            id: nextBeltItemId++, res: b.buf.res, n: b.buf.n, u: 0,
            x: pb.x + 0.5 - dx * 0.5, y: pb.y + 0.5 - dy * 0.5,
          });
          b.buf = null;
          placed = true;
        }
      } else if (pb.type === 'chest') {
        const space = freeCapacity({ slots: pb.storage }, b.buf.res);
        const move = Math.min(space, b.buf.n);
        if (move > 0) {
          addItem({ slots: pb.storage }, b.buf.res, move);
          b.buf.n -= move;
          if (b.buf.n <= 0) b.buf = null;
          bupdate(pb);
          placed = true;
        }
      } else if (pb.type === 'miner') {
        if (!pb.store || pb.store.id === b.buf.res) {
          const space = MINER_CAP - (pb.store ? pb.store.n : 0);
          const move = Math.min(space, b.buf.n);
          if (move > 0) {
            if (!pb.store) pb.store = { id: b.buf.res, n: 0 };
            pb.store.n += move;
            b.buf.n -= move;
            if (b.buf.n <= 0) b.buf = null;
            bupdate(pb);
            placed = true;
          }
        }
      } else if (pb.type === 'oven') {
        if (b.buf.res === OVEN_FUEL) {
          pb.fuel += b.buf.n; b.buf = null; bupdate(pb); placed = true;
        } else if (SMELT[b.buf.res] && (!pb.ore || pb.ore.id === b.buf.res)) {
          if (!pb.ore) pb.ore = { id: b.buf.res, n: 0 };
          pb.ore.n += b.buf.n; b.buf = null; bupdate(pb); placed = true;
        }
      } else if (pb.type === 'boiler') {
        if (b.buf.res === BOILER_FUEL) {
          pb.fuel += b.buf.n; b.buf = null; bupdate(pb); placed = true;
        } else if (b.buf.res === 'steam' && (!pb.out || pb.out.id === 'steam')) {
          const move = Math.min(BOILER_OUT_CAP - (pb.out ? pb.out.n : 0), b.buf.n);
          if (move > 0) {
            if (!pb.out) pb.out = { id: 'steam', n: 0 };
            pb.out.n += move; b.buf.n -= move;
            if (b.buf.n <= 0) b.buf = null;
            bupdate(pb); placed = true;
          }
        }
      } else if (pb.type === 'autocrafter') {
        // materiaal duwen in het bijpassende in-slot (als er nog ruimte is)
        const s = pb.inputs.find(s2 => s2.id === b.buf.res);
        if (s) {
          const move = Math.min(STACK_MAX - s.n, b.buf.n);
          if (move > 0) {
            s.n += move; b.buf.n -= move;
            if (b.buf.n <= 0) b.buf = null;
            bupdate(pb);
            placed = true;
          }
        }
      }
    }
    if (placed) {
      b.cool = INSERTER_HOLD; // arm beweegt terug naar pak-kant
      bupdate(b);
    } else {
      b.cool = INSERTER_RETRY; // band vol of geen doel: probeer binnen kort opnieuw
    }
  }
}

function tickOven(b, dt) {
  const ore = b.ore;
  const expected = ore ? SMELT[ore.id] : null;
  // kan alleen smelten als: geldig erts, kool beschikbaar, en output leeg of juiste ingot
  const canSmelt = !!ore && expected
    && b.fuel > 0
    && (!b.out || (b.out.id === expected && b.out.n < OVEN_OUT_CAP));
  if (!canSmelt) { b.progress = 0; return; }
  b.progress += dt * 1000;
  if (b.progress < OVEN_CYCLE) return;
  b.progress = 0;
  // één stap: 1 erts + 1 kool -> 1 ingot
  ore.n -= 1;
  b.fuel -= 1;
  if (ore.n <= 0) b.ore = null;
  if (!b.out) b.out = { id: expected, n: 0 };
  b.out.n += 1;
  bupdate(b);
}

// autocrafter: maakt het geselecteerde recept zolang de in-slots de materialen hebben
function tickAutocrafter(b, dt) {
  if (!b.powered) return; // geen stroom: crafting pauzeert (progress blijft staan)
  if (!b.recipe) return;
  const r = CRAFT[b.recipe];
  const outId = r.output.id;
  // output moet leeg zijn of juist dat item, met ruimte
  if (b.out && (b.out.id !== outId || b.out.n >= AC_OUT_CAP)) return;
  for (const s of b.inputs) if (s.n < r.inputs[s.id]) return; // materialen tekort
  b.progress += dt * 1000;
  if (b.progress < AC_CRAFT_TIME) return;
  b.progress -= AC_CRAFT_TIME; // resterende tijd meenemen naar het volgende item
  for (const s of b.inputs) s.n -= r.inputs[s.id];
  if (!b.out) b.out = { id: outId, n: 0 };
  b.out.n += r.output.n;
  bupdate(b);
}

// Waterpomp: duwt PUMP_RATE water/s (omnidirectioneel) naar alle aangesloten
// pijpen, verdeeld over de aantallen. Vloeistof is continue, geen items.
function tickPump(b, dt) {
  // Pomp verbruikt GEEN elektriciteit (zoals band, oven en boiler)
  const pipes = footprintNeighborPipes(b).filter(p => p.steam <= PIPE_EPS); // alleen waterpijpen
  if (pipes.length === 0) return;
  const per = (PUMP_RATE * dt) / pipes.length;
  for (const pipe of pipes) {
    pipe.water = Math.min(PIPE_FLUID_CAP, pipe.water + per);
    if (pipe.fw) {
      for (const [fx, fy] of footprint(b.type, b.x, b.y, b.rot)) {
        if (Math.abs(fx - pipe.x) + Math.abs(fy - pipe.y) === 1) {
          pipe.fw[dirBetween(pipe, { x: fx, y: fy })] -= per; // instroom in de pijp (van de pomp = bron-richting)
          break;
        }
      }
    }
  }
}

// Boiler: 1 water + 1 kool -> 10 stoom per BOILER_CYCLE ms.
function tickBoiler(b, dt) {
  const can = b.water >= 1 && b.fuel >= 1 && (!b.out || (b.out.id === 'steam' && b.out.n < BOILER_OUT_CAP));
  if (!can) { b.progress = 0; return; }
  b.progress += dt * 1000;
  if (b.progress < BOILER_CYCLE) return;
  b.progress = 0;
  b.water -= 1;
  b.fuel -= 1;
  if (!b.out) b.out = { id: 'steam', n: 0 };
  b.out.n += 10;
  bupdate(b);
}

// Stoomgenerator: verbruikt stoom uit de buffer en levert energie aan zijn net.
// 1 stoom = 1 energie; buiten een paal-aura levert de generator niks op.
function tickGenerator(b, dt) {
  if (b.steam <= 0) { b.progress = 0; return; }
  const consume = Math.min(GEN_RATE * dt, b.steam);
  b.steam -= consume;
  b.progress += consume; // status: verbruikte stoom (niet ge-synced, visueel op client)
  if (b.net) {
    const net = nets.get(b.net);
    if (net) net.energy = Math.min(NET_POOL_CAP, net.energy + consume);
  }
}

// Pijpen: continue vloeistofnetwerk (omnidirectioneel), EERSTE vloeistof wint.
// Water EN stoom verspreiden per tick door diffusie van rijke naar arme tegel.
// Een pijp accepteert alleen de vloeistof die hij nog NIET in de ander draagt:
// zit er stoom in, kan er geen water in en omgekeerd (drempel PIPE_EPS).
// UITNAME: een wateraansvoerlijn (pijp aan een pomp gekoppeld, b.waterNet)
// omschakelt NOOIT naar stoom — de boiler duwt daarin geen stoom, zodat de
// wateraansluiting van de boiler nooit geblokkeerd of leegloopt.
// Per pijp wordt de netto stroom per richting bijgehouden (b.fw/b.fs, glad
// b.sw/b.ss) -> dominante richting b.fwd/b.fsd voor de client-animatie.
function tickPipes(dt) {
  // let op: b.fw/b.fs tellen de HEDENDAAGSE tick op — de reset staat onderaan,
  // NA de EMA-fase, zodat de pompstroom (tickPump draait vóór tickPipes) meetelt.
  for (const b of buildings.values()) {
    if (b.type !== 'pipe') continue;
    if (!b.fw) { b.fw = [0, 0, 0, 0]; b.fs = [0, 0, 0, 0]; b.sw = [0, 0, 0, 0]; b.ss = [0, 0, 0, 0]; b.fwd = -1; b.fsd = -1; }
  }

  // 1) bron: boiler duwt zijn stoom naar elke aangesloten stoompijp — nooit de
  // wateraansvoerlijn of een waterpijp.
  for (const b of buildings.values()) {
    if (b.type !== 'boiler' || !b.out || b.out.n <= 0) continue;
    for (const { pipe, d } of machinePipePorts(b)) {
      if (pipe.waterNet) continue;                        // wateraansvoerlijn: stoom komt er nooit in
      if (pipe.water > PIPE_EPS) continue;                // waterpijp: stoom mag niet in
      if (pipe.steam >= PIPE_FLUID_CAP) continue;
      const push = Math.min(PIPE_TO_MACHINE * dt, b.out.n, PIPE_FLUID_CAP - pipe.steam);
      if (push <= 0) continue;
      b.out.n -= push;
      if (b.out.n <= 1e-6) b.out = null;
      pipe.steam += push;
      pipe.fs[d] -= push; // instroom in de pijp (van de boiler: kant d van de pijp)
      bupdate(b);
    }
  }

  // 2) diffusie: vloeistof stroomt van de rijke naar de arme aangrenzende tegel.
  // Elke (pijp,pijp)-rand wordt precies 1x verwerkt (oost + zuid). De ontvangende
  // pijp moet de vloeistof accepteren (mag de andere vloeistof niet bevatten).
  const f = Math.min(0.49, PIPE_DIFFUSION * dt);
  for (const b of buildings.values()) {
    if (b.type !== 'pipe') continue;
    for (const [dx, dy] of [[1, 0], [0, 1]]) {
      const nb = buildings.get(bkey(b.x + dx, b.y + dy));
      if (!nb || nb.type !== 'pipe') continue;
      const d = dx === 1 ? 0 : 1;                           // alleen oost(0) of zuid(1)
      const opp = d === 0 ? 2 : 3;
      for (const res of ['water', 'steam']) {
        const diff = b[res] - nb[res];
        if (Math.abs(diff) < 1e-6) continue;
        const other = res === 'water' ? 'steam' : 'water';
        const flow = res === 'water' ? b.fw : b.fs;
        const nflow = res === 'water' ? nb.fw : nb.fs;
        const move = diff * f;
        if (move > 0) {                                      // b -> nb
          if (nb[other] > PIPE_EPS) continue;                // nb accepteert res niet
          b[res] -= move; nb[res] = Math.min(PIPE_FLUID_CAP, nb[res] + move);
          flow[d] += move; nflow[opp] -= move;               // netto-uitstroom bijhouden
        } else {                                            // nb -> b
          if (b[other] > PIPE_EPS) continue;                 // b accepteert res niet
          const amt = -move; nb[res] -= amt; b[res] = Math.min(PIPE_FLUID_CAP, b[res] + amt);
          nflow[opp] += amt; flow[d] -= amt;
        }
      }
    }
  }

  // 3) afnemer: boiler trekt water uit elke aangesloten waterpijp, generator
  // stoom uit elke aangesloten stoompijp — de poort is waar de buis zit.
  for (const b of buildings.values()) {
    if (b.type === 'boiler') {
      if (b.water >= BOILER_WATER_CAP) continue;
      for (const { pipe, d } of machinePipePorts(b)) {
        if (pipe.steam > PIPE_EPS) continue;               // stoompijp: water mag er niet uit
        const pull = Math.min(PIPE_TO_MACHINE * dt, pipe.water, BOILER_WATER_CAP - b.water);
        if (pull <= 0) continue;
        pipe.water -= pull; b.water += pull;
        pipe.fw[d] += pull; // uitstroom uit de pijp (naar de machine: kant d)
        bupdate(b);
      }
    } else if (b.type === 'generator') {
      if (b.steam >= GEN_STEAM_CAP) continue;
      for (const { pipe, d } of machinePipePorts(b)) {
        if (pipe.water > PIPE_EPS) continue;               // waterpijp: stoom mag er niet uit
        const pull = Math.min(PIPE_TO_MACHINE * dt, pipe.steam, GEN_STEAM_CAP - b.steam);
        if (pull <= 0) continue;
        pipe.steam -= pull; b.steam += pull;
        pipe.fs[d] += pull;
        bupdate(b);
      }
    }
  }

  // 4) per-tick stroom -> gladde dominante stroomrichting per vloeistof.
  // fw[d]/fs[d] is de netto-uitstroom NAAR richting d (positief) / instroom
  // VANUITS richting d (negatief). De stroomrichting per AS = uitstroom min
  // instroom (oost = arr[0] - arr[2], zuid = arr[1] - arr[3]); het teken van
  // de dominante as geeft de richting — ook een dead-end met alleen instroom
  // wijst zo in de stroomrichting (van de bron af, naar de machine).
  for (const b of buildings.values()) {
    if (b.type !== 'pipe' || !b.fw) continue;
    for (let d = 0; d < 4; d++) {
      b.sw[d] = b.sw[d] * 0.85 + b.fw[d] * 0.15;
      b.ss[d] = b.ss[d] * 0.85 + b.fs[d] * 0.15;
    }
    const dom = (arr) => {
      // Stroomrichting per AS met teken (robuster dan abs-maximum). Een doorstroom-
      // pijp heeft gelijke instroom (in vanuit west, negatief op 2) én uitstroom
      // (uit naar oost, positief op 0): abs-max is dan ruis en kon west (2) kiezen.
      // h = uit-oost − in-west = arr[0] − arr[2] > 0 betekent dus stroom naar het
      // oost; het teken van de dominante as geeft de richting.
      const h = arr[0] - arr[2];   // >0 oost, <0 west
      const v = arr[1] - arr[3];   // >0 zuid, <0 noord
      const TH = 0.004;
      if (Math.abs(h) >= Math.abs(v) && Math.abs(h) > TH) return h > 0 ? 0 : 2;
      if (Math.abs(v) > TH) return v > 0 ? 1 : 3;
      return -1;
    };
    if (b.water > PIPE_EPS) { const w = dom(b.sw); if (w >= 0) b.fwd = w; } else b.fwd = -1;
    if (b.steam > PIPE_EPS) { const s = dom(b.ss); if (s >= 0) b.fsd = s; } else b.fsd = -1;
  }

  // per-tick tellers leegmaken voor de volgende tick
  for (const b of buildings.values()) {
    if (b.type === 'pipe' && b.fw) { b.fw.fill(0); b.fs.fill(0); }
  }
}

function tickBelts(dt) {
  for (const b of buildings.values()) {
    if (b.type !== 'belt') continue;
    const [dx, dy] = DIRS[b.rot];

    // pick up grond-items op deze tegel (bij de ingang van de band)
    // alleen als de ingang nog vrij is, zodat er geen stapeling ontstaat
    if (!b.items.some(it2 => it2.u < 0.4)) {
      const ex = b.x + 0.5 - dx * 0.5;
      const ey = b.y + 0.5 - dy * 0.5;
      let best = null, bestD = Infinity;
      for (const item of droppedItems.values()) {
        if (Math.floor(item.x) !== b.x || Math.floor(item.y) !== b.y) continue;
        const d2 = (item.x - ex) ** 2 + (item.y - ey) ** 2;
        if (d2 < bestD) { bestD = d2; best = item; }
      }
      if (best) {
        droppedItems.delete(best.id);
        broadcast({ t: 'pickup', id: best.id });
        b.items.push({ id: best.id, res: best.res, n: best.n, u: 0, x: ex, y: ey });
      }
    }

    const step = BELT_SPEED * dt;
    // van vóór naar achter verwerken: het voorste item bepaalt of het item erachter mag doorgaan
    const ordered = b.items.slice().sort((p, q) => q.u - p.u);
    for (let k = 0; k < ordered.length; k++) {
      const it = ordered[k];
      // begrenzen door het item ervoor (min. BELT_GAP afstand) en door het einde (u=1)
      let maxU = 1;
      if (k > 0) maxU = Math.min(1, ordered[k - 1].u - BELT_GAP);
      if (maxU > it.u) it.u = Math.min(it.u + step, maxU);
      it.x = b.x + 0.5 + dx * (it.u - 0.5);
      it.y = b.y + 0.5 + dy * (it.u - 0.5);
      if (it.u < 1) continue;

      // item heeft het einde van de band bereikt
      const nx = b.x + dx, ny = b.y + dy;
      const nb = buildingOnTile(nx, ny);
      const headOn = nb && nb.type === 'belt' && DIRS[nb.rot][0] === -dx && DIRS[nb.rot][1] === -dy;
      const remove = () => b.items.splice(b.items.indexOf(it), 1);
      const wait = () => { it.u = 1; it.x = b.x + 0.5 + dx * 0.5; it.y = b.y + 0.5 + dy * 0.5; }; // band vol -> op het einde blijven staan (valt NIET af)

      // volgende loopband (niet frontaal tegemoet): alleen overdragen als de insteek-zone vrij is, anders op het einde wachten
      if (nb && nb.type === 'belt' && !headOn) {
        if (nb.items.some(x => x.u < 0.5)) { wait(); }
        else {
          const [ndx, ndy] = DIRS[nb.rot];
          remove();
          nb.items.push({ id: it.id, res: it.res, n: it.n, u: 0, x: nx + 0.5 - ndx * 0.5, y: ny + 0.5 - ndy * 0.5 });
        }
        continue;
      }
      // oven: kool -> brandstof, erts -> ore-slot; niet consumeerbaar -> op het einde blijven staan
      if (nb && nb.type === 'oven') {
        if (it.res === OVEN_FUEL) { nb.fuel += it.n; bupdate(nb); remove(); }
        else if (SMELT[it.res] && (!nb.ore || nb.ore.id === it.res)) { if (!nb.ore) nb.ore = { id: it.res, n: 0 }; nb.ore.n += it.n; bupdate(nb); remove(); }
        else wait();
        continue;
      }
      // miner: interne buffer; geen ruimte (ander type of vol) -> op het einde blijven staan
      if (nb && nb.type === 'miner') {
        if (nb.store && nb.store.id !== it.res) wait();
        else if (MINER_CAP - (nb.store ? nb.store.n : 0) > 0) { if (!nb.store) nb.store = { id: it.res, n: 0 }; nb.store.n += it.n; bupdate(nb); remove(); }
        else wait(); // vol
        continue;
      }
      // kist: ruimte voor dit type, anders op het einde blijven staan
      if (nb && nb.type === 'chest') {
        const space = freeCapacity({ slots: nb.storage }, it.res);
        if (space > 0) { addItem({ slots: nb.storage }, it.res, it.n); bupdate(nb); remove(); }
        else wait(); // vol
        continue;
      }
      // autocrafter: materiaal in het bijpassende in-slot, anders op het einde blijven staan
      if (nb && nb.type === 'autocrafter') {
        const s = nb.inputs.find(s2 => s2.id === it.res);
        if (s && STACK_MAX - s.n > 0) { const move = Math.min(STACK_MAX - s.n, it.n); s.n += move; bupdate(nb); remove(); }
        else wait(); // geen slot voor dit type of vol
        continue;
      }
      // niks aan het einde (gras/water/leeg) -> item blijft op de band staan, valt niet af
      wait();
    }
  }
}

// ---------------------------------------------------------------- tick
function tick() {
  const dt = TICK_MS / 1000;
  for (const p of players.values()) {
    // --- beweging
    let dx = p.mx, dy = p.my;
    if (dx !== 0 && dy !== 0) { dx *= 0.7071; dy *= 0.7071; }
    const nx = p.x + dx * PLAYER_SPEED * dt;
    const ny = p.y + dy * PLAYER_SPEED * dt;
    // bots in water / buiten de map
    if (!isWater(Math.floor(nx), Math.floor(p.y))) p.x = clamp(nx, 0.5, MAP_W - 0.5);
    if (!isWater(Math.floor(p.x), Math.floor(ny))) p.y = clamp(ny, 0.5, MAP_H - 0.5);

    // --- mijnen (een aaneengesloten ertsveld is één geheel)
    const mt = p.mineTarget;
    const pid = p.minePatch;
    if (mt && pid != null && pid >= 0) {
      const patch = patches[pid];
      if (patchTotal[pid] <= 0 || !patchInRange(p, pid)) {
        p.mineTarget = null; p.minePatch = null; p.mineProgress = 0; p.mining = false;
      } else {
        p.mining = true;
        p.mineProgress += MINE_SPEED * dt;
        let mined = 0;
        while (p.mineProgress >= 1 && patchTotal[pid] > 0) {
          p.mineProgress -= 1;
          patchTotal[pid] -= 1;
          addItem(p.inv, patch.res, 1);
          mined++;
        }
        if (mined > 0) {
          const frac = patchTotal[pid] / patch.max;
          for (const ti of patch.idxs) amount[ti] = frac; // init-state houdt actueel
          sendInv(p);
          if (patchTotal[pid] <= 0) {
            for (const ti of patch.idxs) { tiles[ti] = 0; amount[ti] = 0; }
            broadcast({ t: 'mined', x: mt.x, y: mt.y, res: patch.res, by: p.id, patch: pid, left: 0, max: patch.max, cleared: true });
            p.mineTarget = null; p.minePatch = null;
          } else {
            broadcast({ t: 'mined', x: mt.x, y: mt.y, res: patch.res, by: p.id, patch: pid, left: patchTotal[pid], max: patch.max, cleared: false });
          }
        }
      }
    }
  }

  // --- crafting queue (per speler, 1 item per CRAFT_TIME ms)
  for (const p of players.values()) {
    if (p.craftQueue.length === 0) continue;
    p.craftProg += TICK_MS;
    if (p.craftProg >= CRAFT_TIME) {
      p.craftProg -= CRAFT_TIME;   // anders lopen resterende items per tick weg (bug)
      const r = CRAFT[p.craftQueue.shift()];
      let ok = true;
      for (const [id, n] of Object.entries(r.inputs)) {
        if (countItem(p, id) < n) { ok = false; break; }
      }
      if (ok) {
        for (const [id, n] of Object.entries(r.inputs)) removeItem(p, id, n);
        addItem(p.inv, r.output.id, r.output.n);
        sendInv(p);
      } else {
        send(p, { t: 'perr', msg: 'craft-queue: te weinig materialen, item overgeslagen' });
      }
      if (p.craftQueue.length === 0) p.craftProg = 0;
      send(p, { t: 'cqueue', counts: queueCounts(p) }); // badge updaten (ook naar 0)
    }
  }

  // --- machines
  tickPower(dt); // eerst energie verbruiken, daarna machine-ticks (die checken b.powered)
  for (const b of buildings.values()) {
    if (b.type === 'miner') tickMiner(b, dt);
    else if (b.type === 'inserter') tickInserter(b, dt);
    else if (b.type === 'oven') tickOven(b, dt);
    else if (b.type === 'autocrafter') tickAutocrafter(b, dt);
  }
  // elektriciteitsketen: pomp -> pijpen -> boiler -> generator -> net
  for (const b of buildings.values()) if (b.type === 'pump') tickPump(b, dt);
  tickBelts(dt);
  tickPipes(dt);
  for (const b of buildings.values()) if (b.type === 'boiler') tickBoiler(b, dt);
  for (const b of buildings.values()) if (b.type === 'generator') {
    tickGenerator(b, dt);
    const f = Math.floor(b.steam);
    if (b._fsteam !== f) { b._fsteam = f; bupdate(b); } // gehele-integer-verandering -> sync
  }
  // net-status (energie in de pool) elke 2x per sec — ook wanneer er GEEN
  // netten meer zijn, zodat de client een opgebroken net mag vergeten
  const nowNets = Date.now();
  if (nowNets - lastNetSync >= 500) {
    lastNetSync = nowNets;
    const out = {};
    for (const [id, n] of nets) out[id] = Math.floor(n.energy);
    broadcast({ t: 'nets', nets: out });
  }

  // posities naar iedereen
  const list = [...players.values()].map((p) => ({
    id: p.id, x: p.x, y: p.y, name: p.name,
    mining: p.mining, mt: p.mineTarget,
    craft: p.craftQueue.length
      ? { id: p.craftQueue[0], n: p.craftQueue.length, prog: p.craftProg / CRAFT_TIME }
      : 0,
  }));
  const s = JSON.stringify({ t: 'pos', players: list });
  for (const p of players.values()) {
    if (p.ws && p.ws.readyState === 1) p.ws.send(s);
  }

  // positie van items op loopbanden + inhoud-toestand van pijpen (voor animatie)
  // altijd versturen zodat de client de pijp-animatie correct start/stopt
  const pipeState = {};
  for (const b of buildings.values()) if (b.type === 'pipe') {
    pipeState[b.id] = { w: b.water > 1e-6, s: b.steam > 1e-6, wd: b.fwd, sd: b.fsd };
  }
  const bs = JSON.stringify({ t: 'belts', items: collectBeltItems(), pipes: pipeState });
  for (const p of players.values()) {
    if (p.ws && p.ws.readyState === 1) p.ws.send(bs);
  }
}

// driftvrije tick-loop: setInterval drijft per tick uit met de duur van
// tick() zelf (→ effectief <20 TPS en spelers lopen te traag). Hier haken
// we op een vast 50ms-rooster: de volgende tick wordt zo gepland dat de
// rooster-tijd behouden blijft.
(function loop() {
  const t0 = Date.now();
  tick();
  const grid = t0 - (t0 % TICK_MS);      // dit roostermoment
  const next = grid + TICK_MS - Date.now(); // restante tijd tot volgend moment
  setTimeout(loop, Math.max(0, next));
})();

server.listen(PORT, () => {
  console.log(`Fabriek.io draait op http://localhost:${PORT} (wereldzaad ${SEED}, ${MAP_W}x${MAP_H})`);
});
