'use strict';

const SCIENCE = ['science_red', 'science_green'];
const TECHNOLOGIES = {
  automation: { name: 'Automation', units: 10, seconds: 10, packs: [SCIENCE[0]], requires: [], unlocks: ['autocrafter', 'inserter_long'] },
  logistics: { name: 'Logistics', units: 20, seconds: 15, packs: [SCIENCE[0]], requires: [], unlocks: ['underground', 'splitter'] },
  steel: { name: 'Steel processing', units: 50, seconds: 5, packs: [SCIENCE[0]], requires: [], unlocks: ['steel_plate'] },
  logistic_science: { name: 'Logistic science pack', units: 75, seconds: 5, packs: [SCIENCE[0]], requires: [], unlocks: [SCIENCE[1]] },
  fast_inserter: { name: 'Fast inserter', units: 30, seconds: 15, packs: [SCIENCE[0]], requires: [], unlocks: ['inserter_fast'] },
  advanced_material: { name: 'Advanced material processing', units: 75, seconds: 30, packs: SCIENCE, requires: ['steel', 'logistic_science'], unlocks: ['steel_furnace'] },
  automation_2: { name: 'Automation 2', units: 40, seconds: 15, packs: SCIENCE, requires: ['automation', 'steel', 'logistic_science'], unlocks: ['assembler2'] },
  logistics_2: { name: 'Logistics 2', units: 200, seconds: 30, packs: SCIENCE, requires: ['logistics', 'logistic_science'], unlocks: ['belt_fast', 'underground_fast', 'splitter_fast'] },
  toolbelt: { name: 'Toolbelt', units: 100, seconds: 30, packs: SCIENCE, requires: ['logistic_science'], unlocks: ['inventory_bonus'] },
  engine: { name: 'Engine', units: 100, seconds: 15, packs: SCIENCE, requires: ['steel', 'logistic_science'], unlocks: ['engine_unit'] },
  automobilism: { name: 'Automobilism', units: 100, seconds: 30, packs: SCIENCE, requires: ['logistics_2', 'engine'], unlocks: ['car'] },
  power_distribution: { name: 'Electric energy distribution', units: 120, seconds: 30, packs: SCIENCE, requires: ['steel', 'logistic_science'], unlocks: ['pole_medium', 'pole_big', 'iron_stick'] },
  fluid_handling: { name: 'Fluid handling', units: 50, seconds: 15, packs: SCIENCE, requires: ['automation_2', 'engine'], unlocks: ['storage_tank', 'fluid_pump'] },
  oil_processing: { name: 'Oil processing', units: 100, seconds: 30, packs: SCIENCE, requires: ['fluid_handling'], unlocks: ['pumpjack', 'oil_refinery', 'chemical_plant', 'basic_oil_processing'] },
  plastics: { name: 'Plastics', units: 200, seconds: 30, packs: SCIENCE, requires: ['oil_processing'], unlocks: ['plastic_bar'] },
  sulfur_processing: { name: 'Sulfur processing', units: 150, seconds: 30, packs: SCIENCE, requires: ['oil_processing'], unlocks: ['sulfur', 'sulfuric_acid'] },
  battery: { name: 'Battery', units: 150, seconds: 30, packs: SCIENCE, requires: ['sulfur_processing'], unlocks: ['battery'] },
  advanced_electronics: { name: 'Advanced electronics', units: 200, seconds: 15, packs: SCIENCE, requires: ['plastics'], unlocks: ['advanced_circuit'] },
  stack_inserter: { name: 'Stack inserter', units: 150, seconds: 30, packs: SCIENCE, requires: ['fast_inserter', 'logistics_2', 'advanced_electronics'], unlocks: ['inserter_stack'] },
  inserter_capacity: { name: 'Inserter capacity bonus', units: 250, seconds: 30, packs: SCIENCE, requires: ['stack_inserter'], unlocks: ['inserter_capacity'] },
};
const REQUIRED_TECH = Object.fromEntries(
  Object.entries(TECHNOLOGIES).flatMap(([tech, { unlocks }]) => unlocks.map((id) => [id, tech])),
);
const EPSILON = 1e-8;

class Research {
  constructor() {
    this.queue = [];
    this.progress = {};
    this.completed = new Set();
  }

  get active() {
    return this.queue[0];
  }

  lockedBy(id) {
    const tech = REQUIRED_TECH[id];
    return tech && !this.completed.has(tech) ? tech : null;
  }

  change(action, id) {
    if (!Object.prototype.hasOwnProperty.call(TECHNOLOGIES, id) || this.completed.has(id)) return false;
    const tech = TECHNOLOGIES[id];
    if (action === 'start') {
      if (!tech.requires.every((dependency) => this.completed.has(dependency))) return false;
      this.queue = [id, ...this.queue.filter((entry) => entry !== id)];
      return true;
    }
    if (action === 'queue') {
      for (const dependency of tech.requires) {
        if (!this.completed.has(dependency) && !this.queue.includes(dependency)) this.change('queue', dependency);
      }
      if (!this.queue.includes(id)) this.queue.push(id);
      return true;
    }
    if (action === 'remove' && this.queue.includes(id)) {
      const ready = new Set(this.completed);
      this.queue = this.queue.filter((entry) => {
        if (entry === id || !TECHNOLOGIES[entry].requires.every((dependency) => ready.has(dependency))) return false;
        ready.add(entry);
        return true;
      });
      return true;
    }
    return false;
  }

  work(lab, dt) {
    const id = this.active;
    if (!id) return false;
    const tech = TECHNOLOGIES[id];
    const slots = tech.packs.map((pack) => lab.science.find((slot) => slot.id === pack));
    const progress = this.progress[id] || 0;
    const amount = Math.min(dt / tech.seconds, tech.units - progress, ...slots.map((slot) => slot.n + slot.charge));
    if (amount <= EPSILON) return false;
    for (const slot of slots) {
      // Elke verpakking behoudt haar resterende lading bij stroomuitval of een projectwissel.
      const total = slot.n + slot.charge - amount;
      slot.n = Math.floor(total + EPSILON);
      slot.charge = total - slot.n > EPSILON ? total - slot.n : 0;
    }
    this.progress[id] = Math.min(tech.units, progress + amount);
    if (tech.units - this.progress[id] <= EPSILON) {
      this.progress[id] = tech.units;
      this.completed.add(id);
      this.queue.shift();
    }
    return true;
  }

  state() {
    return { queue: this.queue, progress: this.progress, completed: [...this.completed] };
  }
}

module.exports = { SCIENCE, TECHNOLOGIES, REQUIRED_TECH, Research };
