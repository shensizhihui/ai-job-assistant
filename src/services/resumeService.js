'use strict';
const { badRequest, notFound } = require('../domain/errors');
const { extractText } = require('./extractText');

function createResumeService({ resumes, ai }) {
  async function save(userId, title, source, text) {
    const profile = await ai.analyzeResume(text);
    const id = resumes.create({ userId, title, source, rawText: text, profile });
    return { id, profile };
  }
  return {
    async upload(userId, file) {
      if (!file) throw badRequest('未收到文件');
      const text = await extractText(file);
      if (!text.trim()) throw badRequest('未能从文件中提取文本');
      return save(userId, file.originalname, 'upload', text);
    },
    async paste(userId, title, text) {
      return save(userId, title || '粘贴的简历', 'paste', text);
    },
    list(userId) {
      return resumes.listByUser(userId);
    },
    updateProfile(userId, id, profile) {
      if (!resumes.updateProfile(id, userId, profile)) throw notFound('简历不存在');
    },
    remove(userId, id) {
      resumes.delete(id, userId);
    },
    latest(userId) {
      return resumes.latestByUser(userId);
    },
  };
}
module.exports = { createResumeService };
