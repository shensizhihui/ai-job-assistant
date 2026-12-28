# 贡献指南

感谢参与 AI 求职助手！

## 开发环境

- Node.js >= 22（见 `.nvmrc`）
- `npm install` 安装依赖，`npm run dev` 启动开发服务（http://localhost:3000）

## 提交前检查

```bash
npm run lint          # ESLint
npm run format        # Prettier 格式化
npm test              # 单元 + 集成测试（node:test）
```

CI 会在 push / PR 时自动跑 lint、格式检查、测试（Node 22/24）与 Docker 构建。

## 架构约定

- 分层：`routes → services → repositories → db`，领域纯逻辑放 `src/domain/`。
- 路由只做校验与响应组装；业务规则进 service；SQL 只出现在 repository。
- 新增接口：在 `src/routes/schemas.js` 定义 zod schema，经 `validate` 中间件校验；
  错误统一抛 `src/domain/errors.js` 的 `AppError`，不要在路由里手写错误格式。
- 数据库变更：新增 `src/db/migrations/NNN-*.js` 并注册到 `src/db/migrate.js`，
  迁移必须幂等、可对已有库执行。
- 配置只从 `src/config/env.js` 读取并校验，禁止在业务代码里直接读 `process.env`。
- 密钥与个人信息禁止进仓库：示例数据必须虚构并标注「示例/虚构」。

## 提交信息

使用 Conventional Commits：`feat:` / `fix:` / `refactor:` / `docs:` / `test:` / `chore:`。
