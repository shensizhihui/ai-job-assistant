'use strict';
/**
 * 内置示例岗位：全部为虚构公司与虚构岗位，仅用于演示匹配流程。
 * 配置 JOB_API_URL 后将从外部数据源拉取真实岗位。
 */
module.exports = [
  {
    title: '【示例】高级前端工程师', company: '示例科技（虚构）', city: '示例市',
    salaryMinK: 25, salaryMaxK: 40, yearsMin: 5, source: '示例数据',
    url: 'https://example.com/jobs/frontend',
    skills: ['JavaScript', 'TypeScript', 'React', 'Node.js'],
    description: '负责 Web 产品前端架构与性能优化，要求 React/TypeScript 熟练，有大型项目经验。',
  },
  {
    title: '【示例】AI 应用工程师', company: '示例智能（虚构）', city: '示例市',
    salaryMinK: 28, salaryMaxK: 45, yearsMin: 3, source: '示例数据',
    url: 'https://example.com/jobs/ai-app',
    skills: ['Python', '大模型', 'LLM', 'RAG', 'Agent'],
    description: '负责大模型应用落地：RAG 知识库、Agent 工具调用、效果评测与上线运营。',
  },
  {
    title: '【示例】数据分析师', company: '示例数据（虚构）', city: '示例市',
    salaryMinK: 18, salaryMaxK: 30, yearsMin: 3, source: '示例数据',
    url: 'https://example.com/jobs/data-analyst',
    skills: ['SQL', 'Python', '数据分析', 'BI'],
    description: '负责业务数据分析与指标体系建设，输出可落地的增长建议。',
  },
  {
    title: '【示例】后端开发工程师', company: '示例云（虚构）', city: '示例市',
    salaryMinK: 22, salaryMaxK: 38, yearsMin: 4, source: '示例数据',
    url: 'https://example.com/jobs/backend',
    skills: ['Java', 'MySQL', 'Redis', 'Kafka', 'Docker'],
    description: '负责核心服务开发与高可用保障，熟悉分布式系统与消息队列。',
  },
  {
    title: '【示例】产品经理', company: '示例互联（虚构）', city: '示例市',
    salaryMinK: 20, salaryMaxK: 35, yearsMin: 3, source: '示例数据',
    url: 'https://example.com/jobs/pm',
    skills: ['产品设计', '项目管理', '用户增长', 'A/B测试'],
    description: '负责产品规划与迭代，驱动用户增长与留存。',
  },
];
