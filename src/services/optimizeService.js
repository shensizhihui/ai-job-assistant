'use strict';
const { badRequest } = require('../domain/errors');

function createOptimizeService({ resumes, jobs: jobService, ai }) {
  return {
    async optimize(userId, { jobId, jdText }) {
      const latest = resumes.latestByUser(userId);
      if (!latest) throw badRequest('请先上传简历');
      const jd = jdText || (jobId ? jobService.jdTextFor(jobId) : '');
      if (!jd.trim()) throw badRequest('请选择岗位或粘贴 JD');
      return ai.optimizeResume(latest.profile, latest.raw_text, jd);
    },
  };
}
module.exports = { createOptimizeService };
