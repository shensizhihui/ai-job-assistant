'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const request = require('supertest');
const { loadEnv } = require('../../src/config/env');
const { createLogger } = require('../../src/utils/logger');
const { createApp } = require('../../src/app');

let app;
let tmpDir;
before(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aja-test-'));
  const config = loadEnv({
    NODE_ENV: 'test',
    LOG_LEVEL: 'silent',
    DATA_DIR: tmpDir,
    DATABASE_PATH: path.join(tmpDir, 'test.db'),
    RATE_LIMIT_MAX: '10000',
    AUTH_RATE_LIMIT_MAX: '1000',
  });
  app = createApp({ config, logger: createLogger(config) });
});
after(() => fs.rmSync(tmpDir, { recursive: true, force: true }));

const resumeText =
  '张三（虚构），5年工作经验，熟悉 Python、RAG、Agent 与 SQL。' +
  '期望薪资 30K。期望城市 示例市。主导知识库项目使检索效率提升 40%，成本降低 25%。';

test('健康检查与安全头', async () => {
  const res = await request(app).get('/api/health').expect(200);
  assert.equal(res.body.ok, true);
  assert.ok(res.headers['x-content-type-options']);
  assert.ok(res.headers['x-request-id']);
});
test('未登录访问受保护接口返回 401 统一格式', async () => {
  const res = await request(app).get('/api/resumes').expect(401);
  assert.equal(res.body.code, 'UNAUTHORIZED');
  assert.ok(res.body.requestId);
});
test('注册校验：弱密码与坏邮箱被拒', async () => {
  await request(app)
    .post('/api/register')
    .send({ email: 'not-an-email', password: 'longenough' })
    .expect(400);
  await request(app)
    .post('/api/register')
    .send({ email: 'a@example.com', password: 'short' })
    .expect(400);
});
test('全链路：注册→简历→推荐→状态→优化→仪表盘→隔离', async () => {
  const agent = request.agent(app);
  await agent
    .post('/api/register')
    .send({ email: 'demo@example.com', password: 'demo-password-1' })
    .expect(200);
  await agent
    .post('/api/register')
    .send({ email: 'demo@example.com', password: 'demo-password-1' })
    .expect(409);

  const saved = await agent
    .post('/api/resumes/text')
    .send({ title: '虚构简历', text: resumeText })
    .expect(200);
  assert.ok(saved.body.profile.skills.includes('Python'));

  const list = await agent.get('/api/resumes').expect(200);
  assert.equal(list.body.length, 1);

  const rec = await agent.get('/api/jobs/recommended').expect(200);
  assert.equal(rec.body.hasResume, true);
  assert.ok(rec.body.jobs.length >= 5);
  assert.ok(rec.body.jobs[0].score >= rec.body.jobs.at(-1).score);
  const top = rec.body.jobs[0];

  await agent.post(`/api/jobs/${top.id}/state`).send({ state: 'saved' }).expect(200);
  await agent.post(`/api/jobs/${top.id}/state`).send({ state: 'bogus' }).expect(400);

  const opt = await agent.post('/api/optimize').send({ jobId: top.id }).expect(200);
  assert.ok(Array.isArray(opt.body.suggestions) && opt.body.suggestions.length > 0);

  const dash = await agent.get('/api/dashboard').expect(200);
  assert.equal(dash.body.totalJobs, rec.body.jobs.length);
  assert.equal(dash.body.states.saved, 1);

  // 第二个账号看不到第一个账号的简历（数据隔离）
  const other = request.agent(app);
  await other
    .post('/api/register')
    .send({ email: 'other@example.com', password: 'other-password-1' })
    .expect(200);
  const otherList = await other.get('/api/resumes').expect(200);
  assert.equal(otherList.body.length, 0);
  await other.put(`/api/resumes/${saved.body.id}/profile`).send({ hacked: true }).expect(404);

  await agent.post('/api/logout').expect(200);
  await agent.get('/api/resumes').expect(401);
});
test('登录错误密码被拒，正确密码可登录', async () => {
  await request(app)
    .post('/api/login')
    .send({ email: 'demo@example.com', password: 'wrong-password' })
    .expect(401);
  const agent = request.agent(app);
  await agent
    .post('/api/login')
    .send({ email: 'demo@example.com', password: 'demo-password-1' })
    .expect(200);
  const me = await agent.get('/api/me').expect(200);
  assert.equal(me.body.user.email, 'demo@example.com');
});
test('未知接口 404 统一格式', async () => {
  const res = await request(app).get('/api/nope').expect(404);
  assert.equal(res.body.code, 'NOT_FOUND');
});
