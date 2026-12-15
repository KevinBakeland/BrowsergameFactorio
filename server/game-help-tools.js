'use strict';

const fs = require('node:fs');
const path = require('node:path');

const MAX_REQUESTS = 4;
const MAX_CALLS = 6;
const MAX_SECTION = 1800;
const APPROVED_DOCS = {
  bedienen: 'bediening.md',
  fabriek: 'fabriek.md',
};

function normalize(text) {
  return text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, ' ').trim();
}

function loadGameDocs() {
  const documents = new Map();
  for (const [id, file] of Object.entries(APPROVED_DOCS)) {
    const markdown = fs.readFileSync(path.join(__dirname, '..', 'game-docs', file), 'utf8');
    const [introduction, ...parts] = markdown.split(/^## +/m);
    const title = /^# +(.+)$/m.exec(introduction)?.[1].trim();
    if (!title || !parts.length) throw new Error('Spelhandleiding mist een titel of secties: ' + file);
    const sections = new Map();
    for (const part of parts) {
      const [heading, ...lines] = part.trim().split(/\r?\n/);
      const section = normalize(heading).replace(/ /g, '-');
      const text = lines.join('\n').trim();
      if (!section || !text || sections.has(section) || text.length > MAX_SECTION) {
        throw new Error('Ongeldige sectie in spelhandleiding: ' + file + ' / ' + heading);
      }
      sections.set(section, { id, title, section, heading: heading.trim(), text });
    }
    documents.set(id, sections);
  }
  return documents;
}

function searchDocs(documents, query) {
  const ignored = new Set(['hoe', 'wat', 'waar', 'wanneer', 'waarom', 'welke', 'kan', 'moet', 'maak', 'voor', 'een', 'het', 'met', 'van', 'and', 'the', 'for', 'how', 'can']);
  const terms = [...new Set(normalize(query).split(' ').filter(term => term.length >= 2 && !ignored.has(term)))];
  const matches = [];
  for (const sections of documents.values()) {
    for (const { id, title, section, heading, text } of sections.values()) {
      const header = normalize(title + ' ' + heading);
      const body = normalize(text);
      let score = 0;
      for (const term of terms) {
        if (header.includes(term)) score += 3;
        if (body.includes(term)) score++;
      }
      if (!score) continue;
      const preview = text.replace(/\s+/g, ' ');
      matches.push({ score, id, title, section, heading, preview: preview.length > 200 ? preview.slice(0, 197) + '...' : preview });
    }
  }
  matches.sort((a, b) => b.score - a.score);
  return matches.slice(0, 4).map(({ score, ...match }) => match);
}

function createGameTools({ player, recipes, names, lockedBy, documents }) {
  const name = id => names[id] || id;
  const item = (id, count) => ({ id, name: name(id), count });
  return {
    get_player_state: {
      description: 'Read the current player’s inventory, held item and tile coordinates. Call again for fresh data.',
      args: {},
      run() {
        const counts = new Map();
        for (const slot of player.inv.slots) {
          if (slot) counts.set(slot.id, (counts.get(slot.id) || 0) + slot.n);
        }
        const held = player.inv.cursor;
        return {
          position: { x: Math.floor(player.x), y: Math.floor(player.y) },
          inventory: [...counts].map(([id, n]) => item(id, n)),
          held: held ? item(held.id, held.n) : null,
        };
      },
    },
    get_recipe: {
      description: 'Read one Fabriek.io crafting recipe, including quantities and any required research.',
      args: { item: 100 },
      run({ item: query }) {
        const target = normalize(query);
        const id = Object.keys(recipes).find(key => normalize(key) === target || normalize(name(key)) === target);
        if (!id) return { error: 'Geen craftingrecept gevonden voor dit item.' };
        const { inputs, output, machineOnly } = recipes[id];
        return {
          ingredients: Object.entries(inputs).map(([id, n]) => item(id, n)),
          output: item(output.id, output.n),
          machineOnly: Boolean(machineOnly),
          requiredResearch: lockedBy(id) || null,
        };
      },
    },
    search_docs: {
      description: 'Search approved Fabriek.io game guides by keyword. Use short keywords in Dutch when possible.',
      args: { query: 160 },
      run: ({ query }) => ({ matches: searchDocs(documents, query) }),
    },
    read_doc: {
      description: 'Read one section from an approved Fabriek.io game guide using the IDs from search_docs.',
      args: { id: 64, section: 96 },
      run({ id, section }) {
        return documents.get(id)?.get(section) || { error: 'Handleiding of sectie niet gevonden.' };
      },
    },
  };
}

function toolDescription([name, tool]) {
  const properties = Object.fromEntries(Object.entries(tool.args).map(([key, maxLength]) =>
    [key, { type: 'string', minLength: 1, maxLength }]));
  return {
    type: 'function',
    function: {
      name, description: tool.description,
      parameters: { type: 'object', properties, required: Object.keys(tool.args), additionalProperties: false },
    },
  };
}

function dispatch(tools, name, raw) {
  if (!Object.prototype.hasOwnProperty.call(tools, name)) return { error: 'Onbekende speltool.' };
  const tool = tools[name];
  let args;
  try {
    args = JSON.parse(raw);
  } catch {
    return { error: 'Ongeldige toolargumenten.' };
  }
  const keys = Object.keys(tool.args);
  if (!args || typeof args !== 'object' || Array.isArray(args) ||
      Object.keys(args).length !== keys.length ||
      !keys.every(key => typeof args[key] === 'string' && args[key].trim() && args[key].length <= tool.args[key])) {
    return { error: 'Ongeldige toolargumenten.' };
  }
  return tool.run(Object.fromEntries(keys.map(key => [key, args[key].trim()])));
}

async function answerWithTools(messages, { tools, request, onTool = () => {}, signal }) {
  const conversation = [...messages];
  const definitions = Object.entries(tools).map(toolDescription);
  const sources = new Set();
  const ids = new Set();
  for (let round = 0; round < MAX_REQUESTS; round++) {
    if (signal?.aborted) throw new Error('Aanvraag afgebroken.');
    const { message, finish_reason: reason } = await request(conversation, { tools: definitions, signal });
    if (signal?.aborted) throw new Error('Aanvraag afgebroken.');
    if (reason !== 'stop' && reason !== 'tool_calls') throw new Error('Onvolledig modelantwoord.');
    const calls = message?.tool_calls ?? [];
    if (!Array.isArray(calls)) throw new Error('Ongeldige toolaanvraag.');
    if (!calls.length) {
      if (reason !== 'stop' || typeof message?.content !== 'string' || !message.content.trim()) {
        throw new Error('Geen volledig modelantwoord.');
      }
      return { text: message.content.trim(), sources: [...sources] };
    }
    if (round + 1 >= MAX_REQUESTS || ids.size + calls.length > MAX_CALLS) {
      throw new Error('Toolbudget bereikt.');
    }

    const toolCalls = calls.map(({ id, type, function: call }) => {
      if (type !== 'function' || typeof id !== 'string' || !id || id.length > 128 || ids.has(id) ||
          typeof call?.name !== 'string' || call.name.length > 100 || typeof call.arguments !== 'string' || call.arguments.length > 2048) {
        throw new Error('Ongeldige toolaanvraag.');
      }
      ids.add(id);
      return { id, type, function: { name: call.name, arguments: call.arguments } };
    });
    conversation.push({ role: 'assistant', content: typeof message.content === 'string' ? message.content : null, tool_calls: toolCalls });
    for (const { id, function: { name, arguments: raw } } of toolCalls) {
      const result = dispatch(tools, name, raw);
      if (name === 'read_doc' && !result.error) sources.add(result.title + ' — ' + result.heading);
      onTool(name, result);
      conversation.push({ role: 'tool', tool_call_id: id, content: JSON.stringify(result) });
    }
  }
}

module.exports = { answerWithTools, createGameTools, loadGameDocs };
