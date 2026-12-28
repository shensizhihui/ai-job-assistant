'use strict';
const migrations = [
  require('./migrations/001-init'),
  require('./migrations/002-session-expiry-indexes'),
];
/** 幂等迁移：schema_migrations 记录已执行版本，每个迁移在事务内执行。 */
function runMigrations(db, logger) {
  db.exec(`CREATE TABLE IF NOT EXISTS schema_migrations (
    id TEXT PRIMARY KEY, applied_at TEXT DEFAULT (datetime('now')))`);
  const applied = new Set(
    db
      .prepare('SELECT id FROM schema_migrations')
      .all()
      .map((r) => r.id),
  );
  for (const migration of migrations) {
    if (applied.has(migration.id)) continue;
    db.exec('BEGIN');
    try {
      migration.up(db);
      db.prepare('INSERT INTO schema_migrations (id) VALUES (?)').run(migration.id);
      db.exec('COMMIT');
      logger?.info({ migration: migration.id }, '数据库迁移完成');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  }
}
module.exports = { runMigrations, migrations };
