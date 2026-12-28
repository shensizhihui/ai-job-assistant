'use strict';
const { localParseResume, localOptimize } = require('./local');

/** AI 服务：优先走模型接口，失败自动降级本地规则并保留 aiError 说明。 */
function createAiService(aiClient, logger) {
  return {
    enabled: aiClient.enabled,
    async analyzeResume(text) {
      if (!aiClient.enabled) return localParseResume(text);
      try {
        const out = await aiClient.chatJSON(
          '你是资深招聘顾问。把简历解析为 JSON，字段：name, years(数字), skills(数组), ' +
            'targetRoles(数组), expectedSalaryK(数字或null), city, highlights(量化成果数组), ' +
            'summary, strengths(数组), gaps(数组), marketPosition, suggestedRoles(数组), ' +
            'suggestedSalaryRangeK([下限,上限]或null)。只输出 JSON。',
          `简历文本：\n${text.slice(0, 12000)}`,
        );
        return { ...out, mode: 'ai' };
      } catch (err) {
        logger?.warn({ err }, 'AI 简历解析失败，降级本地规则');
        return { ...localParseResume(text), aiError: String(err.message || err) };
      }
    },
    async optimizeResume(profile, resumeText, jdText) {
      if (!aiClient.enabled) return localOptimize(profile, resumeText, jdText);
      try {
        const out = await aiClient.chatJSON(
          '你是资深简历顾问。对照岗位 JD 优化简历，输出 JSON：suggestions(建议数组), ' +
            'matchedKeywords(数组), missingKeywords(数组), optimizedResume(优化后简历全文文本)。' +
            '不得虚构经历与数字，只重组与改写已有内容。只输出 JSON。',
          `候选人档案：${JSON.stringify(profile)}\n\n原简历：\n${resumeText.slice(0, 8000)}\n\n岗位 JD：\n${jdText.slice(0, 6000)}`,
        );
        return { ...out, mode: 'ai' };
      } catch (err) {
        logger?.warn({ err }, 'AI 简历优化失败，降级本地规则');
        return {
          ...localOptimize(profile, resumeText, jdText),
          aiError: String(err.message || err),
        };
      }
    },
  };
}
module.exports = { createAiService };
