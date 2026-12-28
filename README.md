# AI 求职助手

一个可自部署的 Web 项目：用户注册登录后上传简历，AI 解析为结构化档案并存档，
系统自动匹配推荐岗位（匹配打分、理由、差距、来源链接），并可针对目标岗位 JD
生成简历优化建议与优化版简历。

## 功能

- **登录注册**：邮箱 + 密码（scrypt 哈希存储），HttpOnly 会话 Cookie，用户数据隔离
- **简历分析存档**：上传 PDF / Word(.docx) / TXT 或粘贴文本，AI 解析为结构化档案
  （年限、技能、量化成果、优势、短板、市场定位、建议岗位与薪资区间），可编辑、多版本存档
- **岗位自动匹配**：按技能重合、薪资、城市、年限打分排序，展示匹配理由与差距；
  可筛选、搜索、标记已投 / 收藏 / 不感兴趣
- **简历优化**：选择岗位或粘贴 JD，生成关键词对齐建议与针对性优化版简历（可复制）
- **仪表盘**：档案概览、强匹配数、投递进度、薪资分布

## 技术栈

Node.js ≥ 22（使用内置 `node:sqlite`，零原生编译依赖）+ Express + 原生前端。
数据库为本地 SQLite 文件，无需额外部署数据库服务。

## 本地运行

```bash
npm install
cp .env.example .env   # 按需填写，见下方环境变量
npm start              # 打开 http://localhost:3000
```

不配置任何环境变量也能跑：AI 分析走本地规则解析降级模式，岗位为内置示例数据
（虚构公司与岗位，已标注「示例」）。

## 环境变量

| 变量 | 说明 |
| --- | --- |
| `PORT` | 服务端口，默认 3000 |
| `SESSION_SECRET` | 会话相关密钥，部署时改为随机长字符串 |
| `AI_API_KEY` | AI 接口密钥（OpenAI 兼容）。不填则本地规则降级 |
| `AI_BASE_URL` | AI 接口地址，默认 `https://api.openai.com/v1`，可指向任何 OpenAI 兼容服务 |
| `AI_MODEL` | 模型名，默认 `gpt-4o-mini` |
| `JOB_API_URL` | 外部岗位数据源接口（返回 JSON 数组，字段见下）。不填用示例岗位 |
| `JOB_API_KEY` | 岗位数据源的 Bearer 密钥（可选） |

岗位数据源返回格式（数组，每项字段）：
`title, company, city, salaryMinK, salaryMaxK, yearsMin, skills[], description, source, url`

接入各渠道公开岗位时，请遵守目标站点的服务条款与 robots 规则，优先使用官方
开放接口或合作数据源；页面上保留来源标注与原岗位链接。

## 部署

任意能跑 Node 22+ 的环境均可：

```bash
npm ci --omit=dev
PORT=3000 AI_API_KEY=... node server.js
```

- 数据保存在 `data/`（SQLite + 上传文件），部署时把该目录挂为持久卷并定期备份
- 生产环境建议置于 HTTPS 反向代理（Nginx / Caddy）之后
- `.env`、数据库、上传文件已在 `.gitignore` 中，切勿提交到仓库

## 隐私说明

简历与档案仅存储在部署方自己的服务器上，按用户隔离，仅本人可见。
本仓库不包含任何真实用户数据；示例岗位与示例人物均为虚构。

## License

MIT
