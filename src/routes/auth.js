'use strict';
const express = require('express');
const { validate } = require('../middleware/validate');
const { credentials } = require('./schemas');
const { sessionCookie, clearSessionCookie } = require('../utils/cookies');

function createAuthRouter({ authService, config, authLimiter }) {
  const router = express.Router();
  const cookieOpts = { ttlDays: config.SESSION_TTL_DAYS, secure: config.COOKIE_SECURE };

  router.post('/register', authLimiter, validate(credentials), (req, res) => {
    const { email, token, remember } = authService.register(
      req.body.email, req.body.password, req.body.remember !== false);
    res.setHeader('Set-Cookie', sessionCookie(token, { ...cookieOpts, remember }));
    res.json({ ok: true, email });
  });
  router.post('/login', authLimiter, validate(credentials), (req, res) => {
    const { email, token, remember } = authService.login(
      req.body.email, req.body.password, req.body.remember !== false);
    res.setHeader('Set-Cookie', sessionCookie(token, { ...cookieOpts, remember }));
    res.json({ ok: true, email });
  });
  router.post('/logout', (req, res) => {
    authService.logout(req.sessionToken);
    res.setHeader('Set-Cookie', clearSessionCookie);
    res.json({ ok: true });
  });
  router.get('/me', (req, res) => {
    res.json({
      user: req.user ? { id: req.user.id, email: req.user.email } : null,
      aiEnabled: config.aiEnabled,
    });
  });
  return router;
}
module.exports = { createAuthRouter };
