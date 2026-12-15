'use strict';

// Deterministische wereldgeneratie voor Fabriek.io (fase 1).
// De wereld bestaat uit gras, water, ertsvelden en kapbare bomen.

const MAP_W = 240;
const MAP_H = 180;
const TILE_ORE = 200; // eenheden per tegel

// tegelcodes
const T = { GRASS: 0, WATER: 1, COAL: 2, IRON: 3, COPPER: 4, STONE: 5, TREE: 6, OIL: 7, ROCK: 8, CLIFF: 9 };
const WOOD_PER_TREE = 4;
const blocksTravel = (code) => code === T.WATER || code === T.ROCK || code === T.CLIFF;

const RES = {
  coal:   { code: T.COAL,   name: 'Kolen',     color: '#4a4a4a', dark: '#232323', light: '#787878' },
  iron:   { code: T.IRON,   name: 'IJzererts', color: '#96502c', dark: '#5e3018', light: '#cf8352' },
  copper: { code: T.COPPER, name: 'Kopererts', color: '#3f9b9b', dark: '#256e6e', light: '#84d8d8' },
  stone:  { code: T.STONE,  name: 'Steen',     color: '#9a9a92', dark: '#6f6f68', light: '#d0d0c6' },
  wood:   { code: T.TREE,  name: 'Hout',      color: '#ad7443', dark: '#624128', light: '#e1ae70' },
  // smelt-producten (geen tegel; bestaan alleen als item in buffers/kisten)
  copper_ingot: { code: null, name: 'Koperen staaf', color: '#e08a4a', dark: '#8a4a24', light: '#ffb37a' },
  iron_ingot:   { code: null, name: 'IJzeren staaf', color: '#c0c0cc', dark: '#6f6f78', light: '#f0f0f5' },
};

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Deterministische hash naar [0,1) voor per-tegel detail
function hash01(n) {
  n = Math.imul(n ^ (n >>> 15), 2246822519);
  n = Math.imul(n ^ (n >>> 13), 3266489917);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function hash2(ix, iy) {
  return hash01((ix * 73856093) ^ (iy * 19349663));
}

function valueNoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi), b = hash2(xi + 1, yi);
  const c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function fbm(x, y, octaves) {
  let value = 0, amp = 1, freq = 1, norm = 0;
  for (let i = 0; i < octaves; i++) {
    value += valueNoise(x * freq, y * freq) * amp;
    norm += amp; amp *= 0.5; freq *= 2;
  }
  return value / norm; // ~0..1
}

// Vorm bossen met doorlopende terreinvormen, kleinere open plekken en rafelige randen.
function addForests(seed, tiles, amount, patchOf, patches, spawn) {
  const rand = mulberry32(seed ^ 0x4c79b70d);
  const offsetX = rand() * 1000, offsetY = rand() * 1000;
  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      const index = y * MAP_W + x;
      if (tiles[index] !== T.GRASS || Math.hypot(x - spawn.x, y - spawn.y) < 10) continue;
      const nx = x * .027 + offsetX, ny = y * .027 + offsetY;
      const bendX = valueNoise(nx + 37, ny + 11) - .5;
      const bendY = valueNoise(nx - 19, ny + 43) - .5;
      const canopy = fbm(nx + bendX * 1.5, ny + bendY * 1.5, 3);
      const detail = valueNoise(x * .17 + offsetY, y * .17 + offsetX);
      const cover = canopy + (detail - .5) * .19;
      if (cover < .61 || detail < .19 || rand() < .12) continue;
      tiles[index] = T.TREE;
      amount[index] = 1;
      patchOf[index] = patches.length;
      patches.push({ res: 'wood', idxs: [index], total: WOOD_PER_TREE, max: WOOD_PER_TREE });
    }
  }
}

function addOil(seed, tiles, spawn) {
  const rand = mulberry32(seed ^ 0x352ab77c);
  const deposits = {};
  const candidates = [];
  const suitable = new Set();
  for (let y = 1; y < MAP_H - 1; y++) {
    for (let x = 1; x < MAP_W - 1; x++) {
      const index = y * MAP_W + x;
      if (tiles[index] !== T.GRASS || Math.hypot(x - spawn.x, y - spawn.y) < 14) continue;
      let dry = true;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (tiles[index + dy * MAP_W + dx] === T.WATER) dry = false;
        }
      }
      if (!dry) continue;
      candidates.push({ x, y, index });
      suitable.add(index);
    }
  }

  const anchors = [];
  const target = 10 + Math.floor(rand() * 3);
  while (anchors.length < target && candidates.length) {
    const pick = Math.floor(rand() * candidates.length);
    const anchor = candidates[pick];
    candidates[pick] = candidates[candidates.length - 1];
    candidates.pop();
    // Afstand tussen de centra voorkomt dat afzonderlijke groepen samenvloeien.
    if (anchors.some(({ x, y }) => Math.hypot(x - anchor.x, y - anchor.y) < 34)) continue;
    const group = pickOilGroup(anchor, suitable, rand);
    if (group.length < 3) continue;
    anchors.push(anchor);
    for (const { index } of group) {
      tiles[index] = T.OIL;
      deposits[index] = 18 + Math.floor(rand() * 15);
    }
  }
  return deposits;
}

