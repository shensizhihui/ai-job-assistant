'use strict';
/**
 * 岗位匹配打分（纯函数，无 IO）：技能重合 60 + 薪资 20 + 城市 10 + 年限 10。
 * @returns {{score:number, reasons:string[], gaps:string[], matched:string[], missing:string[]}}
 */
function scoreJob(profile = {}, job = {}) {
  const reasons = [];
  const gaps = [];
  let score = 0;

  const jobSkills = job.skills || [];
  const have = new Set((profile.skills || []).map((s) => String(s).toLowerCase()));
  const matched = jobSkills.filter((s) => have.has(String(s).toLowerCase()));
  const missing = jobSkills.filter((s) => !have.has(String(s).toLowerCase()));
  if (jobSkills.length) {
    score += Math.round((matched.length / jobSkills.length) * 60);
    if (matched.length)
      reasons.push(`技能命中 ${matched.length}/${jobSkills.length}：${matched.join('、')}`);
    if (missing.length) gaps.push(`未体现技能：${missing.join('、')}`);
  }

  if (profile.expectedSalaryK && job.salaryMaxK) {
    if (job.salaryMaxK >= profile.expectedSalaryK) {
      score += 20;
      reasons.push(`薪资上限 ${job.salaryMaxK}K 达到期望 ${profile.expectedSalaryK}K`);
    } else {
      gaps.push(`薪资上限 ${job.salaryMaxK}K 低于期望 ${profile.expectedSalaryK}K`);
    }
  } else if (job.salaryMaxK) {
    score += 10;
  }

  if (profile.city && job.city) {
    if (job.city.includes(profile.city) || profile.city.includes(job.city)) {
      score += 10;
      reasons.push(`城市匹配：${job.city}`);
    } else {
      gaps.push(`城市不同：岗位在${job.city}`);
    }
  }

  if (profile.years != null && job.yearsMin != null) {
    if (profile.years >= job.yearsMin) {
      score += 10;
      reasons.push(`经验 ${profile.years} 年满足 ${job.yearsMin} 年要求`);
    } else {
      gaps.push(`经验要求 ${job.yearsMin} 年，当前 ${profile.years} 年`);
    }
  }

  return { score: Math.min(100, score), reasons, gaps, matched, missing };
}
module.exports = { scoreJob };
