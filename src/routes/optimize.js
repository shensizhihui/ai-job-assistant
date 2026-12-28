'use strict';
const express = require('express');
const { validate } = require('../middleware/validate');
const { optimizeInput } = require('./schemas');
const { asyncHandler } = require('../utils/asyncHandler');

function createOptimizeRouter({ optimizeService, requireAuth }) {
  const router = express.Router();
  router.post(
    '/',
    requireAuth,
    validate(optimizeInput),
    asyncHandler(async (req, res) => {
      res.json(await optimizeService.optimize(req.user.id, req.body));
    }),
  );
  return router;
}
module.exports = { createOptimizeRouter };
