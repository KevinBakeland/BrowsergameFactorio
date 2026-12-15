---
name: verify-factory-gameplay
description: Verify gameplay changes in Fabriek.io with its existing server and WebSocket tests. Use after changes to movement, crafting, world generation, pipes, or electricity.
---

# Verify Fabriek.io gameplay

1. Trace the behavior from `client/game.js` through the relevant WebSocket handler or simulation tick in `server/index.js`. For terrain, also read `server/world.js`. Decide what result would show that the change works in play.
2. From the project root, run `node --check` on changed JavaScript and `git diff --check`. The [README](../../../README.md) shows how to start a separate local test server with `node server/index.js`.
3. Give the test server a free `PORT` and use the same `PORT` for the test client. Use `WORLD_SEED=1337` for the fixed water and electricity layouts. Start a fresh server for each pipe or electricity run, since the scripts place buildings on the map.
4. Choose the closest existing test. Use `tests/smoketest.js` for multiplayer, movement or mining, `tests/autocraftertest.js` for recipe selection, `tests/pipetest.js` for water and steam, or `tests/eleksmoketest.js` for the power network. Use `tests/ticktest.js` to measure position updates.
5. Stop the test server you started. Report the seed, checks and observed outcomes. When a change affects controls or rendering, also say whether you checked it in a browser.
