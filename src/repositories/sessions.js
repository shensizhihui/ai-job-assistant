'use strict';
function createSessionsRepository(db) {
  return {
    create(token, userId, expiresAt) {
      db.prepare('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)').run(
        token,
        userId,
        expiresAt,
      );
    },
    findUserByToken(token) {
      return (
        db
          .prepare(
            `SELECT u.id, u.email FROM sessions s JOIN users u ON u.id = s.user_id
         WHERE s.token = ? AND (s.expires_at IS NULL OR s.expires_at > datetime('now'))`,
          )
          .get(token) || null
      );
    },
    delete(token) {
      db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
    },
    deleteExpired() {
      return Number(
        db
          .prepare(
            "DELETE FROM sessions WHERE expires_at IS NOT NULL AND expires_at <= datetime('now')",
          )
          .run().changes,
      );
    },
  };
}
module.exports = { createSessionsRepository };
