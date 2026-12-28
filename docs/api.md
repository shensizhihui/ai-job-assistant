# API 文档

基础路径 `/api`。鉴权使用 HttpOnly Cookie `session`（注册/登录后下发）。
错误统一格式：`{ "error": "说明", "code": "MACHINE_CODE", "requestId": "..." }`。
所有响应带 `X-Request-Id` 头；接口有速率限制（429 时返回 `RATE_LIMITED`）。

## 健康检查

| 方法 | 路径          | 鉴权 | 说明                        |
| ---- | ------------- | ---- | --------------------------- |
| GET  | `/api/health` | 否   | `{ ok, status, aiEnabled }` |

## 账号

| 方法 | 路径            | 鉴权 | 请求体                              | 说明                                    |
| ---- | --------------- | ---- | ----------------------------------- | --------------------------------------- |
| POST | `/api/register` | 否   | `{ email, password }`（密码 ≥8 位） | 注册并登录；邮箱重复 409                |
| POST | `/api/login`    | 否   | `{ email, password }`               | 登录；失败 401                          |
| POST | `/api/logout`   | 否   | —                                   | 注销并清除 Cookie                       |
| GET  | `/api/me`       | 否   | —                                   | `{ user: {id,email}\|null, aiEnabled }` |

## 简历（均需登录，数据按账号隔离）

| 方法   | 路径                       | 请求                                       | 说明                                              |
| ------ | -------------------------- | ------------------------------------------ | ------------------------------------------------- |
| POST   | `/api/resumes/upload`      | multipart `file`（PDF/DOCX/TXT/MD，≤10MB） | 提取文本→AI/本地解析→存档，返回 `{ id, profile }` |
| POST   | `/api/resumes/text`        | `{ title?, text }`（text ≥30 字）          | 粘贴文本解析存档                                  |
| GET    | `/api/resumes`             | —                                          | 本人简历版本列表（新→旧）                         |
| PUT    | `/api/resumes/:id/profile` | 任意 JSON 对象                             | 更新结构化档案                                    |
| DELETE | `/api/resumes/:id`         | —                                          | 删除本人简历                                      |

`profile` 字段：`name, years, skills[], targetRoles[], expectedSalaryK, city,
highlights[], summary, strengths[], gaps[], marketPosition, suggestedRoles[],
suggestedSalaryRangeK, mode('ai'|'local')`。

## 岗位与匹配（均需登录）

| 方法 | 路径                    | 请求体                                                                                                 | 说明                                                                                 |
| ---- | ----------------------- | ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------ |
| POST | `/api/jobs/refresh`     | —                                                                                                      | 从 `JOB_API_URL` 拉取岗位；未配置返回说明不伪造                                      |
| POST | `/api/jobs`             | `{ title, company, city?, salaryMinK?, salaryMaxK?, yearsMin?, skills?, description?, source?, url? }` | 手动添加岗位                                                                         |
| GET  | `/api/jobs/recommended` | —                                                                                                      | `{ hasResume, jobs[] }`，按匹配分降序，含 `score/reasons/gaps/matched/missing/state` |
| POST | `/api/jobs/:id/state`   | `{ state: 'applied'\|'saved'\|'ignored'\|null, note? }`                                                | 标记已投/收藏/不感兴趣，null 清除                                                    |

匹配打分：技能重合 60 + 薪资 20 + 城市 10 + 年限 10，满分 100。

外部岗位源协议：`JOB_API_URL` 需返回 JSON 数组，元素字段同手动添加；
配置 `JOB_API_KEY` 时以 `Authorization: Bearer <key>` 请求。

## 简历优化与仪表盘（均需登录）

| 方法 | 路径             | 请求体                           | 说明                                                                                                    |
| ---- | ---------------- | -------------------------------- | ------------------------------------------------------------------------------------------------------- |
| POST | `/api/optimize`  | `{ jobId? , jdText? }`（二选一） | 返回 `{ suggestions[], matchedKeywords[], missingKeywords[], optimizedResume, mode }`；不虚构经历与数字 |
| GET  | `/api/dashboard` | —                                | `{ hasResume, profile, totalJobs, strongMatches, states, salaryBuckets }`                               |
