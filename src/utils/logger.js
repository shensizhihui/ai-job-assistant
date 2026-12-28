'use strict';
const pino = require('pino');
function createLogger(config) {
  return pino({
    level: config.LOG_LEVEL,
    redact: ['req.headers.cookie', 'req.headers.authorization'],
    base: { service: 'ai-job-assistant' },
  });
}
module.exports = { createLogger };
