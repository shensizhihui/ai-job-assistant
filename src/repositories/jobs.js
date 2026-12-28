'use strict';
function toJob(row) {
  if (!row) return null;
  return {
    id: row.id,
    title: row.title,
    company: row.company,
    city: row.city,
    salaryMinK: row.salary_min_k,
    salaryMaxK: row.salary_max_k,
    yearsMin: row.years_min,
    skills: JSON.parse(row.skills_json || '[]'),
    description: row.description,
    source: row.source,
    url: row.url,
    createdAt: row.created_at,
  };
}
function createJobsRepository(db) {
  const insert = db.prepare(
    `INSERT OR IGNORE INTO jobs
       (title, company, city, salary_min_k, salary_max_k, years_min, skills_json, description, source, url)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  return {
    /** @returns {number} 实际新增行数（重复岗位被忽略） */
    insert(job) {
      return Number(
        insert.run(
          job.title,
          job.company,
          job.city || '',
          job.salaryMinK ?? null,
          job.salaryMaxK ?? null,
          job.yearsMin ?? null,
          JSON.stringify(job.skills || []),
          job.description || '',
          job.source || '',
          job.url || '',
        ).changes,
      );
    },
    list() {
      return db.prepare('SELECT * FROM jobs ORDER BY id DESC').all().map(toJob);
    },
    findById(id) {
      return toJob(db.prepare('SELECT * FROM jobs WHERE id = ?').get(id));
    },
    statesByUser(userId) {
      return Object.fromEntries(
        db
          .prepare('SELECT job_id, state, note FROM job_states WHERE user_id = ?')
          .all(userId)
          .map((s) => [s.job_id, s]),
      );
    },
    stateCountsByUser(userId) {
      return Object.fromEntries(
        db
          .prepare('SELECT state, COUNT(*) AS n FROM job_states WHERE user_id = ? GROUP BY state')
          .all(userId)
          .map((s) => [s.state, s.n]),
      );
    },
    setState(userId, jobId, state, note) {
      if (!state) {
        db.prepare('DELETE FROM job_states WHERE user_id = ? AND job_id = ?').run(userId, jobId);
        return;
      }
      db.prepare(
        `INSERT INTO job_states (user_id, job_id, state, note) VALUES (?, ?, ?, ?)
         ON CONFLICT(user_id, job_id) DO UPDATE SET state = excluded.state, note = excluded.note`,
      ).run(userId, jobId, state, note || '');
    },
  };
}
module.exports = { createJobsRepository };
