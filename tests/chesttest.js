'use strict';
// Run with WORLD_SEED=1337 on a freshly started server.
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { setTimeout: sleep } = require('node:timers/promises');
const WebSocket = require('ws');

async function run() {
  const ws = new WebSocket('ws://localhost:' + (process.env.PORT || 3000));
  const send = (message) => ws.send(JSON.stringify(message));
  const buildings = new Map();
  const updates = new Map();
  let playerId, pos, inv, dropped, serverError;

  ws.on('message', (raw) => {
    const m = JSON.parse(raw);
    if (m.t === 'init') {
      playerId = m.you;
      pos = m.players.find((p) => p.id === playerId);
      inv = pos.inv;
    } else if (m.t === 'pos') {
      pos = m.players.find((p) => p.id === playerId) || pos;
    } else if (m.t === 'inv') inv = m.inv;
    else if (m.t === 'drop') dropped = m.item;
    else if (m.t === 'place') buildings.set(m.b.type, m.b.id);
    else if (m.t === 'bupdate') updates.set(m.id, m);
    else if (m.t === 'perr') serverError = m.msg;
  });

  async function waitFor(condition, label) {
    const deadline = Date.now() + 5000;
    while (!condition()) {
      if (serverError) throw new Error(serverError);
      if (Date.now() >= deadline) throw new Error('Timeout: ' + label);
      await sleep(20);
    }
  }

  async function walkTo(x, y) {
    await waitFor(() => {
      const dx = x - pos.x, dy = y - pos.y;
      const mx = Math.abs(dx) > 0.14 ? Math.sign(dx) : 0;
      const my = Math.abs(dy) > 0.14 ? Math.sign(dy) : 0;
      send({ t: 'input', mx, my });
      return !mx && !my;
    }, 'loopt naar de invoerband');
  }

  function grab(id) {
    const slot = inv.slots.findIndex((stack) => stack?.id === id);
    assert.ok(slot >= 0, id + ' is aanwezig in de inventaris');
    send({ t: 'grab', slot });
  }

  try {
    await once(ws, 'open');
    send({ t: 'join', name: 'Kisttest' });
    await waitFor(() => pos, 'speler verbonden');
    await walkTo(125.5, 94.5);
    send({ t: 'mine', x: 125, y: 95 });
    await waitFor(() => inv.slots.some((stack) => stack?.id === 'coal'), 'kool gemijnd');
    send({ t: 'stopmine' });
    await walkTo(125.5, 93.5);
    send({ t: 'chat', text: '/cheat' });
    for (const [type, x] of [['chest', 123], ['burner_inserter', 124], ['belt', 125]]) {
      send({ t: 'place', type, x, y: 94, rot: 0, free: true });
    }
    await waitFor(() => buildings.size === 3, 'kist, arm en band geplaatst');
    grab('coal');
    send({ t: 'dropslot', dst: { kind: 'm', id: buildings.get('burner_inserter') }, slot: 0 });
    await waitFor(() => updates.get(buildings.get('burner_inserter'))?.burner.fuel > 0, 'arm heeft brandstof');

    await walkTo(125.5, 94.5);
    for (let attempt = 0; ; attempt++) {
      assert.ok(attempt < 10, 'oven kon niet op de invoerband worden neergelegd');
      dropped = null;
      grab('oven');
      send({ t: 'dropworld' });
      await waitFor(() => dropped, 'oven op de grond gelegd');
      if (Math.floor(dropped.x) === 125 && Math.floor(dropped.y) === 94) break;
      send({ t: 'pickup', id: dropped.id });
      await waitFor(() => inv.slots.some((stack) => stack?.id === 'oven'), 'oven teruggepakt');
    }
    const chest = buildings.get('chest');
    await waitFor(() => updates.get(chest)?.storage.some(Boolean), 'inserter vult kist vanuit de band');
    assert.deepEqual(updates.get(chest).storage.filter(Boolean), [{ id: 'oven', n: 1 }]);

    send({ t: 'grab', src: { kind: 'm', id: chest }, slot: 0 });
    await waitFor(() => inv.cursor, 'artikel uit de kist gepakt');
    assert.deepEqual(inv.cursor, { id: 'oven', n: 1 });
    console.log('PASS burner inserter bewaart het artikeltype van band naar kist');
  } finally {
    ws.close();
  }
}

run().catch((error) => { console.error(error); process.exitCode = 1; });
