'use strict';
const express = require('express');
const { validate } = require('../middleware/validate');
const { jobInput, jobState, idParam } = require('./schemas');
const { asyncHandler } = require('../utils/asyncHandler');

function createJobsRouter({ jobService, requireAuth }) {
  const router = express.Router();
  router.post(
    '/refresh',
    requireAuth,
    asyncHandler(async (req, res) => {
      res.json(await jobService.refresh());
    }),
  );
  router.post('/', requireAuth, validate(jobInput), (req, res) => {
    res.json(jobService.add(req.body));
  });
  router.get('/recommended', requireAuth, (req, res) => {
    res.json(jobService.recommended(req.user.id));
  });
  router.post(
    '/:id/state',
    requireAuth,
    validate(idParam, 'params'),
    validate(jobState),
    (req, res) => {
      jobService.setState(req.user.id, req.params.id, req.body.state ?? null, req.body.note);
      res.json({ ok: true });
    },
  );
  return router;
}
module.exports = { createJobsRouter };
