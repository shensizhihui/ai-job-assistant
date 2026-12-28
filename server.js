'use strict';
require('node:fs').existsSync('.env') && process.loadEnvFile('.env');

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const express = require('express');
const multer = require('multer');
const { DatabaseSync } = require('node:sqlite');
const { analyzeResume, optimizeResume } = require('./lib/ai');
const { scoreJob } = require('./lib/match');
const seedJobs = require('./lib/seedJobs');

const PORT = process.env.PORT || 3000;
const DATA_DIR = path.join(__dirname, 'data');
const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const db = new DatabaseSync(path.join(DATA_DIR, 'app.db'));
db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS resumes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  title TEXT NOT NULL,
  source TEXT NOT NULL,
  raw_text TEXT NOT NULL DEFAULT '',
  profile_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS jobs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL, company TEXT NOT NULL, city TEXT DEFAULT '',
  salary_min_k INTEGER, salary_max_k INTEGER, years_min INTEGER,
  skills_json TEXT DEFAULT '[]', description TEXT DEFAULT '',
  source TEXT DEFAULT '', url TEXT DEFAULT '',
  created_at TEXT DEFAULT (datetime('now')),
  UNIQUE(title, company, url)
);
CREATE TABLE IF NOT EXISTS job_states (
  user_id INTEGER NOT NULL, job_id INTEGER NOT NULL,
  state TEXT NOT NULL, note TEXT DEFAULT '',
  PRIMARY KEY (user_id, job_id)
);
`);

// 首次启动导入示例岗位（虚构）
const insertJob = db.prepare(
  `INSERT OR IGNORE INTO jobs (title, company, city, salary_min_k, salary_max_k, years_min, skills_json, description, source, url)
   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
for (const j of seedJobs) {
  insertJob.run(j.title, j.company, j.city, j.salaryMinK, j.salaryMaxK, j.yearsMin,
    JSON.stringify(j.skills), j.description, j.source, j.url);
}

const app = express();
app.use(express.json({ limit: '2mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// ---------- 鉴权 ----------
function hashPassword(pw) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(pw, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}
function verifyPassword(pw, stored) {
  const [salt, hash] = stored.split(':');
  const candidate = crypto.scryptSync(pw, salt, 64).toString('hex');
  return crypto.timingSafeEqual(Buffer.from(hash), Buffer.from(candidate));
}
function parseCookies(req) {
  const out = {};
  for (const part of (req.headers.cookie || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}
function currentUser(req) {
  const token = parseCookies(req).session;
  if (!token) return null;
  return db.prepare(
    'SELECT u.id, u.email FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?'
  ).get(token) || null;
}
function requireAuth(req, res, next) {
  req.user = currentUser(req);
  if (!req.user) return res.status(401).json({ error: '未登录' });
  next();
}
function startSession(res, userId) {
  const token = crypto.randomBytes(32).toString('hex');
  db.prepare('INSERT INTO sessions (token, user_id) VALUES (?, ?)').run(token, userId);
  res.setHeader('Set-Cookie',
    `session=${token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${7 * 24 * 3600}`);
}

app.post('/api/register', (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return res.status(400).json({ error: '邮箱格式不正确' });
  }
  if (!password || password.length < 8) {
    return res.status(400).json({ error: '密码至少 8 位' });
  }
  try {
    const info = db.prepare('INSERT INTO users (email, password_hash) VALUES (?, ?)')
      .run(email.toLowerCase(), hashPassword(password));
    startSession(res, Number(info.lastInsertRowid));
    res.json({ ok: true, email: email.toLowerCase() });
  } catch {
    res.status(409).json({ error: '该邮箱已注册' });
  }
});

app.post('/api/login', (req, res) => {
  const { email, password } = req.body || {};
  const user = db.prepare('SELECT * FROM users WHERE email = ?')
    .get(String(email || '').toLowerCase());
  if (!user || !verifyPassword(String(password || ''), user.password_hash)) {
    return res.status(401).json({ error: '邮箱或密码错误' });
  }
  startSession(res, user.id);
  res.json({ ok: true, email: user.email });
});

app.post('/api/logout', (req, res) => {
  const token = parseCookies(req).session;
  if (token) db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
  res.setHeader('Set-Cookie', 'session=; HttpOnly; Path=/; Max-Age=0');
  res.json({ ok: true });
});

app.get('/api/me', (req, res) => {
  const user = currentUser(req);
  res.json({ user: user ? { id: user.id, email: user.email } : null,
             aiEnabled: Boolean(process.env.AI_API_KEY) });
});

// ---------- 简历 ----------
const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    filename: (req, file, cb) =>
      cb(null, `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${path.extname(file.originalname)}`),
  }),
  limits: { fileSize: 10 * 1024 * 1024 },
});

