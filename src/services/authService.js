'use strict';
const crypto = require('node:crypto');
const { hashPassword, verifyPassword } = require('../utils/password');
const { conflict, unauthorized } = require('../domain/errors');

function createAuthService({ users, sessions, config }) {
  function startSession(userId, remember = true) {
    const token = crypto.randomBytes(32).toString('hex');
    const ttlDays = remember ? 30 : 1;
    const expiresAt = new Date(Date.now() + ttlDays * 24 * 3600 * 1000)
      .toISOString()
      .replace('T', ' ')
      .slice(0, 19);
    sessions.create(token, userId, expiresAt);
    return token;
  }
  return {
    register(email, password, remember = true) {
      const normalized = email.toLowerCase();
      let userId;
      try {
        userId = users.create(normalized, hashPassword(password));
      } catch (err) {
        if (String(err.message).includes('UNIQUE')) throw conflict('该邮箱已注册');
        throw err;
      }
      return { email: normalized, token: startSession(userId, remember), remember };
    },
    login(email, password, remember = true) {
      const user = users.findByEmail(email.toLowerCase());
      if (!user || !verifyPassword(password, user.password_hash)) {
        throw unauthorized('邮箱或密码错误');
      }
      return { email: user.email, token: startSession(user.id, remember), remember };
    },
    logout(token) {
      if (token) sessions.delete(token);
    },
    userByToken(token) {
      return token ? sessions.findUserByToken(token) : null;
    },
  };
}
module.exports = { createAuthService };
