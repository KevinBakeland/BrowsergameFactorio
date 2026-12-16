'use strict';

// Fabriek.io — multiplayer-server (fase 2: wereld, mijnen, machines)
// Geen frameworks nodig naast express + ws. De game-state leeft hier;
// clients sturen input, de server integrateert beweging, mijnwerk en
// machines (dus geen cheats, iedereen sieht identieke wereld).

const path = require('path');
const express = require('express');
const http = require('http');
const { WebSocketServer } = require('ws');
const { generateWorld, blocksTravel, RES, T } = require('./world');
const BeltPath = require('../client/belt-paths');
const Industry = require('../client/industry');
const FluidIndustry = require('./fluid-industry');
const { buildGamePrompt, gameHelp } = require('./game-help');
const { createGameTools, loadGameDocs } = require('./game-help-tools');
const { SCIENCE, TECHNOLOGIES, REQUIRED_TECH, Research } = require('./research');

const PORT = process.env.PORT || 3000;
const SEED = process.env.WORLD_SEED ? Number(process.env.WORLD_SEED) : 1337;

const TICK_MS = 50;              // 20 updates per seconde
const PLAYER_SPEED = 5.2;        // tegels per seconde (verhoogd: map is 2x zo groot)
const MINE_SPEED = 1.4;          // ertseenheden per seconde
const MINE_RANGE = 2;            // max afstand tot het midden van een grondstoftegel
const PICKUP_RANGE = 1.9;        // max afstand om een voorwerp op te rapen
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
const AC_OUT_CAP = 100;          // max items in het autocrafter-outputslot
// --- elektriciteit (geakkoord plan 2026-11-18)
const PUMP_RATE = 5;             // water/sec die de waterpomp in de pijp duwt
const BOILER_WATER_CAP = 100;    // waterbuffer in de boiler (via pijpen)
const { boilerCycleMs, steamPerCycle, boilerSteamCapacity, energyPerSteam, generatorPower } = Industry.steamPower;
const GEN_STEAM_CAP = 20;        // stoombuffer in de stoomgenerator
const NET_POOL_CAP = 1000;       // max energie per net
const POWER_DRAIN = { miner: 1, inserter: 1, autocrafter: 1, lab: 1, inserter_long: 1.5, inserter_fast: 2,
  ...Object.fromEntries(Object.entries(Industry.buildings).filter(([, def]) => def.power).map(([id, def]) => [id, def.power])),
};
const POWER_CONSUMERS = new Set(Object.keys(POWER_DRAIN));
const PIPE_FLUID_CAP = 100;      // max water EN stoom per pijptegel (continue model)
const PIPE_DIFFUSION = 6.0;      // diffusie: vloeistof stroomt rijk->arm door het net
const PIPE_TO_MACHINE = 60;      // water/stoom per sec pomp->pijp, pijp->boiler/generator
const PIPE_EPS = 0.1;            // onder deze waarde is een pijp 'vrij' voor de andere vloeistof
const SMELT = {
  copper: { output: 'copper_ingot', n: 1, ms: OVEN_CYCLE },
  iron: { output: 'iron_ingot', n: 1, ms: OVEN_CYCLE },
  stone: { output: 'stone_brick', n: 2, ms: 3200 },
  iron_ingot: { output: 'steel_plate', n: 5, ms: 16000 },
};
const OVEN_TYPES = new Set(['oven', 'steel_furnace']);
const MINERS = new Set(['miner', 'burner_miner']);
const BURNERS = new Set(['burner_miner', 'burner_inserter']);
const BURNER_CHARGES = { coal: 10, wood: 5 };
const INSERTERS = { burner_inserter: { reach: 1, hold: INSERTER_HOLD }, inserter: { reach: 1, hold: INSERTER_HOLD }, inserter_long: { reach: 2, hold: 350 }, inserter_fast: { reach: 1, hold: 200 }, inserter_stack: { reach: 1, hold: 180, capacity: 4 } };
const ASSEMBLERS = new Set(['autocrafter', 'assembler2']);
const FUEL_COST = { coal: 1, wood: 2 };
const FUEL_SLOT = { oven: 1, steel_furnace: 1, boiler: 0, car: 0, burner_miner: 1, burner_inserter: 0 };
// hand-crafting (direct, zonder machine): materialen uit je inventaris -> resultaat.
// Data-gedreven: meer recepten = één regel hieronder.
const CRAFT_TIME = 1000;      // ms per craft-item
const CRAFT_QUEUE_MAX = 50;  // max items per craft-queue
// Ingrediënten en aantallen voor de overeenkomstige gebouwen uit de Factorio-basisgame.
const BUILD_RECIPES = {
  burner_miner: { inputs: { oven: 1, gear: 3, iron_ingot: 3 }, n: 1 },
  burner_inserter: { inputs: { gear: 1, iron_ingot: 1 }, n: 1 },
  miner:       { inputs: { basic_chip: 3, gear: 5, iron_ingot: 10 }, n: 1 },
  chest:       { inputs: { wood: 2 }, n: 1 },
  inserter:    { inputs: { basic_chip: 1, gear: 1, iron_ingot: 1 }, n: 1 },
  belt:        { inputs: { iron_ingot: 1, gear: 1 }, n: 2 },
  oven:        { inputs: { stone: 5 }, n: 1 },
  autocrafter: { inputs: { basic_chip: 3, gear: 5, iron_ingot: 9 }, n: 1 },
  pump:        { inputs: { pipe: 3, gear: 2 }, n: 1 },
  pipe:        { inputs: { iron_ingot: 1 }, n: 1 },
  boiler:      { inputs: { oven: 1, pipe: 4 }, n: 1 },
  generator:   { inputs: { gear: 8, pipe: 5, iron_ingot: 10 }, n: 1 },
  pole:        { inputs: { wood: 1, copper_wire: 2 }, n: 2 },
  lab:         { inputs: { basic_chip: 10, gear: 10, belt: 4 }, n: 1, ms: 2000 },
  inserter_long: { inputs: { gear: 1, iron_ingot: 1, inserter: 1 }, n: 1, ms: 500 },
  inserter_fast: { inputs: { basic_chip: 2, iron_ingot: 2, inserter: 1 }, n: 1, ms: 500 },
  underground: { inputs: { iron_ingot: 10, belt: 5 }, n: 2, ms: 1000 },
  splitter:    { inputs: { basic_chip: 5, iron_ingot: 5, belt: 4 }, n: 1, ms: 1000 },
  steel_furnace: { inputs: { steel_plate: 6, stone_brick: 10 }, n: 1, ms: 3000 },
  ...Industry.buildings,
};
const CRAFT = {
  copper_wire: { inputs: { copper_ingot: 1 }, output: { id: 'copper_wire', n: 1 } },
  basic_chip:  { inputs: { iron_ingot: 1, copper_wire: 1 }, output: { id: 'basic_chip', n: 1 } },
  gear:        { inputs: { iron_ingot: 1 }, output: { id: 'gear', n: 2 } },
  science_red: { inputs: { copper_ingot: 1, gear: 1 }, output: { id: 'science_red', n: 1 }, ms: 5000 },
  science_green: { inputs: { inserter: 1, belt: 1 }, output: { id: 'science_green', n: 1 }, ms: 6000 },
  ...Industry.components,
  ...Object.fromEntries(Object.entries(BUILD_RECIPES).map(([id, { inputs, n = 1, ms }]) => [id, { inputs, output: { id, n }, ms }])),
};
const ITEM_NAMES = {
  coal: 'kolen', iron: 'ijzererts', copper: 'kopererts', stone: 'steen', wood: 'hout',
  copper_ingot: 'koperen staaf', iron_ingot: 'ijzeren staaf', copper_wire: 'koperdraad',
  basic_chip: 'basic chip', gear: 'tandwiel',
  water: 'water', steam: 'stoom',
  science_red: 'rode science', science_green: 'groene science', stone_brick: 'baksteen', steel_plate: 'stalen plaat',
  lab: 'onderzoekslab', inserter_long: 'long-handed inserter', inserter_fast: 'fast inserter',
  underground: 'underground belt', splitter: 'splitter', steel_furnace: 'steel furnace',
  ...Industry.names,
  ...Object.fromEntries(Object.entries(Industry.buildings).map(([id, { name }]) => [id, name])),
  burner_miner: 'Burner miner', burner_inserter: 'Burner inserter',
  miner: 'miner', chest: 'kist', inserter: 'inserter', belt: 'loopband', oven: 'oven', autocrafter: 'autocrafter',
  pump: 'waterpomp', pipe: 'pijp', boiler: 'boiler', generator: 'stoomgenerator', pole: 'stroompaal',
};
const itemName = (id) => ITEM_NAMES[id] || id;
const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]]; // rot 0=rechts, 1=omlaag, 2=links, 3=omhoog