async function extractText(file) {
  const ext = path.extname(file.originalname).toLowerCase();
  if (ext === '.pdf') {
    const pdfParse = require('pdf-parse');
    const data = await pdfParse(fs.readFileSync(file.path));
    return data.text;
  }
  if (ext === '.docx') {
    const mammoth = require('mammoth');
    const { value } = await mammoth.extractRawText({ path: file.path });
    return value;
  }
  if (['.txt', '.md'].includes(ext)) return fs.readFileSync(file.path, 'utf8');
  if (['.png', '.jpg', '.jpeg', '.webp'].includes(ext)) {
    throw new Error('图片简历需要 OCR：请配置支持视觉的 AI 接口，或改用粘贴文本方式');
  }
  throw new Error('不支持的文件类型，请上传 PDF / Word(.docx) / TXT');
}

app.post('/api/resumes/upload', requireAuth, upload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: '未收到文件' });
    const text = await extractText(req.file);
    if (!text.trim()) return res.status(400).json({ error: '未能从文件中提取文本' });
    const profile = await analyzeResume(text);
    const info = db.prepare(
      'INSERT INTO resumes (user_id, title, source, raw_text, profile_json) VALUES (?, ?, ?, ?, ?)')
      .run(req.user.id, req.file.originalname, 'upload', text, JSON.stringify(profile));
    res.json({ id: Number(info.lastInsertRowid), profile });
  } catch (e) {
    res.status(400).json({ error: String(e.message || e) });
  }
});

app.post('/api/resumes/text', requireAuth, async (req, res) => {
  const { title, text } = req.body || {};
  if (!text || text.trim().length < 30) {
    return res.status(400).json({ error: '简历文本太短' });
  }
  const profile = await analyzeResume(text);
  const info = db.prepare(
    'INSERT INTO resumes (user_id, title, source, raw_text, profile_json) VALUES (?, ?, ?, ?, ?)')
    .run(req.user.id, title || '粘贴的简历', 'paste', text, JSON.stringify(profile));
  res.json({ id: Number(info.lastInsertRowid), profile });
});

app.get('/api/resumes', requireAuth, (req, res) => {
  const rows = db.prepare(
    'SELECT id, title, source, profile_json, created_at FROM resumes WHERE user_id = ? ORDER BY id DESC')
    .all(req.user.id);
  res.json(rows.map((r) => ({ ...r, profile: JSON.parse(r.profile_json), profile_json: undefined })));
});

app.put('/api/resumes/:id/profile', requireAuth, (req, res) => {
  const info = db.prepare('UPDATE resumes SET profile_json = ? WHERE id = ? AND user_id = ?')
    .run(JSON.stringify(req.body || {}), req.params.id, req.user.id);
  if (!info.changes) return res.status(404).json({ error: '简历不存在' });
  res.json({ ok: true });
});

app.delete('/api/resumes/:id', requireAuth, (req, res) => {
  db.prepare('DELETE FROM resumes WHERE id = ? AND user_id = ?').run(req.params.id, req.user.id);
  res.json({ ok: true });
});

function latestProfile(userId) {
  const row = db.prepare(
    'SELECT * FROM resumes WHERE user_id = ? ORDER BY id DESC LIMIT 1').get(userId);
  return row ? { resume: row, profile: JSON.parse(row.profile_json) } : null;
}

// ---------- 岗位与匹配 ----------
function jobRow(r) {
  return {
    id: r.id, title: r.title, company: r.company, city: r.city,
    salaryMinK: r.salary_min_k, salaryMaxK: r.salary_max_k, yearsMin: r.years_min,
    skills: JSON.parse(r.skills_json || '[]'), description: r.description,
    source: r.source, url: r.url, createdAt: r.created_at,
  };
}

/** 从外部数据源拉取岗位（全渠道接入点）：JOB_API_URL 返回 JSON 数组。 */
app.post('/api/jobs/refresh', requireAuth, async (req, res) => {
  if (!process.env.JOB_API_URL) {
    return res.json({ ok: true, added: 0, note: '未配置 JOB_API_URL，当前为示例岗位；配置后可接入各渠道公开岗位源' });
  }
  try {
    const headers = process.env.JOB_API_KEY
      ? { Authorization: `Bearer ${process.env.JOB_API_KEY}` } : {};
    const resp = await fetch(process.env.JOB_API_URL, { headers });
    if (!resp.ok) throw new Error(`岗位源返回 ${resp.status}`);
    const list = await resp.json();
    let added = 0;
    for (const j of Array.isArray(list) ? list : []) {
      const info = insertJob.run(j.title, j.company, j.city || '', j.salaryMinK ?? null,
        j.salaryMaxK ?? null, j.yearsMin ?? null, JSON.stringify(j.skills || []),
        j.description || '', j.source || '外部渠道', j.url || '');
      added += Number(info.changes);
    }
    res.json({ ok: true, added });
  } catch (e) {
    res.status(502).json({ error: String(e.message || e) });
  }
});

