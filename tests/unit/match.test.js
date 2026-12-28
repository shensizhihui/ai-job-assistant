'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { scoreJob } = require('../../src/domain/match');

test('全维度命中得满分并给出理由', () => {
  const r = scoreJob(
    { skills: ['Python', 'RAG'], expectedSalaryK: 30, city: '示例市', years: 5 },
    { skills: ['Python', 'RAG'], salaryMaxK: 40, city: '示例市', yearsMin: 3 },
  );
  assert.equal(r.score, 100);
  assert.ok(r.reasons.length >= 3);
  assert.deepEqual(r.missing, []);
});
test('技能缺口与薪资不足进入 gaps', () => {
  const r = scoreJob(
    { skills: ['Python'], expectedSalaryK: 50, city: '甲市', years: 1 },
    { skills: ['Python', 'Kafka'], salaryMaxK: 40, city: '乙市', yearsMin: 3 },
  );
  assert.ok(r.score < 60);
  assert.deepEqual(r.missing, ['Kafka']);
  assert.ok(r.gaps.some((g) => g.includes('低于期望')));
});
test('空档案不崩溃', () => {
  const r = scoreJob({}, { skills: [], salaryMaxK: 30 });
  assert.equal(r.score, 10);
});
