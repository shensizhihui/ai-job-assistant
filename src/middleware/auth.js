'use strict';
const { parseCookies } = require('../utils/cookies');
const { unauthorized } = require('../domain/errors');
function createAuthMiddleware(authService) {
  function attachUser(req, res, next) {
    req.sessionToken = parseCookies(req).session || null;
    req.user = authService.userByToken(req.sessionToken);
    next();
  }
  function requireAuth(req, res, next) {
    if (!req.user) return next(unauthorized());
    return next();
  }
  return { attachUser, requireAuth };
}
module.exports = { createAuthMiddleware };
