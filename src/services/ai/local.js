'use strict';
const { extractSkills } = require('../../domain/skills');

/** 本地规则解析：从简历文本提取结构化档案（无 AI key 时的降级模式）。 */
function localParseResume(text) {
  const skills = extractSkills(text);
  const yearsMatch = text.match(/(\d+)\s*年(?:以上)?(?:工作|开发|相关)?经验/);
  const salaryMatch = text.match(/(?:期望薪资|期望月薪)[：:\s]*(\d+)\s*[kK]/);
  const cityMatch = text.match(/(?:期望城市|工作城市|所在地|现居)[：:\s]*([^\s，,。\n]{2,6})/);
  const metrics = [
    ...text.matchAll(
      /[^。\n]*(?:提升|增长|降低|减少|优化|达成)[^。\n]*?\d+(?:\.\d+)?\s*%[^。\n]*/g,
    ),
  ]
    .slice(0, 6)
    .map((m) => m[0].trim());
  const lines = text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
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

/** 本地规则优化：对照 JD 找关键词缺口并生成建议（降级模式）。 */
function localOptimize(profile, resumeText, jdText) {
  const jdSkills = extractSkills(jdText);
  const have = new Set((profile.skills || []).map((s) => String(s).toLowerCase()));
  const missing = jdSkills.filter((s) => !have.has(s.toLowerCase()));
  const matched = jdSkills.filter((s) => have.has(s.toLowerCase()));
  const suggestions = [];
  if (matched.length)
    suggestions.push(`把已匹配的关键词前置到技能栏与项目首行：${matched.join('、')}`);
  if (missing.length)
    suggestions.push(`JD 提到但简历未体现的关键词（有经验才补，切勿虚构）：${missing.join('、')}`);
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

module.exports = { localParseResume, localOptimize };
