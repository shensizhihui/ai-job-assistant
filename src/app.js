'use strict';
const path = require('node:path');
const express = require('express');
const { createDatabase } = require('./db/connection');
const seedJobs = require('./db/seedJobs');
const { createUsersRepository } = require('./repositories/users');
const { createSessionsRepository } = require('./repositories/sessions');
const { createResumesRepository } = require('./repositories/resumes');
const { createJobsRepository } = require('./repositories/jobs');
const { createAiClient } = require('./services/ai/client');
const { createAiService } = require('./services/ai');
const { createAuthService } = require('./services/authService');
const { createResumeService } = require('./services/resumeService');
const { createJobService } = require('./services/jobService');
const { createOptimizeService } = require('./services/optimizeService');
const { createAuthMiddleware } = require('./middleware/auth');
const { createErrorHandler, notFoundHandler } = require('./middleware/errorHandler');
const {
  requestId,
  securityHeaders,
  apiRateLimit,
  authRateLimit,
  requestLogger,
} = require('./middleware/security');
const { createAuthRouter } = require('./routes/auth');
const { createResumesRouter } = require('./routes/resumes');
const { createJobsRouter } = require('./routes/jobs');
const { createOptimizeRouter } = require('./routes/optimize');
const { createDashboardRouter } = require('./routes/dashboard');

/**
 * 应用工厂：依赖注入组装各层，便于测试（传入临时数据库配置即可隔离）。
 * @param {{config: object, logger: object}} deps
 */
function createApp({ config, logger }) {
  const db = createDatabase(config, logger);
  const users = createUsersRepository(db);
  const sessions = createSessionsRepository(db);
  const resumes = createResumesRepository(db);
  const jobs = createJobsRepository(db);
  for (const job of seedJobs) jobs.insert(job); // 示例岗位（虚构），幂等导入
  sessions.deleteExpired();

  const ai = createAiService(createAiClient(config), logger);
  const authService = createAuthService({ users, sessions, config });
  const resumeService = createResumeService({ resumes, ai });
  const jobService = createJobService({ jobs, resumes, config, logger });
  const optimizeService = createOptimizeService({ resumes, jobs: jobService, ai });
  const { attachUser, requireAuth } = createAuthMiddleware(authService);

  const app = express();
  app.disable('x-powered-by');
  app.use(requestId);
  app.use(securityHeaders());
  app.use(requestLogger(logger));
  app.use(express.json({ limit: '2mb' }));
  app.use(attachUser);

  app.get('/api/health', (req, res) => {
    res.json({ ok: true, status: 'up', aiEnabled: config.aiEnabled });
  });
  app.use('/api', apiRateLimit(config));
  app.use('/api', createAuthRouter({ authService, config, authLimiter: authRateLimit(config) }));
  app.use('/api/resumes', createResumesRouter({ resumeService, config, requireAuth }));
  app.use('/api/jobs', createJobsRouter({ jobService, requireAuth }));
  app.use('/api/optimize', createOptimizeRouter({ optimizeService, requireAuth }));
  app.use('/api/dashboard', createDashboardRouter({ jobService, requireAuth }));
  app.use('/api', notFoundHandler);

  app.use(express.static(path.join(config.rootDir, 'public')));
  app.use(createErrorHandler(logger));
  app.locals.db = db;
  return app;
}
module.exports = { createApp };
