'use strict';

const Industry = (() => {
  const steamPower = { boilerCycleMs: 2000, steamPerCycle: 10, boilerSteamCapacity: 100, energyPerSteam: 2, generatorPower: 5 };
  const buildings = {
    assembler2:    { name: 'Assembling machine 2', size: 3, inputs: { autocrafter: 1, basic_chip: 3, gear: 5, steel_plate: 2 }, ms: 500, power: 1.5 },
    belt_fast:     { name: 'Fast transport belt', size: 1, inputs: { belt: 1, gear: 5 }, ms: 500, belt: 'belt' },
    underground_fast: { name: 'Fast underground belt', size: 1, inputs: { underground: 2, gear: 40 }, ms: 2000, n: 2, belt: 'underground' },
    splitter_fast: { name: 'Fast splitter', size: 2, inputs: { splitter: 1, gear: 10, basic_chip: 10 }, ms: 2000, belt: 'splitter' },
    inserter_stack: { name: 'Stack inserter', size: 1, inputs: { inserter_fast: 1, gear: 15, basic_chip: 15, advanced_circuit: 1 }, ms: 500, power: 2.5 },
    car:            { name: 'Auto', size: 1, inputs: { engine_unit: 8, iron_ingot: 20, steel_plate: 5 }, ms: 2000 },
    pole_medium:    { name: 'Medium electric pole', size: 1, inputs: { iron_stick: 4, steel_plate: 2, copper_wire: 2 }, ms: 500 },
    pole_big:       { name: 'Big electric pole', size: 2, inputs: { iron_stick: 8, steel_plate: 5, copper_wire: 4 }, ms: 500 },
    storage_tank:   { name: 'Storage tank', size: 3, inputs: { iron_ingot: 20, steel_plate: 5 }, ms: 3000 },
    fluid_pump:     { name: 'Vloeistofpomp', size: 1, inputs: { engine_unit: 1, steel_plate: 1, pipe: 1 }, ms: 2000, power: 1 },
    pumpjack:       { name: 'Pumpjack', size: 3, inputs: { steel_plate: 5, gear: 10, basic_chip: 5, pipe: 10 }, ms: 5000, power: 2 },
    oil_refinery:   { name: 'Oil refinery', size: 5, inputs: { steel_plate: 15, gear: 10, stone_brick: 10, basic_chip: 10, pipe: 10 }, ms: 8000, power: 2 },
    chemical_plant: { name: 'Chemical plant', size: 3, inputs: { steel_plate: 5, gear: 5, basic_chip: 5, pipe: 5 }, ms: 5000, power: 1.5 },
  };
  const names = {
    engine_unit: 'Engine unit', iron_stick: 'IJzeren staafje', crude_oil: 'Ruwe olie', petroleum_gas: 'Petroleumgas',
    sulfuric_acid: 'Zwavelzuur', plastic_bar: 'Plastic', sulfur: 'Zwavel', battery: 'Batterij',
    advanced_circuit: 'Advanced circuit', basic_oil_processing: 'Basic oil processing',
    inventory_bonus: '+10 inventarisplaatsen', inserter_capacity: '+1 item per inserterbeweging',
  };
  const components = {
    engine_unit: { inputs: { steel_plate: 1, gear: 1, pipe: 2 }, output: { id: 'engine_unit', n: 1 }, ms: 10000, machineOnly: true },
    iron_stick: { inputs: { iron_ingot: 1 }, output: { id: 'iron_stick', n: 2 }, ms: 500 },
    advanced_circuit: { inputs: { basic_chip: 2, copper_wire: 4, plastic_bar: 2 }, output: { id: 'advanced_circuit', n: 1 }, ms: 6000 },
  };
  const processes = {
    basic_oil_processing: { machine: 'oil_refinery', seconds: 5, fluids: { crude_oil: 100 }, output: { id: 'petroleum_gas', n: 45 } },
    plastic_bar: { machine: 'chemical_plant', seconds: 1, inputs: { coal: 1 }, fluids: { petroleum_gas: 20 }, output: { id: 'plastic_bar', n: 2 } },
    sulfur: { machine: 'chemical_plant', seconds: 1, fluids: { water: 30, petroleum_gas: 30 }, output: { id: 'sulfur', n: 2 } },
    sulfuric_acid: { machine: 'chemical_plant', seconds: 1, inputs: { sulfur: 5, iron_ingot: 1 }, fluids: { water: 100 }, output: { id: 'sulfuric_acid', n: 50 } },
    battery: { machine: 'chemical_plant', seconds: 4, inputs: { iron_ingot: 1, copper_ingot: 1 }, fluids: { sulfuric_acid: 20 }, output: { id: 'battery', n: 1 } },
  };
  const liquids = { water: '#62b8df', steam: '#e0edeb', crude_oil: '#bd8d60', petroleum_gas: '#cf9cd7', sulfuric_acid: '#d2c958' };
  const poles = {
    pole: { reach: 4, coverage: 2 },
    pole_medium: { reach: 9, coverage: 3 },
    pole_big: { reach: 30, coverage: 2 },
  };
  const directions = [[1, 0], [0, 1], [-1, 0], [0, -1]];

  function beltKind(type) {
    return buildings[type]?.belt || type;
  }

  function fluidPorts(b) {
    const [dx, dy] = directions[b.rot];
    const size = buildings[b.type].size;
    const half = Math.floor(size / 2);
    const cx = b.x + half, cy = b.y + half;
    const end = half + 1;
    const input = (side, id) => ({ x: cx - dx * end - dy * side, y: cy - dy * end + dx * side, id, output: false });
    const output = (id) => ({ x: cx + dx * end, y: cy + dy * end, id, output: true });
    if (b.type === 'pumpjack') return [output('crude_oil')];
    if (b.type === 'fluid_pump') return [input(0), output()];
    if (b.type === 'storage_tank') return directions.map(([ix, iy]) => ({ x: cx + ix * end, y: cy + iy * end }));
    const recipe = processes[b.recipe];
    if (!recipe) return b.liquidOut ? [output(b.liquidOut.id)] : [];
    const ingredients = Object.keys(recipe.fluids);
    const ports = ingredients.map((id, i) => input(ingredients.length === 1 ? 0 : (i ? 1 : -1), id));
    const product = b.liquidOut?.id || recipe.output.id;
    if (liquids[product]) ports.push(output(product));
    return ports;
  }

  return { steamPower, buildings, names, components, processes, liquids, poles, beltKind, fluidPorts };
})();

if (typeof module !== 'undefined') module.exports = Industry;
