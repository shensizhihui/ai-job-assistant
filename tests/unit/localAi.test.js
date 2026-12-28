'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { localParseResume, localOptimize } = require('../../src/services/ai/local');

test('本地解析提取技能、年限、薪资、城市与量化成果', () => {
  const p = localParseResume(
    '5年工作经验，熟悉 Python 与 RAG。期望薪资 30K。期望城市 示例市。主导项目使效率提升 40%。',
  );
  assert.equal(p.years, 5);
  assert.ok(p.skills.includes('Python') && p.skills.includes('RAG'));
  assert.equal(p.expectedSalaryK, 30);
  assert.equal(p.city, '示例市');
  assert.ok(p.highlights.length >= 1);
  assert.equal(p.mode, 'local');
});
test('本地优化指出缺失关键词且不虚构', () => {
  const r = localOptimize(
    { skills: ['Python'], highlights: [] },
    '原简历',
    '要求 Python、Kafka、Docker',
  );
  assert.deepEqual(r.matchedKeywords, ['Python']);
  assert.ok(r.missingKeywords.includes('Kafka'));
  assert.equal(r.optimizedResume, '原简历');
});
