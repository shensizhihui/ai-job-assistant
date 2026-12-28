'use strict';
const { z } = require('zod');
const credentials = z.object({
  email: z.string().trim().email('邮箱格式不正确').max(254),
  password: z.string().min(8, '密码至少 8 位').max(128),
  remember: z.boolean().optional(),
});
const resumeText = z.object({
  title: z.string().trim().max(200).optional(),
  text: z.string().trim().min(30, '简历文本太短').max(100000),
});
const profile = z.record(z.string(), z.unknown());
const jobInput = z.object({
  title: z.string().trim().min(1, '岗位名与公司必填').max(200),
  company: z.string().trim().min(1, '岗位名与公司必填').max(200),
  city: z.string().trim().max(50).optional(),
  salaryMinK: z.number().int().min(0).max(1000).nullable().optional(),
  salaryMaxK: z.number().int().min(0).max(1000).nullable().optional(),
  yearsMin: z.number().int().min(0).max(60).nullable().optional(),
  skills: z.array(z.string().max(50)).max(50).optional(),
  description: z.string().max(20000).optional(),
  source: z.string().max(100).optional(),
  url: z.string().max(2000).optional(),
});
const jobState = z.object({
  state: z
    .enum(['applied', 'saved', 'ignored'])
    .nullable()
    .optional()
    .refine(
      (v) => v === undefined || v === null || ['applied', 'saved', 'ignored'].includes(v),
      '状态不合法',
    ),
  note: z.string().max(500).optional(),
});
const optimizeInput = z.object({
  jobId: z.number().int().positive().optional(),
  jdText: z.string().max(20000).optional(),
});
const idParam = z.object({ id: z.coerce.number().int().positive('id 不合法') });
module.exports = { credentials, resumeText, profile, jobInput, jobState, optimizeInput, idParam };
