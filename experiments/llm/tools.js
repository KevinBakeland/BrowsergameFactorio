'use strict';

const { requestChoice } = require('../../server/game-help');
const { answerWithTools, createGameTools } = require('../../server/game-help-tools');

async function run() {
  if (!process.env.VIVES_LLM_API_KEY?.trim()) {
    throw new Error('Laad VIVES_LLM_API_KEY privé voordat je het experiment start.');
  }
  const args = process.argv.slice(2);
  const oneTool = args[0] === '--one-tool';
  if (oneTool) args.shift();
  const question = args.join(' ').trim() || (oneTool
    ? 'Waar sta ik en hoeveel steen heb ik?'
    : 'Hoeveel steen moet ik nog verzamelen om een oven te maken?');
  const player = { x: 120.5, y: 90.5, inv: { slots: [{ id: 'stone', n: 2 }], cursor: null } };
  const names = { stone: 'steen', oven: 'oven' };
  const recipes = { oven: { inputs: { stone: 5 }, output: { id: 'oven', n: 1 } } };
  const { get_player_state, get_recipe } = createGameTools({ player, recipes, names, lockedBy: () => null });
  const reply = await answerWithTools([
    { role: 'system', content: 'Geef korte Nederlandse speluitleg voor deze fictieve Fabriek.io-sessie. Gebruik de tools voor actuele voorraden en recepten.' },
    { role: 'user', content: question },
  ], {
    tools: oneTool ? { get_player_state } : { get_player_state, get_recipe },
    request(messages, options) {
      console.log('Modelaanvraag met ' + messages.length + ' berichten.');
      return requestChoice(messages, options);
    },
    onTool(name, result) {
      console.log('Tool ' + name, JSON.stringify(result));
    },
  });
  console.log(reply.text);
}

run().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
