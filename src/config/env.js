'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { z } = require('zod');

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  HOST: z.string().default('0.0.0.0'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  DATA_DIR: z.string().default('data'),
  DATABASE_PATH: z.string().optional(),
  SESSION_SECRET: z.string().min(16).optional(),
  SESSION_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(7),
  COOKIE_SECURE: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
  AI_API_KEY: z.string().optional(),
  AI_BASE_URL: z.string().url().default('https://api.openai.com/v1'),
  AI_MODEL: z.string().default('gpt-4o-mini'),
  AI_TIMEOUT_MS: z.coerce.number().int().min(1000).max(120000).default(30000),
  JOB_API_URL: z.string().url().optional().or(z.literal('')),
  JOB_API_KEY: z.string().optional(),
  RATE_LIMIT_WINDOW_MS: z.coerce
    .number()
    .int()
    .min(1000)
    .default(15 * 60 * 1000),
  RATE_LIMIT_MAX: z.coerce.number().int().min(10).default(600),
  AUTH_RATE_LIMIT_MAX: z.coerce.number().int().min(3).default(30),
  MAX_UPLOAD_MB: z.coerce.number().int().min(1).max(50).default(10),
});

/**
 * 加载并校验环境配置。校验失败直接抛错（fail-fast），避免带病启动。
 * @param {NodeJS.ProcessEnv} [source]
 * @param {string} [rootDir]
 */
function loadEnv(source = process.env, rootDir = path.join(__dirname, '..', '..')) {
  if (source === process.env && fs.existsSync(path.join(rootDir, '.env'))) {
    process.loadEnvFile(path.join(rootDir, '.env'));
  }
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`环境配置校验失败：${issues}`);
  }
  const env = parsed.data;
  if (env.NODE_ENV === 'production' && !env.SESSION_SECRET) {
    throw new Error('生产环境必须设置 SESSION_SECRET（随机长字符串）');
  }
  const dataDir = path.isAbsolute(env.DATA_DIR) ? env.DATA_DIR : path.join(rootDir, env.DATA_DIR);
  return Object.freeze({
    ...env,
    rootDir,
    dataDir,
    uploadDir: path.join(dataDir, 'uploads'),
    databasePath: env.DATABASE_PATH
      ? path.isAbsolute(env.DATABASE_PATH)
        ? env.DATABASE_PATH
        : path.join(rootDir, env.DATABASE_PATH)
      : path.join(dataDir, 'app.db'),
    aiEnabled: Boolean(env.AI_API_KEY),
    jobApiUrl: env.JOB_API_URL || null,
  });
}

module.exports = { loadEnv, envSchema };
