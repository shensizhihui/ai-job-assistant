'use strict';
const crypto = require('node:crypto');
const path = require('node:path');
const express = require('express');
const multer = require('multer');
const { validate } = require('../middleware/validate');
const { resumeText, profile, idParam } = require('./schemas');
const { asyncHandler } = require('../utils/asyncHandler');

function createResumesRouter({ resumeService, config, requireAuth }) {
  const router = express.Router();
  const upload = multer({
    storage: multer.diskStorage({
      destination: config.uploadDir,
      filename: (req, file, cb) =>
        cb(
          null,
          `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${path.extname(file.originalname)}`,
        ),
    }),
    limits: { fileSize: config.MAX_UPLOAD_MB * 1024 * 1024, files: 1 },
  });

  router.post(
    '/upload',
    requireAuth,
    upload.single('file'),
    asyncHandler(async (req, res) => {
      res.json(await resumeService.upload(req.user.id, req.file));
    }),
  );
  router.post(
    '/text',
    requireAuth,
    validate(resumeText),
    asyncHandler(async (req, res) => {
      res.json(await resumeService.paste(req.user.id, req.body.title, req.body.text));
    }),
  );
  router.get('/', requireAuth, (req, res) => {
    res.json(resumeService.list(req.user.id));
  });
  router.put(
    '/:id/profile',
    requireAuth,
    validate(idParam, 'params'),
    validate(profile),
    (req, res) => {
      resumeService.updateProfile(req.user.id, req.params.id, req.body);
      res.json({ ok: true });
    },
  );
  router.delete('/:id', requireAuth, validate(idParam, 'params'), (req, res) => {
    resumeService.remove(req.user.id, req.params.id);
    res.json({ ok: true });
  });
  return router;
}
module.exports = { createResumesRouter };