function pickOilGroup(anchor, suitable, rand) {
  const group = [anchor];
  const count = 3 + Math.floor(rand() * 2);
  const neighbors = [];
  for (let y = Math.max(1, anchor.y - 7); y <= Math.min(MAP_H - 2, anchor.y + 7); y++) {
    for (let x = Math.max(1, anchor.x - 7); x <= Math.min(MAP_W - 2, anchor.x + 7); x++) {
      const index = y * MAP_W + x;
      if (suitable.has(index)) neighbors.push({ x, y, index });
    }
  }

  while (group.length < count && neighbors.length) {
    const pick = Math.floor(rand() * neighbors.length);
    const field = neighbors[pick];
    neighbors[pick] = neighbors[neighbors.length - 1];
    neighbors.pop();
    // Laat ruimte tussen de 3×3-pumpjacks.
    if (group.some(({ x, y }) => Math.max(Math.abs(x - field.x), Math.abs(y - field.y)) < 4)) continue;
    group.push(field);
  }
  return group;
}

function ensureStarterOre(tiles, amount, spawn, resIds, angles) {
  const start = spawn.y * MAP_W + spawn.x;
  const reachable = [start];
  const seen = new Set(reachable);
  const ores = new Set();
  const grass = [];
  for (const index of reachable) {
    const x = index % MAP_W, y = Math.floor(index / MAP_W);
    if (tiles[index] === T.GRASS && Math.hypot(x - spawn.x, y - spawn.y) >= 3) grass.push(index);
    else if (tiles[index] >= T.COAL && tiles[index] <= T.STONE) ores.add(tiles[index]);
    for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
      const next = ny * MAP_W + nx;
      if (nx < 0 || nx >= MAP_W || ny < 0 || ny >= MAP_H || seen.has(next) ||
          Math.hypot(nx - spawn.x, ny - spawn.y) >= 10 || tiles[next] === T.WATER) continue;
      seen.add(next);
      reachable.push(next);
    }
  }

  for (const [i, id] of resIds.entries()) {
    const code = RES[id].code;
    if (ores.has(code)) continue;
    const targetX = spawn.x + Math.cos(angles[i]) * 7;
    const targetY = spawn.y + Math.sin(angles[i]) * 7;
    let best = -1, distance = Infinity;
    for (const index of grass) {
      if (tiles[index] !== T.GRASS) continue;
      const d = Math.hypot(index % MAP_W - targetX, Math.floor(index / MAP_W) - targetY);
      if (d < distance) { best = index; distance = d; }
    }
    if (best >= 0) {
      tiles[best] = code;
      amount[best] = 1;
    }
  }
}

function cliffShape(rand, large) {
  if (!large) {
    const length = 7 + Math.floor(rand() * 5);
    const bend = rand() < .5 ? -1 : 1;
    return {
      points: [[-length / 2, bend], [-2, 0], [1, 0], [3, -bend], [length / 2, -2 * bend]],
      entrance: [],
    };
  }

  const width = 8 + Math.floor(rand() * 6);
  const depth = 6 + Math.floor(rand() * 4);
  const mouth = .62 + rand() * .14;
  const points = [];
  for (let i = 0; i <= 21; i++) {
    const angle = mouth + (2 * Math.PI - 2 * mouth) * i / 21;
    const jagged = (rand() - .5) * 1.6;
    points.push([Math.cos(angle) * (width + jagged), Math.sin(angle) * (depth + jagged)]);
  }

  const entrance = [];
  for (let x = -3; x <= width + 3; x++) {
    for (let y = -2; y <= 2; y++) entrance.push([x, y]);
  }
  return { points, entrance };
}

