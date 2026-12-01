'use strict';
// Run with WORLD_SEED=1337 on a freshly started server.
const { run, report } = require('./pipetest');
run({ power: true }).catch(report);
