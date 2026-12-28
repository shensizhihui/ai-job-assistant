'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { hashPassword, verifyPassword } = require('../../src/utils/password');
const { loadEnv } = require('../../src/config/env');

test('密码哈希可验证且错误密码被拒', () => {
  const stored = hashPassword('correct-password');
  assert.ok(verifyPassword('correct-password', stored));
  assert.ok(!verifyPassword('wrong-password', stored));
  assert.ok(!verifyPassword('correct-password', 'garbage'));
});
test('环境配置校验：非法端口 fail-fast', () => {
  assert.throws(() => loadEnv({ PORT: '99999' }), /环境配置校验失败/);
});
test('生产环境缺 SESSION_SECRET 拒绝启动', () => {
  assert.throws(() => loadEnv({ NODE_ENV: 'production' }), /SESSION_SECRET/);
});
test('默认配置可加载且派生路径正确', () => {
  const c = loadEnv({ NODE_ENV: 'test' });
  assert.equal(c.PORT, 3000);
  assert.ok(c.databasePath.endsWith('app.db'));
  assert.equal(c.aiEnabled, false);
});
