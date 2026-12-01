'use strict';
// Eenmalige verifikatie fase 3c (pijpen: water-netprotectie + stroomrichting).
// Bouwt via WS: pomp -> waterlijn (3 pijpen) -> boiler -> stoomlijn (2 pijpen) -> generator.
// Geeft de boiler kolen mee (geleefd van de kaart) en kijkt ~40s naar de belts/bstate
// berichten. Verwacht:
//   1. waterlijn: water aan, NOOIT stoom (waterNet-bescherming, de oorspronkelijke bug)
//   2. boiler: krijgt water via de pijpen en produceert stoom
//   3. stoomlijn: stoom aan, richting sd = oost (naar generator)
//   4. waterlijn: richting wd = oost (naar boiler)
// Run: node server/pipetest.js   (server moet draaien op localhost:3000)
// LET OP: bouwt op vaste coördinaten; sloopt alles niet — slopen later via demolish of herstart.

const WebSocket = require('ws');
const ws = new WebSocket('ws://localhost:3000');

// --- layout (vast: seed 1337; watertegel (30,31) staat in de oostelijke waterblokkade,
// landhelft pomp (31,31); alles op gras — geverifieerd met een wereld-dumpscript)
const STAND = { x: 35.5, y: 30.5 };
const LAYOUT = [
  { type: 'pump', x: 31, y: 31, rot: 2 },      // tiles (31,31)+(30,31 water)
  { type: 'pipe', x: 32, y: 31, rot: 0 },
  { type: 'pipe', x: 33, y: 31, rot: 0 },
  { type: 'pipe', x: 34, y: 31, rot: 0 },      // waterlijn eind (aansluiting boiler)
  { type: 'boiler', x: 35, y: 31, rot: 2 },    // waterpoort W (rot-richting, naar pijp 34,31) · stoompoort O (naar pijp 37,31)
  { type: 'pipe', x: 37, y: 31, rot: 0 },
  { type: 'pipe', x: 38, y: 31, rot: 0 },      // stoomlijn eind (aansluiting generator)
  { type: 'generator', x: 39, y: 31, rot: 0 }, // 6 breed x 2 hoog: (39..44, 31..32) · stoompoorten W (naar pijp 38,31) + O
];
const WATER_LINE = [[32, 31], [33, 31], [34, 31]];
const STEAM_LINE = [[37, 31], [38, 31]];

const state = { joined: false, you: null, world: null, pos: null, inv: { slots: [], cursor: null } };
const pipeSeen = {};        // bId -> { w: bool ooit water, s: bool ooit stoom, wd: laatste, sd: laatste }
const boilerSeen = [];      // bstate snapshots boiler
const genSeen = [];
const placed = {};          // type -> {id, x, y}
let errors = [];

ws.on('message', (buf) => {
  const m = JSON.parse(buf.toString());
  if (m.t === 'init') {
    state.joined = true; state.you = m.you; state.world = m.world;
    const me = m.players.find((p) => p.id === m.you);
    state.pos = { x: me.x, y: me.y }; state.inv = me.inv;
  } else if (m.t === 'pos') {
    const me = m.players.find((p) => p.id === state.you);
    if (me) state.pos = { x: me.x, y: me.y };
  } else if (m.t === 'inv') {
    state.inv = m.inv;
  } else if (m.t === 'place' && m.b) {
    if (placed[m.b.type] === undefined) placed[m.b.type] = { id: m.b.id, x: m.b.x, y: m.b.y };
  } else if (m.t === 'belts') {
    for (const [id, st] of Object.entries(m.pipes || {})) {
      const rec = pipeSeen[id] || (pipeSeen[id] = { w: false, s: false, wd: null, sd: null });
      if (st.w) rec.w = true;
      if (st.s) rec.s = true;
      rec.wd = st.wd; rec.sd = st.sd;
    }
  } else if (m.t === 'bupdate') {
    if (m.boiler) boilerSeen.push(m.boiler);
    if (m.gen) genSeen.push(m.gen);
  } else if (m.t === 'perr') {
    errors.push(m.msg);
  }
});

const send = (obj) => ws.send(JSON.stringify(obj));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// naar (tx,ty) lopen via input-vector
async function walkTo(tx, ty, maxMs) {
  const t0 = Date.now();
  while (Date.now() - t0 < maxMs) {
    const dx = tx - state.pos.x, dy = ty - state.pos.y;
    if (Math.hypot(dx, dy) < 0.35) { send({ t: 'input', mx: 0, my: 0 }); return true; }
    send({ t: 'input', mx: Math.sign(dx), my: Math.abs(dy) > Math.abs(dx) ? Math.sign(dy) : 0 });
    await sleep(150);
  }
  return false;
}

