'use strict';

const readline = require('node:readline');
const { requestCompletion } = require('../../server/game-help');

const system = {
  role: 'system',
  content: 'Geef korte uitleg over Fabriek.io. Eén kool levert evenveel brandstof als twee hout. ' +
    'Hout komt van bomen. Rode science maak je met één koperen staaf en één tandwiel. ' +
    'Zeg het als deze spelregels onvoldoende informatie geven.',
};

async function run() {
  if (!process.env.VIVES_LLM_API_KEY?.trim()) {
    throw new Error('Laad VIVES_LLM_API_KEY privé in deze terminal volgens de schoolhandleiding en voer dit experiment opnieuw uit.');
  }

  const singleQuestion = process.argv.slice(2).join(' ').trim();
  if (singleQuestion) {
    console.log(await requestCompletion([system, { role: 'user', content: singleQuestion }]));
    return;
  }

  const history = [];
  const terminal = readline.createInterface({ input: process.stdin, output: process.stdout });
  console.log('Stel een vraag over brandstof of rode science. Typ /quit om te stoppen.');
  terminal.setPrompt('Jij > ');
  terminal.prompt();
  try {
    for await (const line of terminal) {
      const content = line.trim();
      if (content === '/quit') break;
      if (content) {
        const user = { role: 'user', content };
        try {
          const answer = await requestCompletion([system, ...history, user]);
          history.push(user, { role: 'assistant', content: answer });
          if (history.length > 8) history.splice(0, 2);
          console.log(answer);
        } catch (error) {
          console.error(error.message);
        }
      }
      terminal.prompt();
    }
  } finally {
    terminal.close();
  }
}

run().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