function createGame({ tutorial = false } = {}) {
  const world = generateWorld(tutorial ? 1337 : SEED);
  const { w: MAP_W, h: MAP_H, tiles, amount, spawn, patchOf, patches, oil, rockLoot, vegetation } = world;
  const research = new Research();
  const patchTotal = patches.map((p) => p.total); // overgebleven eenheden per veld
  const tileAt = (x, y) => (x >= 0 && y >= 0 && x < MAP_W && y < MAP_H) ? tiles[y * MAP_W + x] : -1;
  const isWater = (x, y) => tileAt(x, y) === WATER;

  // ---------------------------------------------------------------- state
  let nextId = 1;
  const players = new Map(); // id -> player
  const playerColors = ['#efa456', '#5ed4b0', '#80a9f5', '#d999ec', '#e4d06b', '#ef827f', '#a8d574', '#63d2ed', '#f093c5', '#e4dfd4'];
  const droppedItems = new Map(); // id -> {id,res,n,x,y} (items op de grond)
  let nextItemId = 1;

  // --- machine-state
  const buildings = new Map(); // "x,y" -> building
  const bById = new Map();     // id -> building
  let nextBldId = 1;

  // --- stroomnetten: palen binnen elkaars kabelbereik vormen één net
  const nets = new Map();
  let nextNetId = 1;
  let lastNetSync = 0;

  // (Her)bereken stroomnetten: welke palen vormen één net en welke generators
  // staan in de aura van een paal. Let op: energie in de pool reset bij verandering.
  function rebuildNets() {
    nets.clear();
    nextNetId = 1;
    const poles = [...buildings.values()].filter((b) => Industry.poles[b.type]);
    const centers = new Map(poles.map((pole) => [pole, fpCenter(pole)]));
    for (const pole of poles) pole.net = null;
    for (const pole of poles) {
      if (pole.net) continue;
      const netId = nextNetId++;
      const stack = [pole];
      pole.net = netId;
      while (stack.length) {
        const cur = stack.pop();
        const [x, y] = centers.get(cur);
        for (const nb of poles) {
          if (nb.net) continue;
          const [nx, ny] = centers.get(nb);
          const reach = Math.min(Industry.poles[cur.type].reach, Industry.poles[nb.type].reach);
          if (Math.hypot(nx - x, ny - y) <= reach) { nb.net = netId; stack.push(nb); }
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
        const [px, py] = centers.get(pole);
        if (Math.max(Math.abs(mcx - px), Math.abs(mcy - py)) <= Industry.poles[pole.type].coverage) {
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
    const usedColors = new Set([...players.values()].map((player) => player.color));
    let color = playerColors.find((candidate) => !usedColors.has(candidate));
    for (let i = 0; !color; i++) {
      const hue = (i * 137.508 + 15) % 360;
      const candidate = `hsl(${hue}, 72%, ${i % 2 ? 68 : 54}%)`;
      if (!usedColors.has(candidate)) color = candidate;
    }
    const p = {
      id,
      name: String(name || `Speler${id}`).slice(0, 20),
      color,
      x: spawn.x + 0.25 + Math.random() * 0.5,
      y: spawn.y + 0.25 + Math.random() * 0.5,
      mx: 0, my: 0,          // inrichting uit input
      mineTarget: null,     // {x,y} de geklikte tegel
      minePatch: null,      // id van het ertsveld dat gemined wordt
      mineProgress: 0,
      inv: { slots: new Array(research.completed.has('toolbelt') ? INV_SLOTS + 10 : INV_SLOTS).fill(null), cursor: null },
      mining: false,
      cheat: false,
      car: null,
      craftQueue: [],   // rij van recept-ids (front = bezig)
      craftProg: 0,     // ms in het huidige item
      ws,
    };
    if (tutorial) {
      p.x = 48.5;
      p.y = 24.5;
    } else {
      for (const item of ['burner_miner', 'oven', 'burner_inserter']) addItem(p.inv, item, 1);
    }
    players.set(id, p);
    return p;
  }

  function playerBrief(p) {
    return { id: p.id, name: p.name, color: p.color, x: p.x, y: p.y, mining: !!p.mineTarget, car: p.car, inv: p.inv };
  }

  // ---------------------------------------------------------------- machines
  function bkey(x, y) { return x + ',' + y; }

  function footprint(type, x, y, rot = 0) {
    if (Industry.beltKind(type) === 'splitter') return [[x, y], [x + rot % 2, y + 1 - rot % 2]];
    const size = Industry.buildings[type]?.size ?? (type === 'lab' ? 3 : (MINERS.has(type) || ['autocrafter', 'boiler', 'steel_furnace'].includes(type) ? 2 : 1));
    if (size > 1) {
      const fp = [];
      for (let dy = 0; dy < size; dy++) for (let dx = 0; dx < size; dx++) fp.push([x + dx, y + dy]);
      return fp;
    }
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
      const code = tileAt(fx, fy);
      const pid = code >= T.COAL && code <= T.STONE ? patchOf[fy * MAP_W + fx] : -1;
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
      if (tileAt(fx, fy) === T.OIL && type !== 'pumpjack') return { ok: false, msg: 'dit is een oliebron voor de pumpjack' };
      const code = tileAt(fx, fy);
      if (code === T.TREE) return { ok: false, msg: 'kap eerst de boom' };
      if (code === T.ROCK) return { ok: false, msg: 'breek eerst het rotsblok' };
      if (code === T.CLIFF) return { ok: false, msg: 'je kunt niet op een klif bouwen' };
      if (buildingOnTile(fx, fy)) return { ok: false, msg: 'al bebouwd' };
      for (const q of players.values()) {
        if (Math.floor(q.x) === fx && Math.floor(q.y) === fy) return { ok: false, msg: 'er staat een speler' };
      }
    }
    if (type === 'pumpjack' && tileAt(x + 1, y + 1) !== T.OIL) return { ok: false, msg: 'centreer de pumpjack op een oliebron' };
    if (MINERS.has(type) && bestPatchFor(footprint(type, x, y)) < 0) {
      return { ok: false, msg: 'een miner moet op erts staan' };
    }
    return { ok: true };
  }

  function makeBuilding(type, x, y, rot) {
    const b = { id: nextBldId++, type, x, y, rot };
    if (type === 'car') Object.assign(b, { vx: x + .5, vy: y + .5, heading: rot * Math.PI / 2, fuel: 0, fuelId: null, burn: 0, driver: null });
    if (type === 'chest') b.storage = new Array(CHEST_SLOTS).fill(null);
    if (MINERS.has(type)) { b.store = null; b.patch = -1; b.progress = 0; }
    if (MINERS.has(type) || OVEN_TYPES.has(type) || ASSEMBLERS.has(type)) b.active = false;
    if (INSERTERS[type]) { b.cool = 0; b.buf = null; }
    if (BURNERS.has(type)) { b.fuel = 0; b.fuelId = null; b.charge = 0; }
    const beltKind = Industry.beltKind(type);
    if (beltKind === 'belt' || beltKind === 'underground') b.items = [];
    if (beltKind === 'underground') b.exit = false;
    if (beltKind === 'splitter') {
      b.lanes = footprint(type, x, y, rot).map(([lx, ly]) => ({ x: lx, y: ly, rot, items: [] }));
      b.nextLane = 0;
    }
    if (type === 'lab') b.science = SCIENCE.map((id) => ({ id, n: 0, charge: 0 }));
    if (OVEN_TYPES.has(type)) { b.fuel = 0; b.fuelId = null; b.ore = null; b.out = null; b.progress = 0; }
    if (FluidIndustry.types.has(type)) FluidIndustry.initialize(b);
    if (type === 'pumpjack') b.oilRate = oil[(y + 1) * MAP_W + x + 1] || 0;
    if (ASSEMBLERS.has(type)) { b.recipe = null; b.inputs = []; b.out = null; b.progress = 0; }
    if (type === 'pump') b.flow = 0;                     // tijdsaccu (2 water/s)
    if (type === 'pipe') {
      b.oilFlow = {};
      b.water = 0; b.steam = 0;                           // continue vloeistof (omnidirectioneel)
      b.fw = [0, 0, 0, 0]; b.fs = [0, 0, 0, 0];           // per-tick netto uitstroom per richting
      b.sw = [0, 0, 0, 0]; b.ss = [0, 0, 0, 0];           // gladde (EMA) uitstroom per richting
      b.fwd = -1; b.fsd = -1;                             // dominante stroomrichting (water/stoom)
    }
    if (type === 'boiler') { b.fuel = 0; b.fuelId = null; b.water = 0; b.out = null; b.progress = 0; }
    if (type === 'generator') { b.steam = 0; b.net = null; b._fsteam = -1; }
    if (Industry.poles[type] || POWER_CONSUMERS.has(type)) b.net = null;
    buildings.set(bkey(x, y), b);
    bById.set(b.id, b);
    return b;
  }

  // De tutorial gebruikt altijd wereldzaad 1337. De stroomopstelling volgt de
  // bestaande elektriciteitstest, met ruimte om zelf de stroompaal te plaatsen.
  const lesson = tutorial ? setupTutorial() : null;

  function setupTutorial() {
    const fixtures = new Set();
    function fixture(type, x, y, rot = 0) {
      const validation = canPlace(type, x, y, rot);
      if (!validation.ok) throw new Error(`Tutorial: ${type} op ${x},${y}: ${validation.msg}`);
      const building = makeBuilding(type, x, y, rot);
      fixtures.add(building.id);
      return building;
    }
    function chest(x, y, items) {
      const building = fixture('chest', x, y);
      items.forEach(([id, n], slot) => { building.storage[slot] = { id, n }; });
    }
    chest(26, 104, [['iron_ingot', 4]]);
    chest(174, 128, [['iron', 6], ['coal', 6]]);
    const oven = fixture('oven', 175, 129);
    fixture('pump', 116, 66, 2);
    fixture('pipe', 117, 66);
    fixture('pipe', 118, 66);
    const boiler = fixture('boiler', 119, 66, 2);
    fixture('pipe', 121, 66);
    fixture('pipe', 122, 66);
    const generator = fixture('generator', 123, 66);
    chest(117, 69, [['coal', 30]]);
    chest(124, 69, [['pole', 6], ['miner', 1]]);

    // Noordelijke voorbeeldfabriek: eigen stroomnet en een koperproductielijn.
    fixture('pump', 117, 10, 2);
    fixture('pipe', 118, 10);
    fixture('pipe', 119, 10);
    const demoBoiler = fixture('boiler', 120, 10, 2);
    fixture('pipe', 122, 10);
    fixture('pipe', 123, 10);
    fixture('generator', 124, 10);
    for (const [x, y] of [[127, 12], [134, 15], [142, 16], [146, 17]]) fixture('pole_medium', x, y);

    const miner = fixture('miner', 135, 14);
    miner.patch = bestPatchFor(footprint(miner.type, miner.x, miner.y, miner.rot));
    fixture('inserter', 137, 15, 2);
    fixture('belt', 138, 15);
    fixture('belt', 139, 15);
    const demoOven = fixture('oven', 140, 15);
    fixture('inserter', 141, 15, 2);
    chest(142, 15, []);
    fixture('inserter', 143, 15, 2);
    const assembler = fixture('autocrafter', 144, 15);
    assembler.recipe = 'copper_wire';
    assembler.inputs = [{ id: 'copper_ingot', n: 0 }];
    const outputArm = fixture('burner_inserter', 146, 15, 2);
    chest(147, 15, []);
    rebuildWaterNets();
    rebuildNets();

    return {
      fixtures, oven, boiler, generator, demoBoiler, demoOven, outputArm, step: 0, complete: false, craftedGear: false,
      destinations: [[25.5, 104.5], [175.5, 128.5], [119.5, 68.5], [125.5, 68.5], [139.5, 17.5]],
    };
  }

  function tickTutorial(player) {
    if (!player || lesson.step >= 5 || lesson.complete) return;
    const complete = [
      () => countItem(player, 'coal') >= 1,
      () => lesson.craftedGear,
      () => lesson.oven.out?.id === 'iron_ingot',
      () => lesson.generator.steam >= 1,
      () => nets.get(lesson.generator.net)?.energy >= 1,
    ][lesson.step];
    if (!complete()) return;
    lesson.complete = true;
    send(player, { t: 'tutorial', step: lesson.step, complete: true });
  }

  function advanceTutorial(player, step) {
    if (!lesson?.complete || step !== lesson.step) return;
    const destination = lesson.destinations[lesson.step];
    lesson.step++;
    lesson.complete = false;
    if (lesson.step === 5) {
      for (const machine of [lesson.demoBoiler, lesson.demoOven, lesson.outputArm]) {
        if (!machine.fuel) addFuel(machine, 'coal', STACK_MAX);
        bupdate(machine);
      }
    }
    if (destination) {
      if (player.car) toggleCar(player);
      [player.x, player.y] = destination;
      player.mx = player.my = 0;
      player.mineTarget = player.minePatch = null;
      player.mineProgress = 0;
      player.mining = false;
      if (step < 3) {
        player.inv.slots.fill(null);
        player.inv.cursor = null;
        player.craftQueue.length = 0;
        player.craftProg = 0;
        sendInv(player);
        send(player, { t: 'cqueue', counts: {} });
      }
    }
    send(player, { t: 'tutorial', step: lesson.step, destination });
  }

  function bupdate(b) {
    const m = { t: 'bupdate', id: b.id };
    if (b.type === 'car') m.car = carState(b);
    if (b.type === 'chest') m.storage = b.storage;
    if (MINERS.has(b.type)) m.store = b.store;
    if (INSERTERS[b.type]) m.buf = b.buf;
    if (BURNERS.has(b.type)) m.burner = { fuel: b.fuel, fuelId: b.fuelId, charge: b.charge };
    if (OVEN_TYPES.has(b.type)) m.oven = { fuel: b.fuel, fuelId: b.fuelId, ore: b.ore, out: b.out };
    if (b.type === 'lab') m.science = b.science;
    if (FluidIndustry.types.has(b.type)) m.industry = FluidIndustry.state(b);
    if (ASSEMBLERS.has(b.type)) m.ac = { prog: b.progress, recipe: b.recipe, inputs: b.inputs, out: b.out };
    if (b.type === 'boiler') m.boiler = { fuel: b.fuel, fuelId: b.fuelId, water: Math.floor(b.water), out: b.out, prog: b.progress }; // vloeistofniveaus als gehele getallen (geen komma's in de UI)
    if (b.type === 'generator') m.gen = { steam: Math.floor(b.steam), net: b.net };
    if (POWER_CONSUMERS.has(b.type)) m.net = b.net;
    if (Industry.poles[b.type]) m.pole = { net: b.net };
    broadcast(m);
  }

  function beltLanes(b) {
    if (Industry.beltKind(b.type) === 'splitter') return b.lanes;
    return b.items ? [b] : [];
  }

  function beltLaneAt(b, x, y) {
    if (!b) return null;
    if (Industry.beltKind(b.type) === 'splitter') return b.lanes.find((lane) => lane.x === x && lane.y === y);
    return b.items ? b : null;
  }

  function updateBeltPosition(lane, item, position) {
    BeltPath.point(lane.rot, item.from, item.u, position);
    item.x = lane.x + 0.5 + position.x;
    item.y = lane.y + 0.5 + position.y;
  }

  function beltEntry(belt, from) {
    if (Industry.beltKind(belt.type) !== 'belt') return belt.rot;
    if (from != null) return from;
    const inputs = BeltPath.inputs(belt, buildingOnTile);
    return inputs.includes(belt.rot) ? belt.rot : inputs[0];
  }

  function feedBelt(b, x, y, item, from, tunnel = false) {
    const lane = beltLaneAt(b, x, y);
    if (!lane || lane.items.some((next) => next.u < BELT_GAP)) return false;
    if (Industry.beltKind(b.type) === 'underground' && b.exit !== tunnel) return false;
    if (from != null) {
      if (Industry.beltKind(b.type) === 'belt' ? b.rot === (from + 2) % 4 : b.rot !== from) return false;
    }
    const next = { id: item.id, res: item.res, n: item.n, u: 0, from: beltEntry(b, from) };
    updateBeltPosition(lane, next, {});
    lane.items.push(next);
    return true;
  }

  function tunnelExit(entrance) {
    const [dx, dy] = DIRS[entrance.rot];
    for (let distance = 1; distance <= (entrance.type === 'underground_fast' ? 7 : 5); distance++) {
      const candidate = buildings.get(bkey(entrance.x + dx * distance, entrance.y + dy * distance));
      if (candidate?.type === entrance.type && candidate.rot === entrance.rot) {
        return candidate.exit ? { end: candidate, distance } : null;
      }
    }
    return null;
  }

  function feedSplitterOutput(splitter, item, dx, dy) {
    for (const index of [splitter.nextLane, 1 - splitter.nextLane]) {
      const lane = splitter.lanes[index];
      const x = lane.x + dx, y = lane.y + dy;
      const outgoing = item.n === 1 ? item : { id: nextItemId, res: item.res, n: 1 };
      if (feedBelt(buildingOnTile(x, y), x, y, outgoing, splitter.rot)) {
        if (item.n > 1) nextItemId++;
        splitter.nextLane = 1 - index;
        return true;
      }
    }
    return false;
  }

  function collectBeltItems() {
    const out = [];
    for (const b of buildings.values()) {
      for (const lane of beltLanes(b)) {
        for (const it of lane.items) {
          if (!it.tunnel) {
            const item = { id: it.id, res: it.res, n: it.n, x: it.x, y: it.y };
            if (Industry.beltKind(b.type) === 'belt') { item.bx = b.x; item.by = b.y; item.from = it.from ?? b.rot; }
            out.push(item);
          }
        }
      }
    }
    return out;
  }

  function dropGround(res, n, x, y) {
    const item = {
      id: nextItemId++, res, n,
      x: clamp(x, 0.2, MAP_W - 0.2),
      y: clamp(y, 0.2, MAP_H - 0.2),
    };
    droppedItems.set(item.id, item);
    broadcast({ t: 'drop', item });
  }

  function briefBuilding(b) {
    const o = { id: b.id, type: b.type, x: b.x, y: b.y, rot: b.rot };
    if ('active' in b) o.active = b.active;
    if (b.type === 'car') o.car = carState(b);
    if (b.type === 'chest') o.storage = b.storage;
    if (MINERS.has(b.type)) { o.store = b.store; o.patch = b.patch; }
    if (INSERTERS[b.type]) o.buf = b.buf;
    if (BURNERS.has(b.type)) { o.fuel = b.fuel; o.fuelId = b.fuelId; o.charge = b.charge; }
    if (OVEN_TYPES.has(b.type)) { o.fuel = b.fuel; o.fuelId = b.fuelId; o.ore = b.ore; o.out = b.out; }
    if (b.type === 'lab') o.science = b.science;
    if (FluidIndustry.types.has(b.type)) o.industry = FluidIndustry.state(b);
    if (Industry.beltKind(b.type) === 'underground') o.exit = b.exit;
    if (ASSEMBLERS.has(b.type)) { o.recipe = b.recipe; o.inputs = b.inputs; o.out = b.out; o.progress = b.progress; }
    if (b.type === 'boiler') { o.fuel = b.fuel; o.fuelId = b.fuelId; o.water = b.water; o.out = b.out; o.prog = b.progress; }
    if (b.type === 'generator') { o.steam = Math.floor(b.steam); o.net = b.net; }
    if (POWER_CONSUMERS.has(b.type)) { o.net = b.net; o.powered = Boolean(b.powered); }
    if (Industry.poles[b.type]) o.net = b.net;
    return o;
  }

  // ---------------------------------------------------------------- net

  function send(p, msg) {
    if (p.ws && p.ws.readyState === 1) p.ws.send(JSON.stringify(msg));
  }
  const gameDocs = loadGameDocs();
  const help = gameHelp(buildGamePrompt({
    recipes: CRAFT, technologies: TECHNOLOGIES, smelting: SMELT, processes: Industry.processes, names: ITEM_NAMES,
  }), send, {
    toolsFor: player => createGameTools({
      player, recipes: CRAFT, names: ITEM_NAMES, documents: gameDocs,
      lockedBy: id => TECHNOLOGIES[research.lockedBy(id)]?.name,
    }),
  });

  function broadcast(msg, except) {
    const s = JSON.stringify(msg);
    for (const p of players.values()) {
      if (p !== except && p.ws && p.ws.readyState === 1) p.ws.send(s);
    }
  }

  function connect(ws) {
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
            tutorialStep: lesson?.step,
            tutorialComplete: lesson?.complete,
            cheat: player.cheat,
            recipes: CRAFT,
            technologies: TECHNOLOGIES,
            research: research.state(),
            world: { w: MAP_W, h: MAP_H, spawn, tiles: Array.from(tiles), amount: Array.from(amount), patches, oil, vegetation: Array.from(vegetation) },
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
        case 'tutorialNext': {
          if (p) advanceTutorial(p, msg.step);
          break;
        }
        case 'input': {
          if (!p) return;
          p.mx = clamp(Math.round(msg.mx || 0), -1, 1);
          p.my = clamp(Math.round(msg.my || 0), -1, 1);
          break;
        }
        case 'vehicle': {
          if (p) toggleCar(p);
          break;
        }
        case 'mine': {
          if (!p || p.car) return;
          const x = Math.floor(msg.x), y = Math.floor(msg.y);
          if (x === p.mineTarget?.x && y === p.mineTarget?.y) return;
          const pid = tileAt(x, y) > 1 ? patchOf[y * MAP_W + x] : -1;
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
          const raw = typeof msg.text === 'string' ? msg.text.trim() : '';
          const aiCommand = /^\/ai(?:\s+([\s\S]+))?$/i.exec(raw);
          if (aiCommand) {
            if (aiCommand[1]) void help.ask(p, aiCommand[1]);
            break;
          }
          const text = raw.slice(0, 200);
          if (!text) return;
          if (/^\/\s*cheat$/i.test(text)) {
            p.cheat = !p.cheat;
            send(p, { t: 'cheat', enabled: p.cheat });
            break;
          }
          // zender heeft zijn bericht al lokaal in de chat gezet
          broadcast({ t: 'chat', from: p.name, text }, p);
          break;
        }
        case 'ai': {
          if (p) void help.ask(p, msg.text);
          break;
        }
        case 'grab': {
          if (!p) return;
          grabFrom(p, msg.src || { kind: 'inv' }, Math.floor(msg.slot));
          sendInv(p);
          break;
        }
        case 'rightslot': {
          if (!p) return;
          const target = msg.target || { kind: 'inv' };
          const slot = Math.floor(msg.slot);
          if (p.inv.cursor) dropTo(p, target, slot, true);
          else grabFrom(p, target, slot, true);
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
          if (Industry.liquids[cur.id]) { p.inv.cursor = null; sendInv(p); return; } // vloeistoffen verdampen — ze vallen nooit op de grond
          const a = Math.random() * Math.PI * 2;
          const item = {
            id: nextItemId++, res: cur.id, n: msg.single === true ? 1 : cur.n,
            x: clamp(p.x + Math.cos(a) * 0.4, 0.2, MAP_W - 0.2),
            y: clamp(p.y + Math.sin(a) * 0.4, 0.2, MAP_H - 0.2),
          };
          cur.n -= item.n;
          if (!cur.n) p.inv.cursor = null;
          droppedItems.set(item.id, item);
          sendInv(p);
          broadcast({ t: 'drop', item });
          break;
        }
        case 'pickup': {
          if (!p) return;
          const item = droppedItems.get(msg.id);
          if (!item) return;
          if (Industry.liquids[item.res]) return; // vloeistoffen worden niet opgepakt
          if (Math.hypot(item.x - p.x, item.y - p.y) > PICKUP_RANGE) return;
          const cap = freeCapacity(p.inv, item.res);
          if (cap <= 0) return;
          const take = Math.min(cap, item.n);
          addItem(p.inv, item.res, take);
          item.n -= take;
          sendInv(p);
          if (item.n > 0) {
            broadcast({ t: 'drop', item });
          } else {
            droppedItems.delete(item.id);
            broadcast({ t: 'pickup', id: msg.id, by: p.id });
          }
          break;
        }
        case 'place': {
          if (!p) return;
          const { type } = msg;
          if (!Object.prototype.hasOwnProperty.call(BUILD_RECIPES, type)) return;
          const free = msg.free === true;
          if (free ? !p.cheat : countItem(p, type) === 0) {
            send(p, { t: 'perr', msg: free ? 'de bouwcheat staat uit' : `geen ${itemName(type)} in je inventaris` });
            return;
          }
          const x = Math.floor(msg.x), y = Math.floor(msg.y);
          const rot = ((Math.floor(msg.rot || 0) % 4) + 4) % 4;
          if (!free && research.lockedBy(type)) { denyLockedRecipe(p, type); return; }
          const fp = footprint(type, x, y, rot);
          const inR = fp.some(([fx, fy]) => Math.hypot(fx + 0.5 - p.x, fy + 0.5 - p.y) <= BUILD_RANGE);
          if (!inR) { send(p, { t: 'perr', msg: 'te ver weg om te bouwen' }); return; }
          const chk = canPlace(type, x, y, rot);
          if (!chk.ok) { send(p, { t: 'perr', msg: chk.msg }); return; }
          const b = makeBuilding(type, x, y, rot);
          if (Industry.beltKind(type) === 'underground') b.exit = msg.exit === true;
          b.fromInventory = !free;
          if (b.fromInventory) {
            removeItem(p, type, 1);
            sendInv(p);
          }
          if (MINERS.has(type)) b.patch = bestPatchFor(fp);
          if (Industry.poles[type] || type === 'generator' || POWER_CONSUMERS.has(type)) {
            rebuildNets();
            // net-toewijzing kan voor elke machine veranderen -> sync generators + verbruikers
            for (const nb of buildings.values()) if (Industry.poles[nb.type] || nb.type === 'generator' || POWER_CONSUMERS.has(nb.type)) bupdate(nb);
          }
          rebuildWaterNets();
          const clearedVegetation = [];
          for (const [fx, fy] of fp) {
            const index = fy * MAP_W + fx;
            if (!vegetation[index]) continue;
            vegetation[index] = 0;
            clearedVegetation.push(index);
          }
          broadcast({ t: 'place', b: briefBuilding(b), clearedVegetation });
          break;
        }
        case 'demolish': {
          if (!p) return;
          const x = Math.floor(msg.x), y = Math.floor(msg.y);
          const b = buildingOnTile(x, y);
          if (!b) return;
          if (lesson?.fixtures.has(b.id)) {
            send(p, { t: 'perr', msg: 'Dit gebouw hoort bij de tutorialopstelling.' });
            return;
          }
          if (b.type === 'car' && b.driver != null) { send(p, { t: 'perr', msg: 'er zit iemand in de auto' }); return; }
          if (Math.hypot(b.x + 0.5 - p.x, b.y + 0.5 - p.y) > BUILD_RANGE) {
            send(p, { t: 'perr', msg: 'te ver weg om te slopen' });
            return;
          }
          // EERST uit de wereld verwijderen, daarna netten herbouwen — anders
          // herbouwt rebuildNets het net van de paal die er nog in staat en
          // blijft de generator laden op een verweesd net zonder paal.
          buildings.delete(bkey(b.x, b.y));
          bById.delete(b.id);
          if (b.type === 'lab') {
            const [sx, sy] = fpCenter(b);
            for (const slot of b.science) if (slot.n > 0) dropGround(slot.id, slot.n, sx, sy);
          }
          if (b.type === 'car' && b.fuel > 0) dropGround(fuelType(b), b.fuel, b.vx, b.vy);
          if (b.type === 'chest') {
            for (const s of b.storage) if (s) dropGround(s.id, s.n, b.x + 0.5, b.y + 0.5);
          }
          if (MINERS.has(b.type) && b.store) dropGround(b.store.id, b.store.n, b.x + 0.5, b.y + 0.5);
          if (INSERTERS[b.type] && b.buf && !Industry.liquids[b.buf.res]) {
            dropGround(b.buf.res, b.buf.n, b.x + 0.5, b.y + 0.5);
          }
          for (const lane of beltLanes(b)) {
            for (const it of lane.items) dropGround(it.res, it.n, it.tunnel ? lane.x + 0.5 : it.x, it.tunnel ? lane.y + 0.5 : it.y);
          }
          if (BURNERS.has(b.type) && b.fuel > 0) dropGround(fuelType(b), b.fuel, b.x + 0.5, b.y + 0.5);
          if (OVEN_TYPES.has(b.type)) {
            if (b.fuel > 0) dropGround(fuelType(b), b.fuel, b.x + 0.5, b.y + 0.5);
            if (b.ore) dropGround(b.ore.id, b.ore.n, b.x + 0.5, b.y + 0.5);
            if (b.out) dropGround(b.out.id, b.out.n, b.x + 0.5, b.y + 0.5);
          }
          if (ASSEMBLERS.has(b.type) || FluidIndustry.types.has(b.type)) {
            for (const s of b.inputs) if (s && s.n > 0) dropGround(s.id, s.n, b.x + 0.5, b.y + 1.5);
            if (b.out) dropGround(b.out.id, b.out.n, b.x + 0.5, b.y + 1.5);
          }
          if (b.type === 'boiler') {
            const [bcx, bcy] = fpCenter(b);
            if (b.fuel > 0) dropGround(fuelType(b), b.fuel, bcx, bcy);
            // water + stoombuffer verdampen bij sloop — vloeistoffen droppen nooit
          }
          if (b.fromInventory) {
            const [dropX, dropY] = b.type === 'car' ? [b.vx, b.vy] : fpCenter(b);
            dropGround(b.type, 1, dropX, dropY);
          }
          // generator: stoombuffer verdampen bij sloop — vloeistof drupt niet uit
          if (Industry.poles[b.type] || b.type === 'generator' || POWER_CONSUMERS.has(b.type)) {
            rebuildNets();
            for (const nb of buildings.values()) if (Industry.poles[nb.type] || nb.type === 'generator' || POWER_CONSUMERS.has(nb.type)) bupdate(nb);
          }
          rebuildWaterNets();
          broadcast({ t: 'remove', x: b.x, y: b.y, id: b.id });
          break;
        }
        case 'research': {
          if (!p) return;
          if (research.change(msg.action, msg.id)) broadcastResearch();
          else send(p, { t: 'perr', msg: 'dit onderzoek is niet beschikbaar' });
          break;
        }
        case 'craft': {
          if (!p) return;
          if (lesson && lesson.step < 5
            && (lesson.step !== 1 || msg.id !== 'gear' || lesson.craftedGear || p.craftQueue.length)) {
            send(p, { t: 'perr', msg: 'Volg het recept van deze tutorialopdracht.' });
            return;
          }
          if (!Object.prototype.hasOwnProperty.call(CRAFT, msg.id)) return;
          if (research.lockedBy(msg.id)) { denyLockedRecipe(p, msg.id); return; }
          if (CRAFT[msg.id].machineOnly) { send(p, { t: 'perr', msg: 'dit recept vereist een autocrafter' }); return; }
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
          const index = p.craftQueue.lastIndexOf(msg.id);
          if (index < 0) return;
          p.craftQueue.splice(index, 1);
          if (index === 0) p.craftProg = 0;
          send(p, { t: 'cqueue', counts: queueCounts(p) });
          break;
        }
        case 'acreceipt': { // autocrafter: geselecteerd recept wisselen (null = geen)
          if (!p) return;
          const b = bById.get(msg.id);
          if (!b || (!ASSEMBLERS.has(b.type) && !['oil_refinery', 'chemical_plant'].includes(b.type))) return;
          const [cx, cy] = fpCenter(b);
          if (Math.hypot(cx - p.x, cy - p.y) > BUILD_RANGE) { send(p, { t: 'perr', msg: 'te ver weg' }); return; }
          if (msg.recipe === b.recipe) return;
          const recipes = ASSEMBLERS.has(b.type) ? CRAFT : Industry.processes;
          if (msg.recipe !== null && (!Object.prototype.hasOwnProperty.call(recipes, msg.recipe) || (recipes === Industry.processes && recipes[msg.recipe].machine !== b.type))) return;
          if (msg.recipe && research.lockedBy(msg.recipe)) { denyLockedRecipe(p, msg.recipe); return; }
          const materials = new Map(b.inputs.map(({ id, n }) => [id, n]));
          b.recipe = msg.recipe;
          b.progress = 0;
          b.inputs = [];
          if (b.recipe) {
            for (const id of Object.keys(recipes[b.recipe].inputs || {})) {
              b.inputs.push({ id, n: materials.get(id) || 0 });
              materials.delete(id);
            }
          }
          if (materials.size) {
            for (const [id, n] of materials) {
              if (n > 0) storeOrDrop(p, id, n);
            }
            sendInv(p);
          }
          bupdate(b);
          break;
        }
      }
    });

    ws.on('close', () => {
      const p = ws.player;
      if (!p) return;
      if (p.car) toggleCar(p);
      help.disconnect(p);
      players.delete(p.id);
      broadcast({ t: 'leave', id: p.id });
      chatAll(`${p.name} verliet de fabriek`);
    });
  }

  // totaal aantal materialen dat de craft-queue nodig heeft (optioneel +1 nieuw item)
  function denyLockedRecipe(p, id) {
    send(p, { t: 'perr', msg: `onderzoek eerst ${TECHNOLOGIES[REQUIRED_TECH[id]].name}` });
  }

  function broadcastResearch() {
    broadcast({ t: 'research', state: research.state() });
  }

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

  function takeFromStack(inv, stack, half) {
    if (!stack || (inv.cursor && inv.cursor.id !== stack.id)) return 0;
    const amount = half ? Math.ceil(stack.n / 2) : stack.n;
    const take = Math.min(amount, STACK_MAX - (inv.cursor?.n || 0));
    if (take <= 0) return 0;
    if (!inv.cursor) inv.cursor = { id: stack.id, n: 0 };
    inv.cursor.n += take;
    stack.n -= take;
    return take;
  }

  function grabContainerSlot(inv, slots, slot, half) {
    const stack = slots[slot];
    if (!stack) return dropContainerSlot(inv, slots, slot, false);
    if (!half && inv.cursor && inv.cursor.id !== stack.id) {
      slots[slot] = inv.cursor;
      inv.cursor = stack;
      return true;
    }
    if (!takeFromStack(inv, stack, half)) return false;
    if (!stack.n) slots[slot] = null;
    return true;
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

  function dropContainerSlot(inv, slots, slot, single) {
    const cursor = inv.cursor;
    if (!cursor) return false;
    const stack = slots[slot];
    if (stack && stack.id !== cursor.id) {
      if (single) return false;
      slots[slot] = cursor;
      inv.cursor = stack;
      return true;
    }
    const move = Math.min(single ? 1 : cursor.n, STACK_MAX - (stack?.n || 0));
    if (move <= 0) return false;
    if (!stack) slots[slot] = { id: cursor.id, n: 0 };
    slots[slot].n += move;
    cursor.n -= move;
    if (!cursor.n) inv.cursor = null;
    return true;
  }

  function storeOrDrop(p, id, n) {
    const put = Math.min(freeCapacity(p.inv, id), n);
    if (put > 0) addItem(p.inv, id, put);
    if (put < n) dropGround(id, n - put, p.x, p.y);
  }

  function sendInv(p) { send(p, { t: 'inv', inv: p.inv }); }

  function fuelType(b) {
    return b.fuelId || 'coal';
  }

  function addFuel(b, id, n) {
    if (!Object.prototype.hasOwnProperty.call(FUEL_COST, id) || (b.fuel > 0 && fuelType(b) !== id)) return false;
    b.fuelId = id;
    b.fuel += n;
    return true;
  }

  function removeFuel(b, n) {
    b.fuel -= n;
    if (b.fuel === 0) b.fuelId = null;
  }

  function loadBurnerFuel(b, id, n) {
    const move = Math.min(STACK_MAX - b.fuel, n);
    return move > 0 && addFuel(b, id, move) ? move : 0;
  }

  // Een lading staat voor één gewonnen erts of één volledige inserterbeweging.
  function spendBurnerCharge(b) {
    if (!b.charge) {
      if (!b.fuel) return false;
      b.charge = BURNER_CHARGES[fuelType(b)];
      removeFuel(b, 1);
    }
    b.charge--;
    return true;
  }

  function addPack(lab, id, n) {
    const slot = lab.science.find((entry) => entry.id === id);
    if (!slot) return 0;
    const move = Math.min(STACK_MAX - slot.n - Math.ceil(slot.charge), n);
    if (move > 0) { slot.n += move; bupdate(lab); }
    return move;
  }

  function smeltingRecipe(id) {
    const recipe = SMELT[id];
    return recipe && !research.lockedBy(recipe.output) ? recipe : null;
  }

  // Pak een slot op (uit de inventaris of een machine) -> cursor.
  function grabFrom(p, src, slot, half = false) {
    if (!Number.isInteger(slot) || slot < 0) return;
    const inv = p.inv;
    if (src.kind !== 'm') {
      if (slot < inv.slots.length) grabContainerSlot(inv, inv.slots, slot, half);
      return;
    }
    const b = bById.get(src.id);
    if (!b) return;
    if (b.type === 'chest') {
      if (slot < b.storage.length && grabContainerSlot(inv, b.storage, slot, half)) bupdate(b);
      return;
    }
    if (slot === FUEL_SLOT[b.type]) {
      if (!b.fuel) { dropTo(p, src, slot); return; }
      const take = takeFromStack(inv, { id: fuelType(b), n: b.fuel }, half);
      if (take) { removeFuel(b, take); bupdate(b); }
      return;
    }
    if (b.type === 'lab') {
      const pack = b.science[slot];
      if (!pack?.n) { dropTo(p, src, slot); return; }
      if (takeFromStack(inv, pack, half)) bupdate(b);
      return;
    }
    let key;
    if (MINERS.has(b.type) && slot === 0) key = 'store';
    if (OVEN_TYPES.has(b.type) && (slot === 0 || slot === 2)) key = slot === 0 ? 'ore' : 'out';
    if (ASSEMBLERS.has(b.type) || FluidIndustry.types.has(b.type)) {
      if (slot === b.inputs.length) {
        key = 'out';
      } else {
        const input = b.inputs[slot];
        if (!input?.n) { dropTo(p, src, slot); return; }
        if (takeFromStack(inv, input, half)) bupdate(b);
        return;
      }
    }
    if (!key) return;
    const stack = b[key];
    if (!stack) { dropTo(p, src, slot); return; }
    if (!takeFromStack(inv, stack, half)) return;
    if (!stack.n) b[key] = null;
    bupdate(b);
  }

  // Cursor neerleggen in een slot (inventaris of machine).
  function dropTo(p, dst, slot, single = false) {
    if (!Number.isInteger(slot) || slot < 0) return;
    const inv = p.inv;
    const cursor = inv.cursor;
    if (!cursor) return;
    if (dst.kind !== 'm') {
      if (slot < inv.slots.length) dropContainerSlot(inv, inv.slots, slot, single);
      return;
    }
    const b = bById.get(dst.id);
    if (!b) return;
    if (b.type === 'chest') {
      if (slot < b.storage.length && dropContainerSlot(inv, b.storage, slot, single)) bupdate(b);
      return;
    }
    const n = single ? 1 : cursor.n;
    let move;
    if (b.type === 'lab') {
      if (b.science[slot]?.id !== cursor.id) return;
      move = addPack(b, cursor.id, n);
    } else if (slot === FUEL_SLOT[b.type]) {
      move = BURNERS.has(b.type) ? loadBurnerFuel(b, cursor.id, n) : addFuel(b, cursor.id, n) ? n : 0;
    } else {
      let key, capacity;
      if (MINERS.has(b.type) && slot === 0) {
        key = 'store';
        capacity = MINER_CAP;
      } else if (OVEN_TYPES.has(b.type)) {
        if (slot === 0 && smeltingRecipe(cursor.id)) { key = 'ore'; capacity = Infinity; }
        if (slot === 2 && b.ore && smeltingRecipe(b.ore.id)?.output === cursor.id) { key = 'out'; capacity = OVEN_OUT_CAP; }
      } else if (ASSEMBLERS.has(b.type) || FluidIndustry.types.has(b.type)) {
        if (slot === b.inputs.length) {
          const recipe = CRAFT[b.recipe] || Industry.processes[b.recipe];
          if (recipe?.output.id !== cursor.id || Industry.liquids[cursor.id]) return;
          key = 'out';
          capacity = AC_OUT_CAP;
        } else {
          const input = b.inputs[slot];
          if (input?.id !== cursor.id) return;
          move = Math.min(STACK_MAX - input.n, n);
          if (move > 0) input.n += move;
        }
      }
      if (key) {
        const stack = b[key];
        if (stack && stack.id !== cursor.id) return;
        move = Math.min(capacity - (stack?.n || 0), n);
        if (move > 0) {
          if (!stack) b[key] = { id: cursor.id, n: 0 };
          b[key].n += move;
        }
      }
    }
    if (!(move > 0)) return;
    cursor.n -= move;
    if (!cursor.n) inv.cursor = null;
    if (b.type !== 'lab') bupdate(b); // addPack synchroniseert het lab.
  }

  // ---------------------------------------------------------------- machine-ticks
  // Elektriciteit: elke verbruikermachine (miner/inserter/autocrafter/pomp) zuigt
  // POWER_DRAIN energie/sec uit het net van de dichtstbijzijnde paal in aura.
  // Geen paal in de buurt of leeg net -> machine stopt volledig (b.powered=false).
  function tickPower(dt) {
    for (const b of buildings.values()) {
      if (!POWER_CONSUMERS.has(b.type)) continue;
      const net = b.net != null ? nets.get(b.net) : null;
      const cost = POWER_DRAIN[b.type] * dt;
      const powered = Boolean(net && (b.type === 'lab' ? net.energy >= cost : net.energy > 0));
      if (b.powered !== powered) {
        b.powered = powered;
        broadcast({ t: 'bupdate', id: b.id, powered });
      }
      // Labs betalen bij het uitvoeren van onderzoekswerk.
      if (b.powered && b.type !== 'lab') net.energy = Math.max(0, net.energy - cost);
    }
  }

  function setMachineActive(b, active) {
    if (b.active === active) return;
    b.active = active;
    broadcast({ t: 'bupdate', id: b.id, active });
  }

  function tickMiner(b, dt) {
    const burner = BURNERS.has(b.type);
    if (burner ? !b.fuel && !b.charge : !b.powered) {
      setMachineActive(b, false);
      if (!burner) b.progress = 0;
      return;
    }
    if (b.patch < 0 || patchTotal[b.patch] <= 0) { setMachineActive(b, false); return; }
    const patch = patches[b.patch];
    // vol of andere soort in buffer -> pauze
    if (b.store && (b.store.n >= MINER_CAP || b.store.id !== patch.res)) {
      setMachineActive(b, false);
      b.progress = 0;
      return;
    }
    setMachineActive(b, true);
    b.progress += MINE_SPEED * dt;
    let got = 0;
    while (b.progress >= 1 && patchTotal[b.patch] > 0 && (b.store?.n || 0) < MINER_CAP) {
      if (burner && !spendBurnerCharge(b)) break;
      b.progress -= 1;
      patchTotal[b.patch] -= 1;
      if (!b.store) b.store = { id: patch.res, n: 0 };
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

  function toggleCar(p) {
    const current = bById.get(p.car);
    if (current) {
      current.driver = null;
      p.car = null;
      bupdate(current);
      return;
    }
    let nearest = null, distance = 1.65;
    for (const car of buildings.values()) {
      if (car.type !== 'car' || car.driver != null) continue;
      const d = Math.hypot(car.vx - p.x, car.vy - p.y);
      if (d < distance) { nearest = car; distance = d; }
    }
    if (!nearest) { send(p, { t: 'perr', msg: 'geen vrije auto in de buurt' }); return; }
    nearest.driver = p.id;
    p.car = nearest.id;
    p.x = nearest.vx;
    p.y = nearest.vy;
    p.mineTarget = null;
    p.minePatch = null;
    p.mineProgress = 0;
    p.mining = false;
    bupdate(nearest);
  }

  function driveCar(p, car, dt) {
    if (!p.mx && !p.my) return;
    const length = Math.hypot(p.mx, p.my);
    const x = car.vx + p.mx / length * 11 * dt;
    const y = car.vy + p.my / length * 11 * dt;
    const tx = Math.floor(x), ty = Math.floor(y);
    const code = tileAt(tx, ty);
    const obstacle = buildingOnTile(tx, ty);
    if (code < 0 || blocksTravel(code) || code === T.TREE || code === T.OIL || (obstacle && obstacle !== car)) return;
    if (car.burn <= 0) {
      const cost = FUEL_COST[fuelType(car)];
      if (car.fuel < cost) return;
      removeFuel(car, cost);
      car.burn = 8;
    }
    car.burn -= dt;
    if (car.x !== tx || car.y !== ty) {
      buildings.delete(bkey(car.x, car.y));
      car.x = tx; car.y = ty;
      buildings.set(bkey(tx, ty), car);
    }
    car.heading = Math.atan2(p.my, p.mx);
    car.vx = p.x = x;
    car.vy = p.y = y;
    bupdate(car);
  }

  function carState(car) {
    return { x: car.x, y: car.y, vx: car.vx, vy: car.vy, heading: car.heading, fuel: car.fuel, fuelId: car.fuelId, driver: car.driver };
  }

  function tickInserter(b, dt) {
    const burner = BURNERS.has(b.type);
    if (!burner && !b.powered) return; // zonder stroom bevriest de elektrische arm
    b.cool -= dt * 1000;
    if (b.cool > 0) return;
    const [gx, gy] = DIRS[b.rot];                 // kopkant: hier pakt hij
    const [px, py] = DIRS[(b.rot + 2) % 4];       // achterkant: hier duwt hij
    const { reach, hold } = INSERTERS[b.type];
    const getX = b.x + gx * reach, getY = b.y + gy * reach;
    const putX = b.x + px * reach, putY = b.y + py * reach;
    const gb = buildingOnTile(getX, getY);
    const pb = buildingOnTile(putX, putY);

    if (!b.buf) {
      let source, clear;
      const lane = beltLaneAt(gb, getX, getY);
      if (lane) {
        source = lane.items.reduce((front, item) => !item.tunnel && (!front || item.u > front.u) ? item : front, null);
        clear = () => lane.items.splice(lane.items.indexOf(source), 1);
      } else if (gb && MINERS.has(gb.type)) {
        source = gb.store;
        clear = () => { gb.store = null; };
      } else if (gb?.type === 'chest') {
        const index = gb.storage.findIndex(Boolean);
        source = gb.storage[index];
        clear = () => { gb.storage[index] = null; };
      } else if (gb?.type === 'lab') {
        source = gb.science.find((slot) => slot.n > 0 && (pb?.type !== 'lab' ||
          pb.science.some((dst) => dst.id === slot.id && dst.n + Math.ceil(dst.charge) < STACK_MAX)));
      } else {
        source = gb?.out;
        clear = () => { gb.out = null; };
      }
      const id = lane ? source?.res : source?.id;
      if (!source?.n || Industry.liquids[id]) { b.cool = 80; return; }
      if (burner && !spendBurnerCharge(b)) { b.cool = 80; return; }
      const bonus = research.completed.has('inserter_capacity') ? 1 : 0;
      const n = Math.min(source.n, (INSERTERS[b.type].capacity || 1) + bonus);
      b.buf = { res: id, n, u: 0 };
      source.n -= n;
      if (!source.n && clear) clear();
      if (!lane) bupdate(gb);
      b.cool = hold;
      bupdate(b);
      return;
    }

    // === FAZE 2: PLAATSEN ===
    // Probeer het vastgehouden item te plaatsen.
    // Sukt: INSERTER_HOLD ms (arm beweegt terug naar pak-kant).
    // Band vol: retry binnen INSERTER_RETRY ms (arm blijft op duw-kant met item).
    let placed = false;
    if (pb) {
      if (beltLaneAt(pb, putX, putY)) {
        if (feedBelt(pb, putX, putY, { ...b.buf, id: nextItemId })) {
          nextItemId++;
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
      } else if (BURNERS.has(pb.type)) {
        const move = loadBurnerFuel(pb, b.buf.res, b.buf.n);
        if (move) {
          b.buf.n -= move;
          if (!b.buf.n) b.buf = null;
          bupdate(pb);
          placed = true;
        }
      } else if (MINERS.has(pb.type)) {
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
      } else if (OVEN_TYPES.has(pb.type)) {
        if (addFuel(pb, b.buf.res, b.buf.n)) {
          b.buf = null; bupdate(pb); placed = true;
        } else if (smeltingRecipe(b.buf.res) && (!pb.ore || pb.ore.id === b.buf.res)) {
          if (!pb.ore) pb.ore = { id: b.buf.res, n: 0 };
          pb.ore.n += b.buf.n; b.buf = null; bupdate(pb); placed = true;
        }
      } else if (pb.type === 'boiler') {
        if (addFuel(pb, b.buf.res, b.buf.n)) {
          b.buf = null; bupdate(pb); placed = true;
        } else if (b.buf.res === 'steam' && (!pb.out || pb.out.id === 'steam')) {
          const move = Math.min(boilerSteamCapacity - (pb.out ? pb.out.n : 0), b.buf.n);
          if (move > 0) {
            if (!pb.out) pb.out = { id: 'steam', n: 0 };
            pb.out.n += move; b.buf.n -= move;
            if (b.buf.n <= 0) b.buf = null;
            bupdate(pb); placed = true;
          }
        }
      } else if (pb.type === 'lab') {
        const moved = addPack(pb, b.buf.res, b.buf.n);
        if (moved) { b.buf.n -= moved; if (!b.buf.n) b.buf = null; placed = true; }
      } else if (ASSEMBLERS.has(pb.type) || FluidIndustry.types.has(pb.type)) {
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
      b.cool = hold; // arm beweegt terug naar pak-kant
      bupdate(b);
    } else {
      b.cool = INSERTER_RETRY; // band vol of geen doel: probeer binnen kort opnieuw
    }
  }

  function tickOven(b, dt) {
    const ore = b.ore;
    const recipe = ore ? smeltingRecipe(ore.id) : null;
    const expected = recipe?.output;
    const cost = FUEL_COST[fuelType(b)];
    const canSmelt = !!recipe && ore.n >= recipe.n
      && b.fuel >= cost
      && (!b.out || (b.out.id === expected && b.out.n < OVEN_OUT_CAP));
    setMachineActive(b, canSmelt);
    if (!canSmelt) { b.progress = 0; return; }
    b.progress += dt * 1000;
    if (b.progress < recipe.ms / (b.type === 'steel_furnace' ? 2 : 1)) return;
    b.progress = 0;
    ore.n -= recipe.n;
    removeFuel(b, cost);
    if (ore.n <= 0) b.ore = null;
    if (!b.out) b.out = { id: expected, n: 0 };
    b.out.n += 1;
    bupdate(b);
  }

  // autocrafter: maakt het geselecteerde recept zolang de in-slots de materialen hebben
  function tickAutocrafter(b, dt) {
    const r = b.recipe && CRAFT[b.recipe];
    const canCraft = Boolean(b.powered && r &&
      (!b.out || (b.out.id === r.output.id && b.out.n + r.output.n <= AC_OUT_CAP)) &&
      b.inputs.every((slot) => slot.n >= r.inputs[slot.id]));
    setMachineActive(b, canCraft);
    if (!canCraft) return; // voortgang blijft staan als de machine pauzeert
    b.progress += dt * 1000 * (b.type === 'assembler2' ? 1.5 : 1);
    const duration = r.ms || CRAFT_TIME;
    if (b.progress < duration) return;
    b.progress -= duration;
    for (const s of b.inputs) s.n -= r.inputs[s.id];
    if (!b.out) b.out = { id: r.output.id, n: 0 };
    b.out.n += r.output.n;
    bupdate(b);
  }

  // Waterpomp: duwt PUMP_RATE water/s (omnidirectioneel) naar alle aangesloten
  // pijpen, verdeeld over de aantallen. Vloeistof is continue, geen items.
  function tickPump(b, dt) {
    // Pomp verbruikt GEEN elektriciteit (zoals band, oven en boiler)
    const pipes = footprintNeighborPipes(b).filter(p => FluidIndustry.accepts(p, 'water')); // alleen waterpijpen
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

  // Laat een hele portie in de uitvoerbuffer passen voordat de boiler brandstof verbruikt.
  function tickBoiler(b, dt) {
    const cost = FUEL_COST[fuelType(b)];
    const can = b.water >= 1 && b.fuel >= cost &&
      (!b.out || (b.out.id === 'steam' && b.out.n + steamPerCycle <= boilerSteamCapacity));
    if (!can) {
      if (b.progress > 0) {
        b.progress = 0;
        bupdate(b);
      }
      return;
    }
    b.progress += dt * 1000;
    if (b.progress < boilerCycleMs) return;
    b.progress = 0;
    b.water -= 1;
    removeFuel(b, cost);
    if (!b.out) b.out = { id: 'steam', n: 0 };
    b.out.n += steamPerCycle;
    bupdate(b);
  }

  // Verbruik precies de hoeveelheid stoom die het aangesloten net kan opnemen.
  function tickGenerator(b, dt) {
    const net = nets.get(b.net);
    if (!net || b.steam <= 0) return;
    const energy = Math.min(generatorPower * dt, b.steam * energyPerSteam, NET_POOL_CAP - net.energy);
    if (energy <= 0) return;
    b.steam -= energy / energyPerSteam;
    net.energy += energy;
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
        if (!FluidIndustry.accepts(pipe, 'steam')) continue;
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
        for (const res of FluidIndustry.liquidIds) {
          const diff = (b[res] || 0) - (nb[res] || 0);
          if (Math.abs(diff) < 1e-6) continue;
          const flow = FluidIndustry.flow(b, res);
          const nflow = FluidIndustry.flow(nb, res);
          const move = diff * f;
          if (move > 0) {                                      // b -> nb
            if (!FluidIndustry.accepts(nb, res)) continue;                // nb accepteert res niet
            b[res] -= move; nb[res] = Math.min(PIPE_FLUID_CAP, (nb[res] || 0) + move);
            flow[d] += move; nflow[opp] -= move;               // netto-uitstroom bijhouden
          } else {                                            // nb -> b
            if (!FluidIndustry.accepts(b, res)) continue;                 // b accepteert res niet
            const amt = -move; nb[res] -= amt; b[res] = Math.min(PIPE_FLUID_CAP, (b[res] || 0) + amt);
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
      b.extraState = FluidIndustry.status(b);
      b.oilFlow = {};
      // Een machine kan alle instroom in dezelfde tick opnemen.
      b.hasWater = b.water > 1e-6 || b.fw.some((flow) => Math.abs(flow) > 1e-6);
      b.hasSteam = b.steam > 1e-6 || b.fs.some((flow) => Math.abs(flow) > 1e-6);
      if (b.hasWater) { const w = dom(b.sw); if (w >= 0) b.fwd = w; } else b.fwd = -1;
      if (b.hasSteam) { const s = dom(b.ss); if (s >= 0) b.fsd = s; } else b.fsd = -1;
    }

    // per-tick tellers leegmaken voor de volgende tick
    for (const b of buildings.values()) {
      if (b.type === 'pipe' && b.fw) { b.fw.fill(0); b.fs.fill(0); }
    }
  }

  function tickBelts(dt) {
    for (const machine of buildings.values()) {
      for (const lane of beltLanes(machine)) tickBeltLane(machine, lane, dt);
    }
  }

  function tickBeltLane(machine, b, dt) {
    const kind = Industry.beltKind(machine.type);
    const [dx, dy] = DIRS[b.rot];
    const position = {};

    // pick up grond-items op deze tegel (bij de ingang van de band)
    // alleen als de ingang nog vrij is, zodat er geen stapeling ontstaat
    if (!(kind === 'underground' && machine.exit) && !b.items.some(it2 => it2.u < 0.4)) {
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
        const item = { id: best.id, res: best.res, n: best.n, u: 0, from: beltEntry(machine) };
        updateBeltPosition(b, item, position);
        b.items.push(item);
      }
    }

    const step = BELT_SPEED * dt * (Industry.buildings[machine.type]?.belt ? 2 : 1);
    // van vóór naar achter verwerken: het voorste item bepaalt of het item erachter mag doorgaan
    const ordered = b.items.slice().sort((p, q) => q.u - p.u);
    for (let k = 0; k < ordered.length; k++) {
      const it = ordered[k];
      // begrenzen door het item ervoor (min. BELT_GAP afstand) en door het einde (u=1)
      let maxU = 1;
      if (k > 0) maxU = Math.min(1, ordered[k - 1].u - BELT_GAP);
      if (maxU > it.u) it.u = Math.min(it.u + step, maxU);
      updateBeltPosition(b, it, position);
      if (it.u < 1) continue;

      // item heeft het einde van de band bereikt
      const nx = b.x + dx, ny = b.y + dy;
      const nb = buildingOnTile(nx, ny);
      const remove = () => b.items.splice(b.items.indexOf(it), 1);
      // Een geblokkeerd item houdt u=1 en wacht aan het eind van dit stuk.

      const finishTransfer = (count) => {
        it.n -= count;
        if (it.n === 0) remove();

      };

      if (kind === 'underground' && !machine.exit) {
        const pair = tunnelExit(machine);
        if (pair) {
          it.tunnel = (it.tunnel || 0) + step;
          if (it.tunnel >= pair.distance - 1 && feedBelt(pair.end, pair.end.x, pair.end.y, it, b.rot, true)) remove();
        }
        continue;
      }
      if (kind === 'splitter') {
        if (feedSplitterOutput(machine, it, dx, dy)) finishTransfer(1);
        continue;
      }
      if (beltLaneAt(nb, nx, ny)) {
        if (feedBelt(nb, nx, ny, it, b.rot)) remove();
        continue;
      }
      if (nb && BURNERS.has(nb.type)) {
        const move = loadBurnerFuel(nb, it.res, it.n);
        if (move) { bupdate(nb); finishTransfer(move); }
        continue;
      }
      if (nb && (OVEN_TYPES.has(nb.type) || nb.type === 'boiler') && addFuel(nb, it.res, it.n)) {
        bupdate(nb);
        remove();
        continue;
      }
      // De oven neemt ook erts aan in het invoerslot.
      if (nb && OVEN_TYPES.has(nb.type)) {
        if (smeltingRecipe(it.res) && (!nb.ore || nb.ore.id === it.res)) { if (!nb.ore) nb.ore = { id: it.res, n: 0 }; nb.ore.n += it.n; bupdate(nb); remove(); }
        continue;
      }
      // miner: interne buffer; geen ruimte (ander type of vol) -> op het einde blijven staan
      if (nb && nb.type === 'miner') {
        const move = Math.min(MINER_CAP - (nb.store?.n || 0), it.n);
        if (move > 0 && (!nb.store || nb.store.id === it.res)) {
          if (!nb.store) nb.store = { id: it.res, n: 0 };
          nb.store.n += move;
          bupdate(nb);
          finishTransfer(move);
        } else wait();
        continue;
      }
      // kist: ruimte voor dit type, anders op het einde blijven staan
      if (nb && nb.type === 'chest') {
        const storage = { slots: nb.storage };
        const move = Math.min(freeCapacity(storage, it.res), it.n);
        if (move > 0) {
          addItem(storage, it.res, move);
          bupdate(nb);
          finishTransfer(move);
        } else wait();
        continue;
      }
      if (nb && nb.type === 'lab') {
        finishTransfer(addPack(nb, it.res, it.n));
        continue;
      }
      // autocrafter: materiaal in het bijpassende in-slot, anders op het einde blijven staan
      if (nb && (ASSEMBLERS.has(nb.type) || FluidIndustry.types.has(nb.type))) {
        const s = nb.inputs.find((slot) => slot.id === it.res);
        const move = s ? Math.min(STACK_MAX - s.n, it.n) : 0;
        if (move > 0) {
          s.n += move;
          bupdate(nb);
          finishTransfer(move);
        } else wait();
        continue;
      }
      // niks aan het einde (gras/water/leeg) -> item blijft op de band staan, valt niet af
    }
  }

  // ---------------------------------------------------------------- tick
  function tick() {
    const dt = TICK_MS / 1000;
    for (const p of players.values()) {
      // --- beweging
      if (p.car) {
        const car = bById.get(p.car);
        if (car) { driveCar(p, car, dt); continue; }
        p.car = null;
      }
      let dx = p.mx, dy = p.my;
      if (dx !== 0 && dy !== 0) { dx *= 0.7071; dy *= 0.7071; }
      const nx = p.x + dx * PLAYER_SPEED * dt;
      const ny = p.y + dy * PLAYER_SPEED * dt;
      if (!blocksTravel(tileAt(Math.floor(nx), Math.floor(p.y)))) p.x = clamp(nx, 0.5, MAP_W - 0.5);
      if (!blocksTravel(tileAt(Math.floor(p.x), Math.floor(ny)))) p.y = clamp(ny, 0.5, MAP_H - 0.5);

      // --- mijnen (een aaneengesloten ertsveld is één geheel)
      const mt = p.mineTarget;
      const pid = p.minePatch;
      if (mt && pid != null && pid >= 0) {
        const patch = patches[pid];
        if (patchTotal[pid] <= 0 || !patchInRange(p, pid)) {
          p.mineTarget = null; p.minePatch = null; p.mineProgress = 0; p.mining = false;
        } else if (freeCapacity(p.inv, patch.res) === 0) {
          p.mining = false;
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
            if (patchTotal[pid] === 0) {
              const bonus = rockLoot.get(pid);
              if (bonus) storeOrDrop(p, bonus.id, bonus.n);
            }
            sendInv(p);
            if (patchTotal[pid] <= 0) {
              for (const ti of patch.idxs) { tiles[ti] = 0; amount[ti] = 0; }
              broadcast({ t: 'mined', x: mt.x, y: mt.y, res: patch.res, by: p.id, patch: pid, left: 0, max: patch.max, cleared: true });
              p.mineTarget = null; p.minePatch = null; p.mineProgress = 0; p.mining = false;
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
      const r = CRAFT[p.craftQueue[0]];
      const duration = r.ms || CRAFT_TIME;
      if (p.craftProg >= duration) {
        p.craftProg -= duration;
        p.craftQueue.shift();
        let ok = true;
        for (const [id, n] of Object.entries(r.inputs)) {
          if (countItem(p, id) < n) { ok = false; break; }
        }
        if (ok) {
          for (const [id, n] of Object.entries(r.inputs)) removeItem(p, id, n);
          storeOrDrop(p, r.output.id, r.output.n);
          sendInv(p);
          if (lesson && r.output.id === 'gear') lesson.craftedGear = true;
          send(p, { t: 'craftdone' });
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
      if (MINERS.has(b.type)) tickMiner(b, dt);
      else if (INSERTERS[b.type]) tickInserter(b, dt);
      else if (OVEN_TYPES.has(b.type)) tickOven(b, dt);
      else if (ASSEMBLERS.has(b.type)) tickAutocrafter(b, dt);
    }
    const activeResearch = research.active;
    if (activeResearch) {
      for (const lab of buildings.values()) {
        if (lab.type !== 'lab' || !lab.powered) continue;
        const net = nets.get(lab.net);
        const cost = POWER_DRAIN.lab * dt;
        if (net && net.energy >= cost && research.work(lab, dt)) net.energy -= cost;
        if (research.active !== activeResearch) {
          if (activeResearch === 'toolbelt') {
            for (const player of players.values()) {
              while (player.inv.slots.length < INV_SLOTS + 10) player.inv.slots.push(null);
              sendInv(player);
            }
          }
          broadcastResearch();
          for (const machine of buildings.values()) if (machine.type === 'lab') bupdate(machine);
          break;
        }
      }
    }
    // elektriciteitsketen: pomp -> pijpen -> boiler -> generator -> net
    for (const b of buildings.values()) if (b.type === 'pump') tickPump(b, dt);
    tickBelts(dt);
    for (const b of buildings.values()) if (FluidIndustry.types.has(b.type)) FluidIndustry.tick(b, dt, (x, y) => buildings.get(bkey(x, y)));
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
      for (const machine of buildings.values()) if (FluidIndustry.types.has(machine.type)) bupdate(machine);
      if (research.active) {
        broadcastResearch();
        for (const lab of buildings.values()) if (lab.type === 'lab') bupdate(lab);
      }
    }

    if (lesson) tickTutorial(players.values().next().value);

    // posities naar iedereen
    const list = [...players.values()].map((p) => ({
      id: p.id, x: p.x, y: p.y, name: p.name, car: p.car,
      mining: p.mining, mt: p.mineTarget,
      craft: p.craftQueue.length
        ? { id: p.craftQueue[0], n: p.craftQueue.length, prog: p.craftProg / (CRAFT[p.craftQueue[0]].ms || CRAFT_TIME) }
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
      pipeState[b.id] = { w: b.hasWater, s: b.hasSteam, wd: b.fwd, sd: b.fsd, ...b.extraState };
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
  let timer;
  function loop() {
    const t0 = Date.now();
    tick();
    const grid = t0 - (t0 % TICK_MS);      // dit roostermoment
    const next = grid + TICK_MS - Date.now(); // restante tijd tot volgend moment
    timer = setTimeout(loop, Math.max(0, next));
  }
  loop();
  return { connect, stop: () => clearTimeout(timer) };
}

const app = express();
app.use(express.static(path.join(__dirname, '..', 'client')));
const server = http.createServer(app);
const wss = new WebSocketServer({ server });

const multiplayer = createGame();
let tutorials = 0;
wss.on('connection', (ws, request) => {
  if (request.url !== '/tutorial') {
    multiplayer.connect(ws);
    return;
  }
  if (tutorials >= 8) {
    ws.close(1013, 'Alle tutorialwerelden zijn bezet. Probeer straks opnieuw.');
    return;
  }
  let game;
  try {
    game = createGame({ tutorial: true });
  } catch (error) {
    console.error(error);
    ws.close(1011, 'De tutorialwereld kon niet worden geladen.');
    return;
  }
  tutorials++;
  game.connect(ws);
  ws.once('close', () => {
    game.stop();
    tutorials--;
  });
});

server.listen(PORT, () => {
  console.log(`Fabriek.io draait op http://localhost:${PORT} (wereldzaad ${SEED})`);
});
