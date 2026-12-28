'use strict';
const $ = (id) => document.getElementById(id);
let allJobs = [];

async function api(path, opts = {}) {
  const res = await fetch(path, {
    headers: { 'Content-Type': 'application/json' },
    ...opts,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `请求失败 ${res.status}`);
  return data;
}
const esc = (s) => String(s ?? '').replace(/[&<>"']/g,
  (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- 鉴权（登录 / 注册页） ----------
let authMode = 'login';
const emailOk = (v) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.trim());

function setAuthMode(mode) {
  authMode = mode;
  const reg = mode === 'register';
  $('tabLogin').classList.toggle('active', !reg);
  $('tabRegister').classList.toggle('active', reg);
  $('tabLogin').setAttribute('aria-selected', String(!reg));
  $('tabRegister').setAttribute('aria-selected', String(reg));
  document.querySelector('.auth-tabs').classList.toggle('register', reg);
  $('confirmField').hidden = !reg;
  $('pwMeter').hidden = !reg;
  $('password').autocomplete = reg ? 'new-password' : 'current-password';
  $('password').placeholder = reg ? '至少 8 位，建议字母+数字' : '请输入密码';
  $('authSubmit').textContent = reg ? '注册并进入' : '登录';
  $('authSwitch').innerHTML = reg
    ? '已有账号？<a href="#" id="switchLink">去登录</a>'
    : '没有账号？<a href="#" id="switchLink">去注册</a>';
  $('switchLink').onclick = (e) => { e.preventDefault(); setAuthMode(reg ? 'login' : 'register'); };
  showAuthMsg('');
  updatePwHint();
}
$('tabLogin').onclick = () => setAuthMode('login');
$('tabRegister').onclick = () => setAuthMode('register');

function showAuthMsg(text, type = 'error') {
  const el = $('authMsg');
  el.textContent = text;
  el.className = 'auth-msg' + (text ? ` show ${type}` : '');
}
function fieldError(inputId, errId, text) {
  $(inputId).classList.toggle('invalid', !!text);
  const el = $(errId);
  el.textContent = text || '';
  el.classList.toggle('show', !!text);
  return !text;
}
function pwStrength(pw) {
  let s = 0;
  if (pw.length >= 8) s++;
  if (pw.length >= 12) s++;
  if (/[a-zA-Z]/.test(pw) && /\d/.test(pw)) s++;
  if (/[^a-zA-Z0-9]/.test(pw)) s++;
  return s;
}
function updatePwHint() {
  if (authMode !== 'register') { $('pwHint').textContent = ''; return; }
  const pw = $('password').value;
  const s = pwStrength(pw);
  $('pwMeter').className = 'pw-meter' + (pw ? ` s${Math.max(s, 1)}` : '');
  $('pwHint').textContent = !pw ? '至少 8 位，字母+数字更安全'
    : ['太短，至少 8 位', '较弱', '一般', '较强', '很强'][s] + (pw.length >= 8 ? '' : '，还差 ' + (8 - pw.length) + ' 位');
}
$('password').addEventListener('input', updatePwHint);
$('email').addEventListener('input', () => fieldError('email', 'emailErr', ''));
$('confirmPassword').addEventListener('input', () => fieldError('confirmPassword', 'confirmErr', ''));

function eyeToggle(inputId, btnId) {
  $(btnId).onclick = () => {
    const input = $(inputId);
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    $(btnId).textContent = show ? '隐藏' : '显示';
    input.focus();
  };
}
eyeToggle('password', 'pwEye');
eyeToggle('confirmPassword', 'confirmEye');

$('authForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const email = $('email').value.trim();
  const password = $('password').value;
  let ok = fieldError('email', 'emailErr', emailOk(email) ? '' : '请输入正确的邮箱地址');
  ok = fieldError('password', 'passwordErr',
    password.length >= 8 ? '' : '密码至少 8 位') && ok;
  if (authMode === 'register') {
    ok = fieldError('confirmPassword', 'confirmErr',
      $('confirmPassword').value === password ? '' : '两次输入的密码不一致') && ok;
  }
  if (!ok) { showAuthMsg('请检查标红的填写项'); return; }
  const btn = $('authSubmit');
  btn.disabled = true;
  btn.textContent = authMode === 'register' ? '注册中…' : '登录中…';
  try {
    await api(authMode === 'register' ? '/api/register' : '/api/login', {
      method: 'POST',
      body: JSON.stringify({ email, password, remember: $('remember').checked }),
    });
    showAuthMsg(authMode === 'register' ? '注册成功，正在进入…' : '登录成功，正在进入…', 'success');
    await boot();
  } catch (err) {
    const friendly = /已注册/.test(err.message) ? '该邮箱已注册，请直接登录'
      : /邮箱或密码错误/.test(err.message) ? '邮箱或密码错误，请检查后重试'
      : err.message;
    showAuthMsg(friendly);
  } finally {
    btn.disabled = false;
    btn.textContent = authMode === 'register' ? '注册并进入' : '登录';
  }
});

async function boot() {
  const { user, aiEnabled } = await api('/api/me');
  if (!user) {
    document.body.classList.add('auth-mode');
    $('appHeader').hidden = true;
    $('authView').hidden = false; $('appView').hidden = true;
    $('userBar').innerHTML = '';
    return;
  }
  document.body.classList.remove('auth-mode');
  $('appHeader').hidden = false;
  $('authView').hidden = true; $('appView').hidden = false;
  $('userBar').innerHTML = `${esc(user.email)} ${aiEnabled ? '' : '· 本地解析模式'}
    <button class="small secondary" id="logoutBtn">退出</button>`;
  $('logoutBtn').onclick = async () => {
    await api('/api/logout', { method: 'POST' });
    $('password').value = ''; $('confirmPassword').value = '';
    setAuthMode('login');
    showAuthMsg('已退出登录', 'success');
    boot();
  };
  await Promise.all([loadDashboard(), loadResumes(), loadJobs()]);
}
setAuthMode('login');

// ---------- 页签 ----------
document.querySelectorAll('.tabs button').forEach((btn) => {
  btn.onclick = () => {
    document.querySelectorAll('.tabs button').forEach((b) => b.classList.toggle('active', b === btn));
    document.querySelectorAll('.tab').forEach((t) => { t.hidden = t.id !== `tab-${btn.dataset.tab}`; });
  };
});

// ---------- 仪表盘 ----------
async function loadDashboard() {
  const d = await api('/api/dashboard');
  const p = d.profile || {};
  $('tab-dashboard').innerHTML = `
    <h2>仪表盘</h2>
    ${d.hasResume ? `<p class="muted">档案：${esc(p.years ?? '—')} 年经验 · 技能 ${(p.skills || []).map(esc).join('、') || '—'}
      · 期望 ${esc(p.expectedSalaryK ?? '—')}K · ${esc(p.city || '城市未填')}</p>`
      : '<p class="muted">尚未上传简历，先到「我的简历」上传，推荐会按你的档案匹配。</p>'}
    <div class="stats">
      <div class="stat"><b>${d.totalJobs}</b>在招岗位</div>
      <div class="stat"><b>${d.strongMatches}</b>强匹配（≥70 分）</div>
      <div class="stat"><b>${d.states.saved || 0}</b>已收藏</div>
      <div class="stat"><b>${d.states.applied || 0}</b>已投递</div>
    </div>
    <h3>薪资分布（上限）</h3>
    <p>${Object.entries(d.salaryBuckets).map(([k, v]) => `${k}：${v} 个`).join('　')}</p>`;
}

// ---------- 简历 ----------
async function loadResumes() {
  const list = await api('/api/resumes');
  $('resumeList').innerHTML = list.length ? list.map((r) => `
    <div class="job"><b>${esc(r.title)}</b> <span class="muted">${esc(r.created_at)} · ${esc(r.source)}</span>
      <button class="small secondary" onclick="deleteResume(${r.id})">删除</button></div>`).join('')
    : '<p class="muted">暂无存档</p>';
  const latest = list[0];
  if (latest) {
    const p = latest.profile;
    $('profileView').innerHTML = `
      <p><b>定位：</b>${esc(p.marketPosition || '—')}</p>
      <p><b>技能：</b>${(p.skills || []).map((s) => `<span class="tag">${esc(s)}</span>`).join('')}</p>
      <p><b>优势：</b>${(p.strengths || []).map(esc).join('；') || '—'}</p>
      <p><b>短板：</b>${(p.gaps || []).map(esc).join('；') || '—'}</p>
      <p><b>量化成果：</b>${(p.highlights || []).map(esc).join('；') || '—'}</p>
      <div class="row">
        <input id="editYears" type="number" placeholder="经验年限" value="${esc(p.years ?? '')}">
        <input id="editSalary" type="number" placeholder="期望月薪(K)" value="${esc(p.expectedSalaryK ?? '')}">
        <input id="editCity" placeholder="期望城市" value="${esc(p.city || '')}">
        <button onclick="saveProfile(${latest.id})">保存修正</button>
      </div>`;
    window._latestProfile = p;
  } else {
    $('profileView').innerHTML = '<p class="muted">上传简历后在此展示 AI 分析档案。</p>';
  }
}
window.deleteResume = async (id) => {
  await api(`/api/resumes/${id}`, { method: 'DELETE' });
  await Promise.all([loadResumes(), loadDashboard(), loadJobs()]);
};
window.saveProfile = async (id) => {
  const p = { ...window._latestProfile,
    years: Number($('editYears').value) || null,
    expectedSalaryK: Number($('editSalary').value) || null,
    city: $('editCity').value };
  await api(`/api/resumes/${id}/profile`, { method: 'PUT', body: JSON.stringify(p) });
  await Promise.all([loadResumes(), loadDashboard(), loadJobs()]);
};

$('uploadBtn').onclick = async () => {
  const file = $('resumeFile').files[0];
  if (!file) { $('resumeMsg').textContent = '请先选择文件'; return; }
  const form = new FormData();
  form.append('file', file);
  try {
    const res = await fetch('/api/resumes/upload', { method: 'POST', body: form });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || '上传失败');
    $('resumeMsg').textContent = '分析完成，已存档。';
    await Promise.all([loadResumes(), loadDashboard(), loadJobs()]);
  } catch (e) { $('resumeMsg').textContent = e.message; }
};
$('pasteBtn').onclick = async () => {
  try {
    await api('/api/resumes/text', {
      method: 'POST', body: JSON.stringify({ text: $('resumeText').value }),
    });
    $('resumeMsg').textContent = '分析完成，已存档。';
    await Promise.all([loadResumes(), loadDashboard(), loadJobs()]);
  } catch (e) { $('resumeMsg').textContent = e.message; }
};

// ---------- 岗位 ----------
async function loadJobs() {
  const { hasResume, jobs } = await api('/api/jobs/recommended');
  allJobs = jobs;
  $('jobsMsg').textContent = hasResume ? '' : '尚未上传简历，匹配分仅供参考。';
  $('optimizeJob').innerHTML = '<option value="">选择岗位（或下方粘贴 JD）</option>' +
    jobs.map((j) => `<option value="${j.id}">${esc(j.company)} · ${esc(j.title)}（${j.score} 分）</option>`).join('');
  renderJobs();
}
function renderJobs() {
  const kw = $('jobSearch').value.toLowerCase();
  const state = $('jobStateFilter').value;
  const list = allJobs.filter((j) =>
    (!state || j.state === state) &&
    (!kw || `${j.company} ${j.title} ${j.skills.join(' ')}`.toLowerCase().includes(kw)));
  $('jobList').innerHTML = list.length ? list.map((j) => `
    <div class="job">
      <span class="score">${j.score} 分</span>
      <h4>${esc(j.title)}</h4>
      <div class="muted">${esc(j.company)} · ${esc(j.city)} ·
        ${j.salaryMinK ?? '—'}–${j.salaryMaxK ?? '—'}K · ${j.yearsMin ?? '—'} 年+ · 来源：${esc(j.source)}</div>
      <div>${j.skills.map((s) => `<span class="tag">${esc(s)}</span>`).join('')}</div>
      ${j.reasons.map((r) => `<div class="reason">✓ ${esc(r)}</div>`).join('')}
      ${j.gaps.map((g) => `<div class="gap">△ ${esc(g)}</div>`).join('')}
      <p class="muted">${esc(j.description)}</p>
      <div class="row">
        ${j.url ? `<a href="${esc(j.url)}" target="_blank" rel="noopener">查看原岗位</a>` : ''}
        <button class="small secondary" onclick="setState(${j.id},'saved')">收藏</button>
        <button class="small secondary" onclick="setState(${j.id},'applied')">已投递</button>
        <button class="small secondary" onclick="setState(${j.id},'ignored')">不感兴趣</button>
        ${j.state ? `<span class="tag">${{ saved: '已收藏', applied: '已投递', ignored: '不感兴趣' }[j.state]}</span>` : ''}
      </div>
    </div>`).join('') : '<p class="muted">没有符合条件的岗位</p>';
}
window.setState = async (id, state) => {
  await api(`/api/jobs/${id}/state`, { method: 'POST', body: JSON.stringify({ state }) });
  await Promise.all([loadJobs(), loadDashboard()]);
};
$('jobSearch').oninput = renderJobs;
$('jobStateFilter').onchange = renderJobs;
$('refreshJobsBtn').onclick = async () => {
  try {
    const r = await api('/api/jobs/refresh', { method: 'POST' });
    $('jobsMsg').textContent = r.note || `已新增 ${r.added} 个岗位`;
    await loadJobs();
  } catch (e) { $('jobsMsg').textContent = e.message; }
};

// ---------- 优化 ----------
$('optimizeBtn').onclick = async () => {
  $('optimizeResult').innerHTML = '<p class="muted">生成中…</p>';
  try {
    const r = await api('/api/optimize', {
      method: 'POST',
      body: JSON.stringify({ jobId: $('optimizeJob').value || null, jdText: $('jdText').value }),
    });
    $('optimizeResult').innerHTML = `
      <h3>优化建议（${r.mode === 'ai' ? 'AI' : '本地规则'}）</h3>
      <ul>${(r.suggestions || []).map((s) => `<li>${esc(s)}</li>`).join('')}</ul>
      <p><b>已匹配关键词：</b>${(r.matchedKeywords || []).map(esc).join('、') || '—'}</p>
      <p><b>缺失关键词：</b>${(r.missingKeywords || []).map(esc).join('、') || '—'}</p>
      <h3>优化版简历</h3>
      <pre id="optimizedText">${esc(r.optimizedResume || '')}</pre>
      <button class="secondary" onclick="navigator.clipboard.writeText(document.getElementById('optimizedText').textContent)">复制优化版简历</button>`;
  } catch (e) {
    $('optimizeResult').innerHTML = `<p class="msg">${esc(e.message)}</p>`;
  }
};

boot();