function addCliffs(rand, seed, openGround, place, reserved) {
  const formations = [];
  const directions = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  for (let attempt = 0; attempt < 3000 && formations.length < 10; attempt++) {
    const x = 5 + Math.floor(rand() * (MAP_W - 10));
    const y = 5 + Math.floor(rand() * (MAP_H - 10));
    if (!openGround(x, y) || formations.some(c => Math.hypot(x - c.x, y - c.y) < 48)) continue;
    const [dx, dy] = directions[Math.floor(rand() * directions.length)];
    const { points, entrance } = cliffShape(rand, formations.length < 2);
    const project = ([a, b]) => [x + Math.round(a * dx - b * dy), y + Math.round(a * dy + b * dx)];
    const passage = entrance.map(project);
    if (!passage.every(([px, py]) => openGround(px, py))) continue;
    const access = new Set(passage.map(([px, py]) => py * MAP_W + px));

    const line = new Set();
    let [tx, ty] = project(points[0]);
    for (const point of points) {
      const [endX, endY] = project(point);
      const steps = Math.max(Math.abs(endX - tx), Math.abs(endY - ty), 1);
      const startX = tx, startY = ty;
      line.add(ty * MAP_W + tx);
      for (let i = 1; i <= steps; i++) {
        const nextX = Math.round(startX + (endX - startX) * i / steps);
        const nextY = Math.round(startY + (endY - startY) * i / steps);
        // Verbind diagonale stappen via een gedeelde tegelrand.
        if (nextX !== tx && nextY !== ty) line.add(ty * MAP_W + nextX);
        line.add(nextY * MAP_W + nextX);
        tx = nextX;
        ty = nextY;
      }
    }

    // Controleer ook de echte coördinaten rond de kaartrand. Het centrum
    // moet ruim genoeg binnen de kaart liggen voor de volledige formatie.
    if (x < 15 || y < 15 || x >= MAP_W - 15 || y >= MAP_H - 15) continue;
    const cliff = [...line];
    if (cliff.some(index => access.has(index) || !openGround(index % MAP_W, Math.floor(index / MAP_W)))) continue;

    const wider = new Set(cliff);
    for (const index of cliff) {
      const gx = index % MAP_W, gy = Math.floor(index / MAP_W);
      if (valueNoise(gx * .19 + seed, gy * .19) < .49) continue;
      const pushX = Math.abs(gx - x) > Math.abs(gy - y);
      const lx = gx + (pushX ? Math.sign(gx - x) : 0);
      const ly = gy + (pushX ? 0 : Math.sign(gy - y));
      const ledge = ly * MAP_W + lx;
      if (openGround(lx, ly) && !access.has(ledge)) wider.add(ledge);
    }
    const entrances = [...access];
    if (!place([...wider], T.CLIFF, entrances) &&
        (wider.size === cliff.length || !place(cliff, T.CLIFF, entrances))) continue;
    for (const index of entrances) reserved.add(index);
    formations.push({ x, y });
  }
}