app.post('/api/jobs', requireAuth, (req, res) => {
  const j = req.body || {};
  if (!j.title || !j.company) return res.status(400).json({ error: '岗位名与公司必填' });
  const info = insertJob.run(j.title, j.company, j.city || '', j.salaryMinK ?? null,
    j.salaryMaxK ?? null, j.yearsMin ?? null, JSON.stringify(j.skills || []),
    j.description || '', j.source || '手动添加', j.url || '');
  res.json({ ok: true, added: Number(info.changes) });
});

app.get('/api/jobs/recommended', requireAuth, (req, res) => {
  const latest = latestProfile(req.user.id);
  const profile = latest ? latest.profile : {};
  const states = Object.fromEntries(db.prepare(
    'SELECT job_id, state, note FROM job_states WHERE user_id = ?').all(req.user.id)
    .map((s) => [s.job_id, s]));
  const jobs = db.prepare('SELECT * FROM jobs ORDER BY id DESC').all().map(jobRow)
    .map((job) => ({ ...job, ...scoreJob(profile, job), state: states[job.id]?.state || null }))
    .sort((a, b) => b.score - a.score);
  res.json({ hasResume: Boolean(latest), jobs });
});

app.post('/api/jobs/:id/state', requireAuth, (req, res) => {
  const { state, note } = req.body || {};
  if (!['applied', 'saved', 'ignored', null].includes(state ?? null)) {
    return res.status(400).json({ error: '状态不合法' });
  }
  if (!state) {
    db.prepare('DELETE FROM job_states WHERE user_id = ? AND job_id = ?')
      .run(req.user.id, req.params.id);
  } else {
    db.prepare(`INSERT INTO job_states (user_id, job_id, state, note) VALUES (?, ?, ?, ?)
                ON CONFLICT(user_id, job_id) DO UPDATE SET state = excluded.state, note = excluded.note`)
      .run(req.user.id, req.params.id, state, note || '');
  }
  res.json({ ok: true });
});

// ---------- 简历优化 ----------
app.post('/api/optimize', requireAuth, async (req, res) => {
  const { jobId, jdText } = req.body || {};
  const latest = latestProfile(req.user.id);
  if (!latest) return res.status(400).json({ error: '请先上传简历' });
  let jd = jdText || '';
  if (!jd && jobId) {
    const job = db.prepare('SELECT * FROM jobs WHERE id = ?').get(jobId);
    if (!job) return res.status(404).json({ error: '岗位不存在' });
    jd = `${job.title}（${job.company}）\n技能要求：${JSON.parse(job.skills_json || '[]').join('、')}\n${job.description}`;
  }
  if (!jd.trim()) return res.status(400).json({ error: '请选择岗位或粘贴 JD' });
  const result = await optimizeResume(latest.profile, latest.resume.raw_text, jd);
  res.json(result);
});

// ---------- 仪表盘 ----------
app.get('/api/dashboard', requireAuth, (req, res) => {
  const latest = latestProfile(req.user.id);
  const profile = latest ? latest.profile : {};
  const jobs = db.prepare('SELECT * FROM jobs').all().map(jobRow);
  const scored = jobs.map((j) => scoreJob(profile, j).score);
  const states = db.prepare(
    'SELECT state, COUNT(*) AS n FROM job_states WHERE user_id = ? GROUP BY state')
    .all(req.user.id);
  res.json({
    hasResume: Boolean(latest),
    profile,
    totalJobs: jobs.length,
    strongMatches: scored.filter((s) => s >= 70).length,
    states: Object.fromEntries(states.map((s) => [s.state, s.n])),
    salaryBuckets: {
      '<20K': jobs.filter((j) => (j.salaryMaxK || 0) < 20).length,
      '20-30K': jobs.filter((j) => j.salaryMaxK >= 20 && j.salaryMaxK < 30).length,
      '30-40K': jobs.filter((j) => j.salaryMaxK >= 30 && j.salaryMaxK < 40).length,
      '40K+': jobs.filter((j) => (j.salaryMaxK || 0) >= 40).length,
    },
  });
});

app.listen(PORT, () => console.log(`AI 求职助手已启动：http://localhost:${PORT}`));
