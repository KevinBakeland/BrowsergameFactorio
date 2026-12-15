'use strict';
// Run with WORLD_SEED=1337 on a freshly started server.
const assert = require('node:assert/strict');
const { once } = require('node:events');
const WebSocket = require('ws');
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const layout = [
  ['pump', 116, 66, 2],
  ['pipe', 117, 66, 0],
  ['pipe', 118, 66, 0],
  ['boiler', 119, 66, 2],
  ['pipe', 121, 66, 0],
  ['pipe', 122, 66, 0],
  ['generator', 123, 66, 0],
];

async function run({ power = false } = {}) {
  const ws = new WebSocket('ws://localhost:' + (process.env.PORT || 3000));
  const send = (message) => ws.send(JSON.stringify(message));
  let id, world, pos, inv, pipes, nets, cheat;
  const buildings = new Map();
  const updates = new Map();
  const errors = [];
  let gotSteamInWaterPipe = false;
  ws.on('message', (raw) => {
    const m = JSON.parse(raw);
    if (m.t === 'init') {
      id = m.you;
      world = m.world;
      pos = m.players.find((p) => p.id === id);
      inv = pos.inv;
    } else if (m.t === 'pos') {
      pos = m.players.find((p) => p.id === id) || pos;
    } else if (m.t === 'cheat') cheat = m.enabled;
    else if (m.t === 'inv') inv = m.inv;
    else if (m.t === 'place') buildings.set(m.b.x + ',' + m.b.y, m.b);
    else if (m.t === 'bupdate') updates.set(m.id, m);
    else if (m.t === 'nets') nets = m.nets;
    else if (m.t === 'perr') errors.push(m.msg);
    else if (m.t === 'belts') {
      pipes = m.pipes;
      for (const [, x, y] of layout.slice(1, 3)) {
        const pipe = buildings.get(x + ',' + y);
        if (pipes[pipe?.id]?.s) gotSteamInWaterPipe = true;
      }
    }
  });

  async function until(check, label, timeout = 8000) {
    const deadline = Date.now() + timeout;
    while (Date.now() < deadline) {
      if (errors.length) throw new Error(errors.join(', '));
      const result = check();
      if (result) return result;
      await sleep(55);
    }
    throw new Error(label);
  }

  async function walkTo(x, y) {
    try {
      await until(() => {
        const dx = x - pos.x, dy = y - pos.y;
        const mx = Math.abs(dx) > 0.18 ? Math.sign(dx) : 0;
        const my = Math.abs(dy) > 0.18 ? Math.sign(dy) : 0;
        send({ t: 'input', mx, my });
        return mx === 0 && my === 0;
      }, 'Kon het standpunt niet bereiken');
    } finally {
      send({ t: 'input', mx: 0, my: 0 });
    }
  }

  async function place([type, x, y, rot]) {
    send({ t: 'place', type, x, y, rot, free: true });
    return until(() => buildings.get(x + ',' + y), 'Niet geplaatst: ' + type);
  }

  try {
    await once(ws, 'open');
    send({ t: 'join', name: power ? 'ElekTest' : 'PipeTest' });
    await until(() => world, 'Geen wereld ontvangen');
    send({ t: 'chat', text: '/cheat' });
    await until(() => cheat, 'Bouwcheat niet actief');
    assert.equal(world.tiles[66 * world.w + 115], 1, 'Deze testopstelling verwacht wereldzaad 1337');
    assert.equal(world.tiles[95 * world.w + 125], 2, 'Kolenveld ontbreekt');

    await walkTo(125.5, 94.5);
    send({ t: 'mine', x: 125, y: 95 });
    const coalSlot = await until(() => {
      const slot = inv.slots.findIndex((s) => s?.id === 'coal' && s.n >= 4);
      return slot >= 0 ? { slot } : null;
    }, 'Geen kolen gemined');
    send({ t: 'stopmine' });
    send({ t: 'grab', slot: coalSlot.slot });
    await until(() => inv.cursor?.id === 'coal', 'Geen kolen op de cursor');

    await walkTo(120.5, 94.5);
    await walkTo(120.5, 65.5);
    const [, water1, water2, boiler, steam1, steam2, gen] = await placeLayout();
    const pole = power ? await place(['pole', 125, 65, 0]) : null;
    send({ t: 'dropslot', slot: 0, dst: { kind: 'm', id: boiler.id } });
    await until(() => updates.get(boiler.id)?.boiler?.water >= 1, 'Boiler ontvangt geen water');
    await until(() => updates.get(gen.id)?.gen?.steam >= 1, 'Generator ontvangt geen stoom');
    await until(() => [water1, water2].every((b) => pipes[b.id]?.w && pipes[b.id].wd === 0),
      'Water stroomt niet oostwaarts naar de boiler');
    await until(() => [steam1, steam2].every((b) => pipes[b.id]?.s && pipes[b.id].sd === 0),
      'Stoom stroomt niet oostwaarts naar de generator');
    assert.equal(gotSteamInWaterPipe, false, 'Stoom belandt in de waterleiding');
    console.log('PASS pomp, waterleiding, boiler, stoomleiding en generator');

    if (pole) {
      assert.equal(updates.get(gen.id)?.gen?.net, pole.net);
      await until(() => nets?.[pole.net] > 0, 'Het stroomnet laadt niet op');
      send({ t: 'demolish', x: pole.x, y: pole.y });
      await until(() => updates.get(gen.id)?.gen?.net === null && Object.keys(nets || {}).length === 0,
        'Het stroomnet blijft bestaan nadat de paal is gesloopt');
      console.log('PASS generator laadt het stroomnet, sloop verwijdert het net');
    }
  } finally {
    ws.close();
  }

  async function placeLayout() {
    const placed = [];
    for (const building of layout) placed.push(await place(building));
    return placed;
  }
}

function report(error) {
  console.error(error.message);
  process.exitCode = 1;
}

if (require.main === module) run().catch(report);
module.exports = { run, report };
