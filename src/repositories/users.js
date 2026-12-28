'use strict';
function createUsersRepository(db) {
  return {
    create(email, passwordHash) {
      const info = db
        .prepare('INSERT INTO users (email, password_hash) VALUES (?, ?)')
        .run(email, passwordHash);
      return Number(info.lastInsertRowid);
    },
    findByEmail(email) {
      return db.prepare('SELECT * FROM users WHERE email = ?').get(email) || null;
    },
  };
}
module.exports = { createUsersRepository };