function addLandforms(seed, tiles, amount, patchOf, patches, spawn, oil) {
  const rand = mulberry32(seed ^ 0x6a34df18);
  const rockLoot = new Map();
  const reserved = new Set();
  for (const index of Object.keys(oil).map(Number)) {
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) reserved.add(index + dy * MAP_W + dx);
    }
  }

  const queue = new Int32Array(tiles.length);
  const seen = new Uint32Array(tiles.length);
  let search = 0;
  function reachableLand() {
    search++;
    let count = 0;
    function visit(index) {
      const code = tiles[index];
      if (seen[index] === search || blocksTravel(code)) return;
      seen[index] = search;
      queue[count++] = index;
    }
    visit(spawn.y * MAP_W + spawn.x);
    for (let head = 0; head < count; head++) {
      const index = queue[head];
      if (index % MAP_W > 0) visit(index - 1);
      if (index % MAP_W < MAP_W - 1) visit(index + 1);
      if (index >= MAP_W) visit(index - MAP_W);
      if (index < tiles.length - MAP_W) visit(index + MAP_W);
    }
    return count;
  }

  let reachable = reachableLand();
  function place(indices, code, entrances = []) {
    for (const index of indices) tiles[index] = code;
    const remaining = reachableLand();
    if (remaining === reachable - indices.length && entrances.every(index => seen[index] === search)) {
      reachable = remaining;
      return true;
    }
    // Laat elke voordien bereikbare landtegel bereikbaar via een omweg.
    for (const index of indices) tiles[index] = T.GRASS;
    return false;
  }

  function openGround(x, y) {
    if (x < 2 || y < 2 || x >= MAP_W - 2 || y >= MAP_H - 2) return false;
    const index = y * MAP_W + x;
    return tiles[index] === T.GRASS && !reserved.has(index) &&
      Math.hypot(x - spawn.x, y - spawn.y) >= 14;
  }

  addCliffs(mulberry32(seed ^ 0x3f28a416), seed, openGround, place, reserved);

  const offsets = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1]];
  const ores = ['coal', 'iron', 'copper'];
  let groups = 0;
  for (let attempt = 0; attempt < 1600 && groups < 165; attempt++) {
    const x = 2 + Math.floor(rand() * (MAP_W - 4));
    const y = 2 + Math.floor(rand() * (MAP_H - 4));
    if (!openGround(x, y)) continue;
    const edges = [[-3, 0], [3, 0], [0, -3], [0, 3]];
    if (edges.filter(([dx, dy]) => openGround(x + dx, y + dy)).length < 3) continue;
    const origin = y * MAP_W + x;
    const large = rand() < .24 && openGround(x + 1, y) &&
      openGround(x, y + 1) && openGround(x + 1, y + 1);
    const rocks = large ? [[origin, origin + 1, origin + MAP_W, origin + MAP_W + 1]] : [[origin]];
    if (!large) {
      const neighbors = offsets.filter(([dx, dy]) => openGround(x + dx, y + dy));
      const size = 1 + Math.floor(rand() * 3);
      while (rocks.length < size && neighbors.length) {
        const [[dx, dy]] = neighbors.splice(Math.floor(rand() * neighbors.length), 1);
        rocks.push([(y + dy) * MAP_W + x + dx]);
      }
    }
    if (!place(rocks.flat(), T.ROCK)) continue;
    for (const idxs of rocks) {
      const stone = large ? 16 + Math.floor(rand() * 13) : 4 + Math.floor(rand() * 5);
      const ore = ores[Math.floor(rand() * ores.length)];
      for (const index of idxs) {
        amount[index] = 1;
        patchOf[index] = patches.length;
      }
      rockLoot.set(patches.length, { id: ore, n: large ? 3 + Math.floor(rand() * 4) : 1 + Math.floor(rand() * 3) });
      patches.push({ res: 'stone', idxs, total: stone, max: stone });
    }
    groups++;
  }
  return rockLoot;
}

function addVegetation(seed, tiles) {
  const rand = mulberry32(seed ^ 0x31a7de19);
  const vegetation = new Uint8Array(tiles.length);
  const offsetX = rand() * 1000, offsetY = rand() * 1000;
  for (let index = 0; index < tiles.length; index++) {
    if (tiles[index] !== T.GRASS) continue;
    const x = index % MAP_W, y = Math.floor(index / MAP_W);
    const cover = valueNoise(x * .045 + offsetX, y * .045 + offsetY);
    const edge = (x > 0 && tiles[index - 1] === T.TREE) ||
      (x + 1 < MAP_W && tiles[index + 1] === T.TREE) ||
      tiles[index - MAP_W] === T.TREE || tiles[index + MAP_W] === T.TREE;
    const chance = rand();
    if (chance < .015 + cover * .09 + (edge ? .06 : 0)) vegetation[index] = 2;
    else if (chance < .09 + cover * .37 + (edge ? .10 : 0)) vegetation[index] = 1;
  }
  return vegetation;
}

