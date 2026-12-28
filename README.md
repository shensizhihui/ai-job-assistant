# AI 求职助手（ai-job-assistant）

[![CI](https://github.com/shensizhihui/ai-job-assistant/actions/workflows/ci.yml/badge.svg)](https://github.com/shensizhihui/ai-job-assistant/actions/workflows/ci.yml)
![Node](https://img.shields.io/badge/node-%3E%3D22-brightgreen)
![License](https://img.shields.io/badge/license-MIT-blue)

一个可自部署的 Web 项目：用户邮箱注册登录后上传简历，AI 解析为结构化档案并存档，
系统自动匹配推荐岗位（匹配打分、理由、差距、来源链接），并可针对目标岗位 JD
生成简历优化建议与优化版简历。

**在线体验**：https://ai-job-assistant.ai-job-assistant-app.workers.dev
（Cloudflare Workers + D1 部署，邮箱注册即可使用；演示站未配置 AI key，走本地规则解析）

> 内置岗位与测试数据全部为**虚构示例**并已标注；配置外部岗位源后才显示真实岗位。
> 本项目不含任何真实个人信息。

## 功能

- **登录注册**：正式登录注册页（黑金高级风、登录/注册双 Tab），邮箱注册 +
  密码（scrypt 加盐哈希），邮箱格式校验、密码强度提示、记住登录状态，
  HttpOnly 会话 Cookie（带过期），登录接口独立限流，用户数据按账号隔离。
- **简历分析存档**：上传 PDF / Word(.docx) / TXT 或粘贴文本，AI 解析为结构化档案
  （技能、年限、期望薪资/城市、量化成果、优势、差距、市场定位、建议岗位与薪资带），
  档案可编辑、多版本存档。图片简历提示走 OCR 或粘贴文本。
- **岗位匹配推荐**：四维打分（技能 60 + 薪资 20 + 城市 10 + 年限 10），
  输出分数、匹配理由、差距与缺失技能；可标记已投 / 收藏 / 不感兴趣。
- **全渠道岗位接入**：通过 `JOB_API_URL` 接入任意返回 JSON 数组的公开岗位源；
  未配置时使用虚构示例岗位并明确标注，不伪造数据。也可手动添加 JD。
- **JD 简历优化**：对照岗位 JD 给出关键词对齐、改写建议与优化版简历（可复制下载），
  明确不虚构经历与数字。
- **仪表盘**：档案概览、岗位总数、强匹配数、投递状态分布、薪资带分布。
- **无 key 降级**：未配置 AI 接口时自动使用本地规则解析，主流程照常跑通。

## 快速开始

要求 Node.js >= 22（使用内置 SQLite，无需编译原生模块）。

```bash
git clone https://github.com/shensizhihui/ai-job-assistant.git
cd ai-job-assistant
npm install
cp .env.example .env   # 按需填写；生产环境必须设置 SESSION_SECRET
npm start              # http://localhost:3000
```

开发模式（文件变更自动重启）：`npm run dev`

## Cloudflare 部署

演示站即 Cloudflare Workers + D1 版本：单 Worker 托管前端与 `/api/*`，
D1 存用户、简历、岗位与状态数据。部署要点：创建 D1 数据库并执行建表迁移、
上传 Worker 并绑定 D1（binding 名 `DB`）、启用 workers.dev 子域；
`AI_API_KEY` 等敏感配置用 secret 注入，未配置时自动本地规则降级。

## Docker 部署

```bash
cp .env.example .env   # 至少填 SESSION_SECRET（openssl rand -hex 32）
docker compose up -d --build
# http://localhost:3000 ，数据持久化在 app-data 卷
```

镜像为多阶段构建、非 root 运行、带 `/api/health` 健康检查。

## 配置

全部配置经 `src/config/env.js` 用 zod 校验，非法配置启动即报错（fail-fast）。
常用项见 [.env.example](.env.example)：

| 变量                                      | 说明                            | 默认                     |
| ----------------------------------------- | ------------------------------- | ------------------------ |
| `PORT` / `HOST`                           | 监听地址                        | `3000` / `0.0.0.0`       |
| `DATA_DIR` / `DATABASE_PATH`              | 数据目录 / SQLite 路径          | `data` / `data/app.db`   |
| `SESSION_SECRET`                          | 会话密钥，**生产必填**          | —                        |
| `SESSION_TTL_DAYS` / `COOKIE_SECURE`      | 会话有效期 / HTTPS 时开 Secure  | `7` / `false`            |
| `AI_API_KEY` / `AI_BASE_URL` / `AI_MODEL` | OpenAI 兼容接口；不填走本地降级 | — / 官方 / `gpt-4o-mini` |
| `JOB_API_URL` / `JOB_API_KEY`             | 外部岗位源（JSON 数组）         | —                        |
| `RATE_LIMIT_*` / `AUTH_RATE_LIMIT_MAX`    | 接口与登录限流                  | 见 .env.example          |
| `MAX_UPLOAD_MB`                           | 简历上传大小上限                | `10`                     |

## 架构

分层单体：路由只做校验与响应，业务在 service，SQL 只在 repository，
领域纯逻辑（匹配打分、技能词典）无 IO、可独立单测。应用工厂 `createApp`
做依赖注入，测试时注入临时数据库即可全链路隔离验证。

```mermaid
flowchart TB
  subgraph Client["浏览器"]
    UI["public/ 原生前端"]
  end
  subgraph Server["Express 应用（src/）"]
    MW["middleware<br/>安全头 · 限流 · 鉴权 · 校验 · 错误处理 · 日志"]
    R["routes<br/>auth / resumes / jobs / optimize / dashboard"]
    S["services<br/>auth / resume / job / optimize / ai"]
    D["domain<br/>match 打分 · skills 词典 · errors"]
    REPO["repositories<br/>users / sessions / resumes / jobs"]
    DB[("SQLite<br/>迁移管理 schema_migrations")]
  end
  AI["OpenAI 兼容 AI 接口<br/>（可选，无 key 本地降级）"]
  SRC["外部岗位源 JOB_API_URL<br/>（可选）"]
  UI --> MW --> R --> S
  S --> D
  S --> REPO --> DB
  S -.-> AI
  S -.-> SRC
```

### 目录结构

```
├── server.js                  # 入口薄壳
├── src/
│   ├── index.js               # 启动、优雅关闭
│   ├── app.js                 # 应用工厂（依赖注入组装）
│   ├── config/env.js          # 环境配置校验（zod，fail-fast）
│   ├── routes/                # 路由层 + zod 请求 schema
│   ├── services/              # 业务层（auth/resume/job/optimize）
│   │   └── ai/                # AI 客户端 + 本地规则降级
│   ├── domain/                # 纯逻辑：匹配打分、技能词典、业务错误
│   ├── repositories/          # 数据访问层（全部 SQL 在此）
│   ├── db/                    # 连接、迁移（migrations/）、示例岗位种子
│   ├── middleware/            # 安全头/限流/鉴权/校验/错误/日志
│   └── utils/                 # 密码哈希、Cookie、日志、asyncHandler
├── public/                    # 原生前端（无构建步骤）
├── tests/
│   ├── unit/                  # 领域与工具单测
│   └── integration/           # supertest 全链路集成测试
├── docs/api.md                # API 文档
├── Dockerfile / docker-compose.yml
└── .github/workflows/ci.yml   # lint + format + test(Node 22/24) + docker build
```

## API

完整接口见 [docs/api.md](docs/api.md)。错误统一格式
`{ error, code, requestId }`，响应带 `X-Request-Id`。

## 安全与隐私

- 密码 scrypt 加盐哈希；会话 token 随机 32 字节、HttpOnly + SameSite=Lax + 过期；
  HTTPS 部署开启 `COOKIE_SECURE=true`。
- Helmet 安全头（含 CSP）、全局与登录双层限流、zod 输入校验、上传大小/数量限制。
- 日志（pino 结构化）自动脱敏 Cookie 与 Authorization。
- 简历与账号数据只存本地 SQLite，按账号隔离；`.env`、`data/` 已在 `.gitignore` 排除。
- 示例数据全部虚构；AI 优化明确禁止虚构经历与数字。

## 开发

```bash
npm run lint          # ESLint（flat config）
npm run format        # Prettier
npm test              # node:test 单元 + 集成测试
```

贡献约定见 [CONTRIBUTING.md](CONTRIBUTING.md)。

## License

[MIT](LICENSE)
