'use strict';

const { buildings, liquids, processes, fluidPorts } = require('../client/industry');

const types = new Set(['storage_tank', 'fluid_pump', 'pumpjack', 'oil_refinery', 'chemical_plant']);
const liquidIds = Object.keys(liquids);
const extraLiquids = liquidIds.slice(2);
const pipeCapacity = 100;
const tankCapacity = 25000;
const bufferCapacity = 200;
const eps = 1e-7;

function liquidOf(pipe) {
  return liquidIds.find((id) => (pipe?.[id] || 0) > eps);
}

function accepts(pipe, id) {
  return (!pipe.waterNet || id === 'water') && !liquidIds.some((other) => other !== id && (pipe[other] || 0) > eps);
}

function flow(pipe, id) {
  if (id === 'water') return pipe.fw;
  if (id === 'steam') return pipe.fs;
  return pipe.oilFlow[id] || (pipe.oilFlow[id] = [0, 0, 0, 0]);
}

function add(pipe, id, n, d) {
  if (!accepts(pipe, id)) return 0;
  const amount = Math.min(n, pipeCapacity - (pipe[id] || 0));
  if (amount <= eps) return 0;
  pipe[id] = (pipe[id] || 0) + amount;
  flow(pipe, id)[d] -= amount;
  return amount;
}

function take(pipe, id, n, d) {
  const amount = Math.min(n, pipe[id] || 0);
  if (amount <= eps) return 0;
  pipe[id] -= amount;
  flow(pipe, id)[d] += amount;
  return amount;
}

function initialize(b) {
  b.fluids = {};
  b.inputs = [];
  b.out = null;
  b.liquidOut = null;
  b.recipe = null;
  b.progress = 0;
  b.running = false;
  b.tank = null;
}

function state(b) {
  return {
    fluids: b.fluids, inputs: b.inputs, out: b.out, liquidOut: b.liquidOut,
    recipe: b.recipe, progress: b.progress, running: b.running, tank: b.tank, oilRate: b.oilRate,
  };
}

function portDirection(b, port) {
  const center = Math.floor(buildings[b.type].size / 2);
  const x = b.x + center - port.x, y = b.y + center - port.y;
  if (Math.abs(x) > Math.abs(y)) return x > 0 ? 0 : 2;
  return y > 0 ? 1 : 3;
}

function tick(b, dt, at) {
  b.running = false;
  const ports = fluidPorts(b).flatMap((port) => {
    const pipe = at(port.x, port.y);
    return pipe?.type === 'pipe' ? [{ ...port, pipe, d: portDirection(b, port) }] : [];
  });
  const volume = 60 * dt;
  if (b.type === 'storage_tank') {
    if (!b.tank?.n) {
      const first = ports.find(({ pipe }) => liquidOf(pipe));
      if (!first) return;
      b.tank = { id: liquidOf(first.pipe), n: 0 };
    }
    const { id } = b.tank;
    for (const { pipe, d } of ports) {
      const current = pipe[id] || 0;
      const pressure = Math.min(95, b.tank.n * .32);
      const delta = current - pressure;
      if (delta > eps) b.tank.n += take(pipe, id, Math.min(delta * .33, volume, tankCapacity - b.tank.n), d);
      else if (delta < -eps) b.tank.n -= add(pipe, id, Math.min(-delta * .33, volume, b.tank.n), d);
    }
    return;
  }
  if (!b.powered) return;
  if (b.type === 'fluid_pump') {
    const source = ports.find((port) => !port.output);
    const target = ports.find((port) => port.output);
    const id = liquidOf(source?.pipe);
    if (source && target && id) {
      const moved = add(target.pipe, id, Math.min(source.pipe[id], volume), target.d);
      take(source.pipe, id, moved, source.d);
      b.running = moved > eps;
    }
    return;
  }
  if (b.type === 'pumpjack') {
    const target = ports[0];
    if (target) b.running = add(target.pipe, 'crude_oil', (b.oilRate || 0) * dt, target.d) > eps;
    return;
  }
  const recipe = processes[b.recipe];
  if (b.liquidOut) {
    const target = ports.find((port) => port.output);
    if (target) {
      const { id, n } = b.liquidOut;
      b.liquidOut.n -= add(target.pipe, id, Math.min(n, volume), target.d);
      if (b.liquidOut.n <= eps) b.liquidOut = null;
    }
  }
  if (!recipe) return;
  for (const { id, pipe, d, output } of ports) {
    if (output || !id) continue;
    const buffered = b.fluids[id] || 0;
    b.fluids[id] = buffered + take(pipe, id, Math.min(volume, bufferCapacity - buffered), d);
  }

  const isLiquid = Boolean(liquids[recipe.output.id]);
  const result = isLiquid ? b.liquidOut : b.out;
  const cap = isLiquid ? bufferCapacity : 100;
  const canOutput = !result || (result.id === recipe.output.id && result.n + recipe.output.n <= cap);
  if (!canOutput || b.inputs.some((slot) => slot.n < recipe.inputs[slot.id]) ||
      Object.entries(recipe.fluids).some(([id, n]) => (b.fluids[id] || 0) + eps < n)) return;
  b.running = true;
  b.progress += dt;
  if (b.progress + eps < recipe.seconds) return;
  b.progress = 0;
  for (const slot of b.inputs) slot.n -= recipe.inputs[slot.id];
  for (const [id, n] of Object.entries(recipe.fluids)) b.fluids[id] = Math.max(0, b.fluids[id] - n);
  if (result) result.n += recipe.output.n;
  else if (isLiquid) b.liquidOut = { ...recipe.output };
  else b.out = { ...recipe.output };
}

function status(pipe) {
  const id = extraLiquids.find((id) => (pipe[id] || 0) > eps || pipe.oilFlow[id]?.some((n) => Math.abs(n) > eps));
  if (!id) return { f: null, fd: -1 };
  const flow = pipe.oilFlow[id] || [];
  const x = (flow[0] || 0) - (flow[2] || 0), y = (flow[1] || 0) - (flow[3] || 0);
  if (Math.max(Math.abs(x), Math.abs(y)) > .002) pipe.extraDirection = Math.abs(x) >= Math.abs(y) ? (x > 0 ? 0 : 2) : (y > 0 ? 1 : 3);
  return { f: id, fd: pipe.extraDirection ?? -1 };
}

module.exports = { types, liquidIds, liquidOf, accepts, flow, initialize, state, tick, status };
