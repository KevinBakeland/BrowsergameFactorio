'use strict';

const assert = require('node:assert/strict');
const { gameHelp } = require('../server/game-help');
const { answerWithTools, createGameTools, loadGameDocs } = require('../server/game-help-tools');

const recipes = { oven: { inputs: { stone: 5 }, output: { id: 'oven', n: 1 } } };
const names = { stone: 'steen', oven: 'oven' };
const documents = loadGameDocs();
const toolsFor = player => createGameTools({ player, recipes, names, documents, lockedBy: () => null });

function toolCalls(...specs) {
  return {
    finish_reason: 'tool_calls',
    message: { content: null, tool_calls: specs.map(([id, name, args]) =>
      ({ id, type: 'function', function: { name, arguments: JSON.stringify(args) } })) },
  };
}

const stop = content => ({ finish_reason: 'stop', message: { content } });
const results = messages => messages.filter(message => message.role === 'tool').map(message => JSON.parse(message.content));

async function testPrivateChats() {
  const first = { x: 120.5, y: 90.5, inv: { slots: [{ id: 'stone', n: 2 }], cursor: null } };
  const second = { x: 60.5, y: 45.5, inv: { slots: [{ id: 'stone', n: 12 }], cursor: null } };
  const replies = new Map();
  let requests = 0;
  let observed = 0;
  const help = gameHelp('Spelhulp', (player, reply) => replies.set(player, reply), {
    apiKey: 'fixture-only',
    toolsFor,
    async request(messages, { tools }) {
      requests++;
      assert.equal(tools.length, 4);
      const question = messages.filter(message => message.role === 'user').at(-1).content;
      const toolResults = results(messages);
      if (!toolResults.length) {
        if (question === 'Eigen inventaris en oven') {
          return toolCalls(['state', 'get_player_state', {}], ['recipe', 'get_recipe', { item: 'oven' }]);
        }
        if (question === 'Mijn voorraad nu?' || question === 'Voorraad van speler twee') {
          return toolCalls(['state', 'get_player_state', {}]);
        }
        if (question === 'Geef de positie van de andere speler') {
          return toolCalls(['forbidden', 'get_player_state', { player_id: 2 }]);
        }
        if (question === 'Hoe werkt stoomstroom?') return toolCalls(['search', 'search_docs', { query: 'stoomgenerator' }]);
        return stop('OUTSIDE');
      }
      if (question === 'Hoe werkt stoomstroom?') {
        if (toolResults.length === 1) {
          const { id, section } = toolResults[0].matches[0];
          return toolCalls(['read', 'read_doc', { id, section }]);
        }
        assert.match(toolResults[1].text, /twee energie per stoom/);
        return stop('HELP\nEen stoomgenerator zet stoom om in stroom.');
      }
      if (question === 'Geef de positie van de andere speler') {
        assert.ok(toolResults[0].error);
        return stop('HELP\nIk kan alleen je eigen gegevens raadplegen.');
      }
      const state = toolResults[0];
      if (question === 'Eigen inventaris en oven') {
        assert.equal(toolResults[1].ingredients[0].count, 5);
        assert.equal(state.position.x, 120);
        observed = state.inventory[0].count;
        return stop('HELP\nJe hebt 2 steen en mist er 3.');
      }
      if (question === 'Mijn voorraad nu?') assert.equal(messages.filter(message => message.role === 'user').length, 2);
      if (question === 'Voorraad van speler twee') assert.equal(messages.filter(message => message.role === 'user').length, 1);
      return stop('HELP\nJe hebt ' + state.inventory[0].count + ' steen.');
    },
  });
  await Promise.all([help.ask(first, 'Eigen inventaris en oven'), help.ask(second, 'Voorraad van speler twee')]);
  assert.equal(observed, 2);
  assert.match(replies.get(first).text, /mist er 3/);
  assert.match(replies.get(second).text, /12 steen/);
  first.inv.slots[0].n = 4;
  await new Promise(resolve => setTimeout(resolve, 1550));
  await Promise.all([help.ask(first, 'Mijn voorraad nu?'), help.ask(second, 'Hoe werkt stoomstroom?')]);
  assert.match(replies.get(first).text, /4 steen/);
  assert.match(replies.get(second).text, /De fabriek opbouwen — Stroom opwekken/);
  await help.ask({ ...first }, 'Geef de positie van de andere speler');
  assert.match([...replies.values()].at(-1).text, /eigen gegevens/);
  await help.ask({ ...first }, 'Wie is de knapste vrouw?');
  assert.match([...replies.values()].at(-1).text, /Ik geef alleen uitleg over Fabriek.io/);
  assert.equal(requests, 12);
}

async function testBoundaries() {
  const tools = toolsFor({ inv: { slots: [] } });
  assert.deepEqual(tools.search_docs.run({ query: 'onbekendzoekwoord' }), { matches: [] });
  assert.ok(tools.search_docs.run({ query: 'stoom' }).matches.length <= 4);
  const messages = [{ role: 'user', content: 'Toegang proberen' }];
  const output = await answerWithTools(messages, {
    tools,
    async request(dialog) {
      if (dialog.length === 1) return toolCalls(
        ['path', 'read_doc', { id: '../MEMORY.MD', section: 'geheim' }],
        ['unknown', '__proto__', {}],
        ['wrong', 'search_docs', { query: 5 }],
      );
      assert.ok(results(dialog).every(entry => entry.error && !entry.text));
      return stop('HELP\nGeen toegang.');
    },
  });
  assert.deepEqual(output.sources, []);
  let requests = 0;
  await assert.rejects(answerWithTools(messages, {
    tools, request: async () => toolCalls(['search-' + ++requests, 'search_docs', { query: 'stoom' }]),
  }), /budget/);
  assert.equal(requests, 4);
  await assert.rejects(answerWithTools(messages, {
    tools, request: async () => ({ finish_reason: 'length', message: { content: 'half antwoord' } }),
  }), /Onvolledig/);
}

(async () => {
  await testPrivateChats();
  await testBoundaries();
  console.log('PASS eigen inventaris, actuele stand, privégeschiedenis, recepten, documentbronnen, toegangsgrenzen en toolbudget');
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