function findCoal() {
  const { tiles, w } = state.world;
  let best = null, bd = 1e9;
  for (let y = 1; y < state.world.h - 1; y++) {
    for (let x = 1; x < state.world.w - 1; x++) {
      if (tiles[y * w + x] === 2) { // kolen
        const d = Math.hypot(x + 0.5 - state.pos.x, y + 0.5 - state.pos.y);
        if (d < bd) { bd = d; best = { x, y }; }
      }
    }
  }
  return best;
}

(async () => {
  ws.on('open', () => send({ t: 'join', name: 'PipeTest' }));
  await sleep(800);
  if (!state.joined) { console.log('FAIL — geen init'); process.exit(1); }
  console.log('aangesloten, spawn', state.pos.x.toFixed(1), state.pos.y.toFixed(1));

  const coal = findCoal();
  if (!coal) { console.log('FAIL — geen kolenveld gevonden op de kaart'); process.exit(1); }
  console.log('kolen op', coal.x, coal.y);
  // route via waypoints (server blokkeert beweging over water)
  await walkTo(Math.max(coal.x, 3), 15, 25000);
  await walkTo(coal.x + 0.5, coal.y + 0.5, 25000);
  send({ t: 'mine', x: coal.x, y: coal.y });
  console.log('mijn… (tot 20 kool, max 90s)');
  const t0 = Date.now();
  let coalN = 0;
  while (Date.now() - t0 < 90000) {
    coalN = (state.inv.slots || []).reduce((n, s) => n + (s && s.id === 'coal' ? s.n : 0), 0);
    if (state.inv.cursor && state.inv.cursor.id === 'coal') coalN += state.inv.cursor.n;
    if (coalN >= 20) break;
    await sleep(500);
  }
  send({ t: 'stopmine' });
  console.log('geleefd kool:', coalN);
  if (coalN < 10) { console.log('FAIL — te weinig kool'); process.exit(1); }

  // kool naar cursor
  const slot = (state.inv.slots || []).findIndex((s) => s && s.id === 'coal');
  if (slot < 0) { console.log('FAIL — geen kool in inventaris:', JSON.stringify(state.inv)); process.exit(1); }
  send({ t: 'grab', src: { kind: 'inv' }, slot });
  await sleep(500);
  console.log('cursor na grab:', JSON.stringify(state.inv && state.inv.cursor));

  // naar standpunt (via droge route: omlaag kolom 12, langs rij 29, dan naar doel)
  await walkTo(12, 22, 30000);
  await walkTo(12, 29, 30000);
  await walkTo(36, 29, 30000);
  await walkTo(STAND.x, STAND.y, 30000);
  if (Math.hypot(state.pos.x - STAND.x, state.pos.y - STAND.y) > 1.5) {
    console.log('WAARSCHUWING — niet op standpunt: ' + JSON.stringify(state.pos));
  }

  // layout plaatsen
  for (const m of LAYOUT) send({ t: 'place', type: m.type, x: m.x, y: m.y, rot: m.rot });
  await sleep(400);
  console.log('geplaatst:', JSON.stringify(placed));
  if (errors.length) console.log('perr-meldingen bij place:', JSON.stringify(errors));

  // kool de boiler in (slot 0 = kool; slot loopt TOPNIVEAU in het bericht, niet in dst)
  if (!placed.boiler) { console.log('FAIL — boiler niet geplaatst'); process.exit(1); }
  send({ t: 'dropslot', slot: 0, dst: { kind: 'm', id: placed.boiler.id } });
  await sleep(500);
  console.log('cursor na dropslot:', JSON.stringify(state.inv && state.inv.cursor), '| boiler kool:', boilerSeen.length ? boilerSeen[boilerSeen.length - 1].fuel : 'nog geen bupdate');

  // ~40s observeren
  console.log('observeren (40s) — stoommag in waterlijn mag NIET verschijnen…');
  const obs = Date.now();
  let last = '';
  while (Date.now() - obs < 40000) {
    const bl = boilerSeen[boilerSeen.length - 1];
    const gs = genSeen[genSeen.length - 1];
    const snap = bl ? `boiler water=${bl.water.toFixed(1)} stoomout=${bl.out ? bl.out.n.toFixed(1) : 0} kool=${bl.fuel}` : 'boiler: —';
    const g = gs ? `gen stoom=${gs.steam} net=${gs.net != null ? 'gekoppeld' : 'geen'}` : 'gen: —';
    if (snap + g !== last) { console.log('  t=' + ((Date.now() - obs) / 1000).toFixed(0) + 's ' + snap + ' | ' + g); last = snap + g; }
    await sleep(1000);
  }

  // --- evaluatie
  // map: pipe coördinaat -> bId via placed? pipeState keys zijn bIds; we kennen de
  // x,y van de pipes uit LAYOUT en de ids uit de place-broadcasts (alleen eerste per type).
  // Betere route: init heeft alle buildings — maar geplaatst ná init. Gebruik place-broadcasts:
  // die bevat x,y per gebouw; herstel per-type id-lijst via een tweede luister… Simpel:
  // we hebben pipeSeen per bId; identificeer via de 'place'-berichten die we nu niet
  // per-id loggen. Fix: pipeState-ids vergelijken met de volgorde van place-broadcasts.
  // In plaats daarvan: opnieuw luisteren is nodig — daarom loggen we hier ALLE place-b.
  // (placed[] heeft alleen de EERSTE per type; voor pijpen is dat onvoldoende.)
  let failures = 0;
  const check = (cond, label) => { console.log((cond ? 'PASS' : 'FAIL') + ' — ' + label); if (!cond) failures++; };

  // we hebben per type alleen het eerste id; maar pipeSeen bevat ALLE pipes van de wereld.
  // Eerst: via init-herinit (opnieuw join) alle building-ids met x,y halen.
  // Simpelst: nieuw ws joinen en de buildings-lijst uit init gebruiken
  // (handler registreren VÓÓR open, anders is init al weg).
  let init2 = null;
  const ws2 = new WebSocket('ws://localhost:3000');
  ws2.on('message', (d) => { const m = JSON.parse(d); if (m.t === 'init') init2 = m; });
  await new Promise((res) => ws2.on('open', () => { ws2.send(JSON.stringify({ t: 'join', name: 'PipeTest2' })); setTimeout(res, 800); }));
  if (!init2 || !Array.isArray(init2.buildings)) { console.log('FAIL — tweede init niet ontvangen'); process.exit(1); }
  ws2.close();
  const idByXY = {};
  for (const b of init2.buildings) idByXY[b.x + ',' + b.y] = b.id;

  const lineStats = (list, key) => {
    let anyFluid = false, everOther = false;
    for (const [x, y] of list) {
      const id = idByXY[x + ',' + y];
      const rec = id ? pipeSeen[id] : null;
      if (!rec) continue;
      const has = key === 'w' ? rec.w : rec.s;
      const other = key === 'w' ? rec.s : rec.w;
      if (has) anyFluid = true;
      if (other) everOther = true;
    }
    return { anyFluid, everOther };
  };
  const wres = lineStats(WATER_LINE, 'w');
  const sres = lineStats(STEAM_LINE, 's');

  check(wres.anyFluid, 'waterlijn is gevuld met water');
  check(!wres.everOther, 'waterlijn bevat NOOIT stoom (waterNet-bescherming)');
  check(sres.anyFluid, 'stoomlijn is gevuld met stoom');
  const lastBoiler = boilerSeen[boilerSeen.length - 1];
  const everSteam = boilerSeen.some((b) => b.out && b.out.n > 0);
  check(lastBoiler && lastBoiler.water > 5, 'boiler blijft water krijgen via de pijpen (' + (lastBoiler ? lastBoiler.water.toFixed(1) : 'n/a') + ')');
  check(everSteam, 'boiler produceert stoom (zie ooit out > 0)');
  const lastGen = genSeen[genSeen.length - 1];
  check(lastGen && lastGen.steam >= 1, 'generator krijgt stoom (' + (lastGen ? lastGen.steam : 'n/a') + ')');

  // richtingen: waterlijn oost (0) naar boiler; stoomlijn oost (0) naar generator
  const dirOf = (list) => {
    const dirs = [];
    for (const [x, y] of list) { const id = idByXY[x + ',' + y]; if (id && pipeSeen[id]) dirs.push(pipeSeen[id]); }
    return dirs;
  };
  const wdirs = dirOf(WATER_LINE).map((r) => r.wd);
  const sdirs = dirOf(STEAM_LINE).map((r) => r.sd);
  console.log('  waterlijn wd per pijp:', JSON.stringify(wdirs), ' | stoomlijn sd per pijp:', JSON.stringify(sdirs));
  check(wdirs.every((d) => d === 0 || d === null), 'waterlijn stroomt oostwaarts (wd=0)');
  check(sdirs.every((d) => d === 0 || d === null), 'stoomlijn stroomt oostwaarts (sd=0)');

  console.log(failures === 0 ? '\nALLE CHECKS PASS' : '\n' + failures + ' CHECKS GECRAKT');
  ws.close(); ws2.close();
  process.exit(failures === 0 ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });
