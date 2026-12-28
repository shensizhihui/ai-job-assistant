'use strict';
const { notFound, badGateway } = require('../domain/errors');
const { scoreJob } = require('../domain/match');

function createJobService({ jobs, resumes, config, logger, fetchImpl = fetch }) {
  return {
    /** 全渠道接入点：JOB_API_URL 返回 JSON 数组；未配置时明确说明，不伪造数据。 */
    async refresh() {
      if (!config.jobApiUrl) {
        return {
          ok: true,
          added: 0,
          note: '未配置 JOB_API_URL，当前为示例岗位；配置后可接入各渠道公开岗位源',
        };
      }
      let list;
      try {
        const headers = config.JOB_API_KEY ? { Authorization: `Bearer ${config.JOB_API_KEY}` } : {};
        const resp = await fetchImpl(config.jobApiUrl, {
          headers,
          signal: AbortSignal.timeout(15000),
        });
        if (!resp.ok) throw new Error(`岗位源返回 ${resp.status}`);
        list = await resp.json();
      } catch (err) {
        logger?.warn({ err }, '外部岗位源拉取失败');
        throw badGateway(String(err.message || err));
      }
      let added = 0;
      for (const job of Array.isArray(list) ? list : []) {
        if (!job?.title || !job?.company) continue;
        added += jobs.insert({ ...job, source: job.source || '外部渠道' });
      }
      return { ok: true, added };
    },
    add(job) {
      return { ok: true, added: jobs.insert({ ...job, source: job.source || '手动添加' }) };
    },
    recommended(userId) {
      const latest = resumes.latestByUser(userId);
      const profile = latest ? latest.profile : {};
      const states = jobs.statesByUser(userId);
      const list = jobs
        .list()
        .map((job) => ({ ...job, ...scoreJob(profile, job), state: states[job.id]?.state || null }))
        .sort((a, b) => b.score - a.score);
      return { hasResume: Boolean(latest), jobs: list };
    },
    setState(userId, jobId, state, note) {
      jobs.setState(userId, jobId, state, note);
    },
    jdTextFor(jobId) {
      const job = jobs.findById(jobId);
      if (!job) throw notFound('岗位不存在');
      return `${job.title}（${job.company}）\n技能要求：${job.skills.join('、')}\n${job.description}`;
    },
    dashboard(userId) {
      const latest = resumes.latestByUser(userId);
      const profile = latest ? latest.profile : {};
      const all = jobs.list();
      const scored = all.map((j) => scoreJob(profile, j).score);
      return {
        hasResume: Boolean(latest),
        profile,
        totalJobs: all.length,
        strongMatches: scored.filter((s) => s >= 70).length,
        states: jobs.stateCountsByUser(userId),
        salaryBuckets: {
          '<20K': all.filter((j) => (j.salaryMaxK || 0) < 20).length,
          '20-30K': all.filter((j) => j.salaryMaxK >= 20 && j.salaryMaxK < 30).length,
          '30-40K': all.filter((j) => j.salaryMaxK >= 30 && j.salaryMaxK < 40).length,
          '40K+': all.filter((j) => (j.salaryMaxK || 0) >= 40).length,
        },
      };
    },
  };
}
module.exports = { createJobService };
