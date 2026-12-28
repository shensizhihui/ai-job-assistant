'use strict';
module.exports = {
  id: '002-session-expiry-indexes',
  up(db) {
    const cols = db
      .prepare('PRAGMA table_info(sessions)')
      .all()
      .map((c) => c.name);
    if (!cols.includes('expires_at')) {
      db.exec('ALTER TABLE sessions ADD COLUMN expires_at TEXT');
    }
    db.exec(`
      CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
      CREATE INDEX IF NOT EXISTS idx_resumes_user ON resumes(user_id, id DESC);
      CREATE INDEX IF NOT EXISTS idx_job_states_user ON job_states(user_id);
    `);
  },
};
