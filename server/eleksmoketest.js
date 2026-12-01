'use strict';
// Smoke test elektriciteitsketen: pomp -> pijp -> boiler -> generator -> stroompaal.
// Run: node server/eleksmoketest.js  (server moet draaien op localhost:3000)

const WebSocket = require('ws');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const ws = new WebSocket('ws://localhost:3000');
let world = null;
const byId = new Map(); // id -> laatste known-state
let nets = {};
let failures = 0;
function check(cond, label) {
  console.log((cond ? '  PASS' : '  FAIL') + ' — ' + label);
  if (!cond) failures++;
}

ws.on('message', (buf) => {
  const m = JSON.parse(buf.toString());
  if (m.t === 'init' && m.world) {
    world = m.world;
    for (const b of m.buildings || []) byId.set(b.id, { ...b });
  }
  if (m.t === 'place' && m.b) byId.set(m.b.id, { ...m.b });
  if (m.t === 'bupdate') {
    const cur = byId.get(m.id) || { id: m.id };
    if (m.boiler) cur.boiler = m.boiler;
    if (m.gen) cur.gen = m.gen;
    if (m.pole) cur.pole = m.pole;
    byId.set(m.id, cur);
  }
  if (m.t === 'nets') nets = m.nets || {};
});
ws.on('open', () => ws.send(JSON.stringify({ t: 'join', name: 'ElekTest' })));

(async () => {
  await sleep(800);
  if (!world) { console.error('FAIL: geen init/world'); process.exit(1); }
  const W = world.w, H = world.h, K = (x, y) => y * W + x;
  const inB = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
  const isWater = (x, y) => inB(x, y) && world.tiles[K(x, y)] === 1;

  // zoek: water tegel + 4 buur-gras + rechte landbaan van 14 tegels vanaf de grasbuur
  const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  let plan = null;
  outer:
  for (let wy = 0; wy < H; wy++) {
    for (let wx = 0; wx < W; wx++) {
      if (!isWater(wx, wy)) continue;
      for (const [dx, dy] of DIRS) {
        const lx = wx + dx, ly = wy + dy;              // landhelft van de pomp
        if (!inB(lx, ly) || isWater(lx, ly)) continue;
        // baan: p[i] = (lx + dx*(i+1), ly + dy*(i+1)) voor i=1..13 (pijp), 14 (boiler), 15/16 (gen/paal)
        let ok = true;
        for (let i = 2; i <= 16; i++) {
          const tx = lx + dx * i, ty = ly + dy * i;
          if (!inB(tx, ty) || isWater(tx, ty)) { ok = false; break; }
        }
        if (ok) { plan = { lx, ly, dx, dy }; break outer; }
      }
    }
  }
  check(!!plan, 'geschikte locatie gevonden (water + rechte landbaan)');
  if (!plan) { ws.close(); process.exit(1); }

  const place = (type, x, y, rot) => ws.send(JSON.stringify({ t: 'place', type, x, y, rot }));
  const p = (i) => ({ x: plan.lx + plan.dx * i, y: plan.ly + plan.dy * i });
  const [dxr, dyr] = DIRS.indexOf([plan.dx, plan.dy]) !== -1 ? [plan.dx, plan.dy] : [plan.dx, plan.dy];
  const rot = DIRS.findIndex(([a, b]) => a === plan.dx && b === plan.dy);

  place('pump', plan.lx, plan.ly, rot);
  await sleep(120);
  for (let i = 2; i <= 13; i++) { const c = p(i); place('pipe', c.x, c.y, rot); await sleep(40); }
  const bc = p(14); place('boiler', bc.x, bc.y);
  await sleep(120);
  const gc = p(15); place('generator', gc.x, gc.y);
  const pc = p(16); place('pole', pc.x, pc.y);
  await sleep(600);

  const boiler = [...byId.values()].find((b) => b.type === 'boiler');
  const gen = [...byId.values()].find((b) => b.type === 'generator');
  const pole = [...byId.values()].find((b) => b.type === 'pole');
  const pipe = [...byId.values()].find((b) => b.type === 'pipe');
  check(boiler && gen && pole && pipe, 'alle gebouwen geplaatst');

  // water moet in de pijpen/boiler belanden
  let gotWater = false;
  for (let i = 0; i < 40 && !gotWater; i++) {
    await sleep(500);
    gotWater = (boiler.boiler && boiler.boiler.water >= 1);
  }
  check(gotWater, 'pomp levert water aan de boiler (water=' + (boiler.boiler ? boiler.boiler.water : '?') + ')');

  // kool in de brandstofslot (dropTo slot 1)
  ws.send(JSON.stringify({ t: 'drop', target: { kind: 'm', id: boiler.id, slot: 1 }, n: 10 }));
  await sleep(400);
  // boiler: stoom produceren; generator: stoom opnemen en net laden
  let okSteam = false, okNet = false;
  for (let i = 0; i < 60 && !(okSteam && okNet); i++) {
    await sleep(500);
    okSteam = (boiler.boiler && (boiler.boiler.out ? boiler.boiler.out.n : 0) > 0) ||
              (gen.gen && gen.gen.steam > 0) ||
              (boiler.boiler && boiler.boiler.water === 0);
    okNet = Object.values(nets).some((e) => e > 0);
  }
  check(okSteam, 'boiler produceert stoom (water=' + (boiler.boiler ? boiler.boiler.water : '?') +
    ', out=' + JSON.stringify(boiler.boiler ? boiler.boiler.out : null) +
    ', gen.steam=' + (gen.gen ? gen.gen.steam : '?') + ')');
  check(gen && gen.gen && gen.gen.net != null, 'generator zit op een stroomnet (net=' + (gen.gen ? gen.gen.net : null) + ')');
  check(okNet, 'net heeft energie (nets=' + JSON.stringify(nets) + ')');

  ws.close();
  console.log(failures === 0 ? '\nElektrikiteits-smoke-tests geslaagd ✅' : '\n' + failures + ' failures ❌');
  process.exit(failures === 0 ? 0 : 1);
})();
