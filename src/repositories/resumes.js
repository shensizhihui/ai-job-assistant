'use strict';
function toResume(row) {
  if (!row) return null;
  const { profile_json, ...rest } = row;
  return { ...rest, profile: JSON.parse(profile_json || '{}') };
}
function createResumesRepository(db) {
  return {
    create({ userId, title, source, rawText, profile }) {
      const info = db
        .prepare(
          'INSERT INTO resumes (user_id, title, source, raw_text, profile_json) VALUES (?, ?, ?, ?, ?)',
        )
        .run(userId, title, source, rawText, JSON.stringify(profile));
      return Number(info.lastInsertRowid);
    },
    listByUser(userId) {
      return db
        .prepare(
          'SELECT id, title, source, profile_json, created_at FROM resumes WHERE user_id = ? ORDER BY id DESC',
        )
        .all(userId)
        .map(toResume);
    },
    latestByUser(userId) {
      return toResume(
        db.prepare('SELECT * FROM resumes WHERE user_id = ? ORDER BY id DESC LIMIT 1').get(userId),
      );
    },
    updateProfile(id, userId, profile) {
      return Number(
        db
          .prepare('UPDATE resumes SET profile_json = ? WHERE id = ? AND user_id = ?')
          .run(JSON.stringify(profile), id, userId).changes,
      );
    },
    delete(id, userId) {
      return Number(
        db.prepare('DELETE FROM resumes WHERE id = ? AND user_id = ?').run(id, userId).changes,
      );
    },
  };
}
module.exports = { createResumesRepository };
