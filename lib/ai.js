'use strict';
/**
 * AI 调用层：OpenAI 兼容接口（环境变量配置）。
 * 未配置 AI_API_KEY 时自动降级为本地规则解析，保证无 key 也能跑通主流程。
 */

const SKILL_DICT = [
  'JavaScript', 'TypeScript', 'React', 'Vue', 'Node.js', 'Python', 'Java', 'Go', 'Rust',
  'SQL', 'MySQL', 'PostgreSQL', 'Redis', 'MongoDB', 'Elasticsearch', 'Kafka', 'Spark',
  'Docker', 'Kubernetes', 'AWS', 'Linux', 'Git', 'CI/CD',
  '机器学习', '深度学习', 'NLP', '计算机视觉', '大模型', 'LLM', 'RAG', 'Agent',
  'Prompt Engineering', '微调', 'SFT', 'PyTorch', 'TensorFlow', '数据分析', 'BI',
  '产品设计', '项目管理', '用户增长', 'A/B测试', 'Figma', 'Axure',
];

function aiConfigured() {
  return Boolean(process.env.AI_API_KEY);
}

async function chatJSON(system, user) {
  const base = (process.env.AI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '');
  const res = await fetch(`${base}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${process.env.AI_API_KEY}`,
    },
    body: JSON.stringify({
      model: process.env.AI_MODEL || 'gpt-4o-mini',
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
      response_format: { type: 'json_object' },
      temperature: 0.3,
    }),
  });
  if (!res.ok) throw new Error(`AI 接口返回 ${res.status}`);
  const data = await res.json();
  return JSON.parse(data.choices[0].message.content);
}

/** 本地规则解析：从简历文本提取结构化档案（降级模式）。 */
function localParseResume(text) {
  const skills = SKILL_DICT.filter((s) =>
    text.toLowerCase().includes(s.toLowerCase()));
  const yearsMatch = text.match(/(\d+)\s*年(?:以上)?(?:工作|开发|相关)?经验/);
  const salaryMatch = text.match(/(?:期望薪资|期望月薪)[：:\s]*(\d+)\s*[kK]/);
  const cityMatch = text.match(/(?:期望城市|工作城市|所在地|现居)[：:\s]*([^\s，,。\n]{2,6})/);
  const metrics = [...text.matchAll(/[^。\n]*(?:提升|增长|降低|减少|优化|达成)[^。\n]*?\d+(?:\.\d+)?\s*%[^。\n]*/g)]
    .slice(0, 6).map((m) => m[0].trim());
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  return {
    name: '',
    years: yearsMatch ? Number(yearsMatch[1]) : null,
    skills,
    targetRoles: [],
    expectedSalaryK: salaryMatch ? Number(salaryMatch[1]) : null,
    city: cityMatch ? cityMatch[1] : '',
    highlights: metrics,
    summary: lines.slice(0, 3).join(' '),
    strengths: skills.slice(0, 5).map((s) => `具备 ${s} 相关经验`),
    gaps: ['本地规则解析为降级模式，配置 AI_API_KEY 后可获得更完整的分析'],
    marketPosition: '（降级模式）基于关键词提取的初步定位',
    suggestedRoles: [],
    suggestedSalaryRangeK: null,
    mode: 'local',
  };
}

async function analyzeResume(text) {
  if (!aiConfigured()) return localParseResume(text);
  try {
    const out = await chatJSON(
      '你是资深招聘顾问。把简历解析为 JSON，字段：name, years(数字), skills(数组), ' +
      'targetRoles(数组), expectedSalaryK(数字或null), city, highlights(量化成果数组), ' +
      'summary, strengths(数组), gaps(数组), marketPosition, suggestedRoles(数组), ' +
      'suggestedSalaryRangeK([下限,上限]或null)。只输出 JSON。',
      `简历文本：\n${text.slice(0, 12000)}`);
    return { ...out, mode: 'ai' };
  } catch (e) {
    return { ...localParseResume(text), aiError: String(e.message || e) };
  }
}

/** 本地规则优化：对照 JD 找关键词缺口并生成建议（降级模式）。 */
function localOptimize(profile, resumeText, jdText) {
  const jdSkills = SKILL_DICT.filter((s) =>
    jdText.toLowerCase().includes(s.toLowerCase()));
  const have = new Set((profile.skills || []).map((s) => s.toLowerCase()));
  const missing = jdSkills.filter((s) => !have.has(s.toLowerCase()));
  const matched = jdSkills.filter((s) => have.has(s.toLowerCase()));
  const suggestions = [];
  if (matched.length) suggestions.push(`把已匹配的关键词前置到技能栏与项目首行：${matched.join('、')}`);
  if (missing.length) suggestions.push(`JD 提到但简历未体现的关键词（有经验才补，切勿虚构）：${missing.join('、')}`);
  suggestions.push('每个项目用 STAR 结构重写：背景一句话、你的动作、量化结果（数字前置）');
  suggestions.push('删除与目标岗位无关的经历细节，把版面让给最相关的 2-3 个项目');
  if (!(profile.highlights || []).length) {
    suggestions.push('补充量化成果：效率、成本、准确率、用户量等可核查数字');
  }
  return {
    suggestions,
    matchedKeywords: matched,
    missingKeywords: missing,
    optimizedResume: resumeText,
    mode: 'local',
  };
}

async function optimizeResume(profile, resumeText, jdText) {
  if (!aiConfigured()) return localOptimize(profile, resumeText, jdText);
  try {
    const out = await chatJSON(
      '你是资深简历顾问。对照岗位 JD 优化简历，输出 JSON：suggestions(建议数组), ' +
      'matchedKeywords(数组), missingKeywords(数组), optimizedResume(优化后简历全文文本)。' +
      '不得虚构经历与数字，只重组与改写已有内容。只输出 JSON。',
      `候选人档案：${JSON.stringify(profile)}\n\n原简历：\n${resumeText.slice(0, 8000)}\n\n岗位 JD：\n${jdText.slice(0, 6000)}`);
    return { ...out, mode: 'ai' };
  } catch (e) {
    return { ...localOptimize(profile, resumeText, jdText), aiError: String(e.message || e) };
  }
}

module.exports = { analyzeResume, optimizeResume, localParseResume, SKILL_DICT };
