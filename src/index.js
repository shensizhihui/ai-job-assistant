'use strict';
const { loadEnv } = require('./config/env');
const { createLogger } = require('./utils/logger');
const { createApp } = require('./app');

function main() {
  const config = loadEnv();
  const logger = createLogger(config);
  const app = createApp({ config, logger });
  const server = app.listen(config.PORT, config.HOST, () => {
    logger.info(
      { port: config.PORT, aiEnabled: config.aiEnabled },
      `AI 求职助手已启动：http://localhost:${config.PORT}`,
    );
  });
  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.on(signal, () => {
      logger.info({ signal }, '正在优雅关闭');
      server.close(() => process.exit(0));
      setTimeout(() => process.exit(1), 10000).unref();
    });
  }
  return server;
}
if (require.main === module) main();
module.exports = { main };