function generateWorld(seed) {
  const rand = mulberry32(seed);
  const tiles = new Array(MAP_W * MAP_H).fill(T.GRASS);
  const amount = new Float32Array(MAP_W * MAP_H); // overgebleven erts per tegel

  // 1) water via fractal noise — GROTE vijvers, geen kleine poeltjes.
  //    Lage frequentie + minder octaven → gladde, brede vormen (vijvers
  //    van tientallen tegels); lage drempel → weinig water.
  const waterFrequency = 0.08;
  const ox = rand() * 1000, oy = rand() * 1000;
  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      const n = fbm((x + ox) * waterFrequency, (y + oy) * waterFrequency, 3);
      if (n < 0.30) tiles[y * MAP_W + x] = T.WATER;
    }
  }

  // 2) zoek een droge spawnteegel bij het midden
  const cx = Math.floor(MAP_W / 2), cy = Math.floor(MAP_H / 2);
  let spawn = null;
  outer:
  for (let r = 0; r < Math.max(MAP_W, MAP_H); r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const x = cx + dx, y = cy + dy;
        if (x < 2 || y < 2 || x >= MAP_W - 2 || y >= MAP_H - 2) continue;
        if (tiles[y * MAP_W + x] === T.GRASS) { spawn = { x, y }; break outer; }
      }
    }
  }
  if (!spawn) spawn = { x: cx, y: cy };

  // 3) resource-velden: per resource enkele golvende "bulten"
  //    alleen resources met een tegel-code (smelt-producten zoals ingots komen
  //    niet in de wereld; die bestaan alleen als item).
  const fields = [];
  const resIds = Object.keys(RES).filter((id) => RES[id].code != null && RES[id].code !== T.TREE);
  // Bult-centra spreiden: een nieuw centrum mag minstens MIN_FIELD_DIST van
  // elk bestaande centrum staan (rejection sampling met retry-cap).
  const MIN_FIELD_DIST = 15;
  const placeCenter = () => {
    for (let tries = 0; tries < 50; tries++) {
      const x = 4 + rand() * (MAP_W - 8);
      const y = 4 + rand() * (MAP_H - 8);
      let ok = true;
      for (const f of fields) {
        if (Math.hypot(x - f.cx, y - f.cy) < MIN_FIELD_DIST) { ok = false; break; }
      }
      if (ok) return { x, y };
    }
    // map bijna vol met centra → terugval op willekeurig
    return { x: rand() * MAP_W, y: rand() * MAP_H };
  };
  const addField = (id) => {
    const center = placeCenter();
    fields.push({ id, cx: center.x, cy: center.y, r: 2.5 + rand() * 4.5 });
  };
  for (const id of resIds) {
    const count = 6 + Math.floor(rand() * 4);
    for (let i = 0; i < count; i++) addField(id);
  }
  // Eén extra veld per soort na de oorspronkelijke velden.
  for (const id of resIds) addField(id);

  // 4) Probeer elke ertssoort diagonaal rond de spawn te plaatsen.
  const angs = [Math.PI / 4, (3 * Math.PI) / 4, (5 * Math.PI) / 4, (7 * Math.PI) / 4];
  for (let i = 0; i < 4; i++) {
    fields.push({
      id: resIds[i],
      cx: spawn.x + Math.cos(angs[i]) * 7,
      cy: spawn.y + Math.sin(angs[i]) * 7,
      r: 3.2,
    });
  }

  // 5) pas de velden toe (water wint van erts)
  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      const idx = y * MAP_W + x;
      if (tiles[idx] === T.WATER) { amount[idx] = 0; continue; }
      let best = null, bestV = 0.5;
      for (const f of fields) {
        const d = Math.hypot(x - f.cx, y - f.cy);
        if (d >= f.r) continue;
        let v = 1 - d / f.r;
        v = v * v;
        const jitter = valueNoise(x * 0.6 + f.cx * 3.1, y * 0.6 + f.cy * 3.7);
        v *= 0.55 + 0.9 * jitter;
        if (v > bestV) { bestV = v; best = f.id; }
      }
      if (best) {
        tiles[idx] = RES[best].code;
        amount[idx] = 1;
      }
    }
  }

  ensureStarterOre(tiles, amount, spawn, resIds, angs);

  // 6) aaneengesloten ertsteegels groeperen in "velden" (patches).
  //    Een veld is één geheel: samen leeggekoald en samen verdwenen.
  const codeToRes = {};
  for (const id of Object.keys(RES)) codeToRes[RES[id].code] = id;
  const patchOf = new Int32Array(MAP_W * MAP_H).fill(-1);
  const patches = [];
  for (let start = 0; start < tiles.length; start++) {
    if (tiles[start] <= 1 || patchOf[start] !== -1) continue;
    const code = tiles[start];
    const res = codeToRes[code];
    const pid = patches.length;
    const idxs = [];
    const stack = [start];
    patchOf[start] = pid;
    while (stack.length) {
      const cur = stack.pop();
      idxs.push(cur);
      const cx = cur % MAP_W, cy = (cur / MAP_W) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cx + dx, ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H) continue;
        const ni = ny * MAP_W + nx;
        if (tiles[ni] === code && patchOf[ni] === -1) { patchOf[ni] = pid; stack.push(ni); }
      }
    }
    const total = idxs.length * TILE_ORE;
    patches.push({ res, idxs, total, max: total });
  }

  const oil = addOil(seed, tiles, spawn);
  addForests(seed, tiles, amount, patchOf, patches, spawn);
  const rockLoot = addLandforms(seed, tiles, amount, patchOf, patches, spawn, oil);

  return {
    seed,
    w: MAP_W,
    h: MAP_H,
    tiles,
    amount,
    spawn,
    patchOf,
    patches,
    oil,
    rockLoot,
    vegetation: addVegetation(seed, tiles),
  };
}

module.exports = { generateWorld, blocksTravel, MAP_W, MAP_H, T, RES, RES_COUNT: 5 };
