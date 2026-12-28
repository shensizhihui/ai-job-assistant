'use strict';
module.exports = {
  id: '001-init',
  up(db) {
    db.exec(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        created_at TEXT DEFAULT (datetime('now'))
      );
      CREATE TABLE IF NOT EXISTS sessions (
        token TEXT PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        created_at TEXT DEFAULT (datetime('now'))
      );
      CREATE TABLE IF NOT EXISTS resumes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        title TEXT NOT NULL,
        source TEXT NOT NULL,
        raw_text TEXT NOT NULL DEFAULT '',
        profile_json TEXT NOT NULL DEFAULT '{}',
        created_at TEXT DEFAULT (datetime('now'))
      );
      CREATE TABLE IF NOT EXISTS jobs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL, company TEXT NOT NULL, city TEXT DEFAULT '',
        salary_min_k INTEGER, salary_max_k INTEGER, years_min INTEGER,
        skills_json TEXT DEFAULT '[]', description TEXT DEFAULT '',
        source TEXT DEFAULT '', url TEXT DEFAULT '',
        created_at TEXT DEFAULT (datetime('now')),
        UNIQUE(title, company, url)
      );
      CREATE TABLE IF NOT EXISTS job_states (
        user_id INTEGER NOT NULL, job_id INTEGER NOT NULL,
        state TEXT NOT NULL, note TEXT DEFAULT '',
        PRIMARY KEY (user_id, job_id)
      );
    `);
  },
};
