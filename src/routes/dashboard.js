'use strict';
const express = require('express');
function createDashboardRouter({ jobService, requireAuth }) {
  const router = express.Router();
  router.get('/', requireAuth, (req, res) => {
    res.json(jobService.dashboard(req.user.id));
  });
  return router;
}
module.exports = { createDashboardRouter };
