(() => {
'use strict';
const BASE = "https://fqbkcxyojogknhbashng.supabase.co/functions/v1/app";
const TOKEN_KEY = 'behavior-balance.token';

class ApiError extends Error {
  constructor(code, status = 0) {
    super(code);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
  }
}

function readToken() {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

function writeToken(token) {
  try {
    localStorage.setItem(TOKEN_KEY, token);
  } catch {
    // 隐私模式下无法持久化，本次访问内仍可通过内存里的返回值继续使用。
  }
}

function forgetToken() {
  try {
    localStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore
  }
}

function authHeaders() {
  const token = readToken();
  return token ? { authorization: `Bearer ${token}` } : {};
}

async function api(path, { method = 'GET', body } = {}) {
  const init = { method, credentials: 'same-origin', headers: authHeaders() };
  if (body !== undefined) {
    init.headers['content-type'] = 'application/json';
    init.body = JSON.stringify(body);
  }
  let response;
  try {
    response = await fetch(`${BASE}${path}`, init);
  } catch {
    throw new ApiError('network_unavailable');
  }
  let data = null;
  try {
    data = await response.json();
  } catch {
    // 非 JSON 响应（例如网关错误页）按失败处理。
  }
  if (!response.ok) {
    if (data?.error === 'login_required') forgetToken();
    throw new ApiError(data?.error || 'request_failed', response.status);
  }
  if (data && typeof data.token === 'string') writeToken(data.token);
  if (path === '/api/auth/logout') forgetToken();
  return data;
}

async function downloadCsv(path, filename) {
  let response;
  try {
    response = await fetch(`${BASE}${path}`, { credentials: 'same-origin', headers: authHeaders() });
  } catch {
    throw new ApiError('network_unavailable');
  }
  if (!response.ok) {
    if (response.status === 401) forgetToken();
    throw new ApiError('export_failed', response.status);
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

const ICONS = {
  scale: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v18M8 21h8M5 7h14"/><path d="M5 7 2.5 13a3.2 3.2 0 0 0 6 0L6 7"/><path d="M19 7l2.5 6a3.2 3.2 0 0 1-6 0L18 7"/><circle cx="12" cy="4.4" r="1.1"/></svg>',
  book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6.2A2.2 2.2 0 0 1 6.2 4H20v15.4H6.2A2.2 2.2 0 0 0 4 21.6z"/><path d="M4 17.4A2.2 2.2 0 0 1 6.2 15H20"/><path d="M8 8h8M8 11h5"/></svg>',
  compass: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><path d="m8.6 12.2 2.2 2.3 4.7-5"/></svg>',
  chat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.6a8.3 8.3 0 0 1-8.8 8.3 8.8 8.8 0 0 1-3.3-.6L4 21l1.8-4.3A8.2 8.2 0 0 1 3.6 11.6 8.3 8.3 0 0 1 12 3.3a8.3 8.3 0 0 1 9 8.3z"/><path d="M8.4 11.6h.01M12 11.6h.01M15.6 11.6h.01"/></svg>',
  user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="3.8"/><path d="M4.5 20.5c0-3.8 3.4-5.8 7.5-5.8s7.5 2 7.5 5.8"/></svg>',
  sliders: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h9M17 7h3M4 17h4M12 17h8"/><circle cx="15" cy="7" r="2"/><circle cx="10" cy="17" r="2"/></svg>',
  heart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20.2s-7.2-4.4-7.2-9.4A4.2 4.2 0 0 1 12 7.4a4.2 4.2 0 0 1 7.2 3.4c0 5-7.2 9.4-7.2 9.4z"/></svg>',
  download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11m0 0 4.2-4.2M12 15l-4.2-4.2M4.5 20h15"/></svg>',
};

function icon(name, className = 'icon') {
  const span = document.createElement('span');
  span.className = className;
  const markup = ICONS[name];
  if (markup) span.innerHTML = markup;
  span.setAttribute('aria-hidden', 'true');
  return span;
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

function actionButton(label, className, onClick) {
  const button = el('button', className);
  button.type = 'button';
  button.append(el('span', 'btn-label', label));
  if (onClick) button.addEventListener('click', onClick);
  return button;
}

function avatarNode(name, avatar, className = 'avatar') {
  const node = el('div', className);
  const letter = (name || '?').slice(0, 1);
  if (typeof avatar === 'string' && avatar.startsWith('data:image/')) {
    const img = document.createElement('img');
    img.src = avatar;
    img.alt = '';
    img.addEventListener('error', () => {
      img.remove();
      node.classList.remove('has-img');
      node.textContent = letter;
    });
    node.classList.add('has-img');
    node.append(img);
  } else {
    node.textContent = letter;
  }
  return node;
}

const ERROR_TEXT = {
  login_required: '登录已过期，请重新登录',
  invalid_credentials: '用户名或口令不正确',
  invalid_username: '用户名需 3–32 位，只能包含字母、数字、- 和 _',
  invalid_password: '口令至少 8 位',
  invalid_input: '提交的内容不完整',
  invalid_date: '日期不正确',
  invalid_behavior: '这个行为不存在',
  username_taken: '这个用户名已经被注册了',
  rate_limited: '尝试太频繁，请稍后再试',
  no_test_result: '还没有行为检查结果',
  plan_required: '先定好本月追星计划，再记这一笔',
  payload_too_large: '内容太大了，换小一点的再试',
  comment_limit: '这条动态的评论已经满了',
  forbidden: '没有权限',
  not_found: '没有找到内容',
  network_unavailable: '网络不通，请检查网络后重试',
  service_unavailable: '服务暂时不可用，稍后再试',
  request_failed: '请求没有成功，稍后再试',
  export_failed: '导出失败，稍后再试',
};

function errorText(error) {
  return ERROR_TEXT[error?.code] || '出了点问题，稍后再试';
}

function fmtSigned(value) {
  const number = Number(value) || 0;
  return number > 0 ? `+${number}` : String(number);
}

function fmtScore(value) {
  const number = Number(value) || 0;
  return Number.isInteger(number) ? String(number) : number.toFixed(1);
}

function fmtDate(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getMonth() + 1}月${date.getDate()}日`;
}

function fmtDateTime(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (value) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function fmtTime(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (value) => String(value).padStart(2, '0');
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function timeAgo(iso) {
  const time = Date.parse(iso);
  if (!Number.isFinite(time)) return '';
  const diff = Date.now() - time;
  if (diff < 60e3) return '刚刚';
  if (diff < 3600e3) return `${Math.floor(diff / 60e3)} 分钟前`;
  if (diff < 24 * 3600e3) return `${Math.floor(diff / 3600e3)} 小时前`;
  if (diff < 48 * 3600e3) return '昨天';
  return fmtDate(iso);
}

function todayLocal() {
  const date = new Date();
  const pad = (value) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}


function textInput(type, placeholder, autocomplete) {
  const input = el('input', 'input');
  input.type = type;
  input.placeholder = placeholder;
  if (autocomplete) input.autocomplete = autocomplete;
  return input;
}

function field(labelText, inputEl) {
  const wrap = el('label', 'field');
  wrap.append(el('span', 'field-label', labelText), inputEl);
  return wrap;
}

function loadingCard(text = '正在载入…') {
  return el('div', 'loading', text);
}

function errorPanel(error, ctx) {
  const card = el('section', 'card empty-card');
  card.append(el('h2', 'empty-title', '出了点问题'), el('p', 'empty-text', errorText(error)));
  const retry = actionButton('重试', 'btn btn-primary', () => ctx.reload());
  card.append(retry);
  return card;
}

const MODE_META = {
  fandom: { label: '追星行为', hint: '每一次投入都会消耗星币' },
  self: { label: '自我关注行为', hint: '每一次照顾自己都会赚取星币' },
};

const POST_TYPE_LABEL = { card: '镜像', balance: '余额', mood: '心情', text: '动态' };

function renderLogin(ctx) {
  const page = el('div', 'auth');
  const card = el('div', 'auth-card');

  const brand = el('div', 'auth-brand');
  const mark = el('div', 'brand-mark big');
  mark.append(icon('scale', 'icon icon-brand'));
  brand.append(mark, el('h1', 'auth-title', '行为天平'), el('p', 'auth-sub', '把追星的投入和照顾自己的回响，记在同一个天平上。'));
  card.append(brand);

  const tabs = el('div', 'seg auth-tabs');
  const loginTab = el('button', 'seg-item active', '登录');
  const registerTab = el('button', 'seg-item', '注册');
  loginTab.type = 'button';
  registerTab.type = 'button';
  tabs.append(loginTab, registerTab);
  card.append(tabs);

  const form = el('form', 'auth-form');
  const username = textInput('text', '用户名（字母 / 数字）', 'username');
  username.required = true;
  const password = textInput('password', '口令（至少 8 位）', 'current-password');
  password.required = true;
  const nickname = textInput('text', '昵称（可选，展示在广场）', 'nickname');
  const nicknameField = field('昵称', nickname);
  nicknameField.classList.add('hidden');
  const formError = el('p', 'form-error');
  const submit = el('button', 'btn btn-primary btn-block', '登录');
  submit.type = 'submit';
  form.append(field('用户名', username), field('口令', password), nicknameField, formError, submit);
  card.append(form);

  card.append(el('div', 'auth-divider', '或者'));
  const guest = el('button', 'btn btn-ghost btn-block', '以游客身份进入');
  guest.type = 'button';
  card.append(guest);

  card.append(el('p', 'auth-note', '管理员使用管理账号登录；游客记录同样保存，可用于项目分析。'));
  card.append(el('p', 'auth-version', '示教版 v0.2 · 追星心理镜像为 CTB 项目定稿题库'));
  page.append(card);

  let mode = 'login';
  function setMode(next) {
    mode = next;
    loginTab.classList.toggle('active', mode === 'login');
    registerTab.classList.toggle('active', mode === 'register');
    nicknameField.classList.toggle('hidden', mode !== 'register');
    password.autocomplete = mode === 'login' ? 'current-password' : 'new-password';
    submit.textContent = mode === 'login' ? '登录' : '创建账号';
    formError.textContent = '';
  }
  loginTab.addEventListener('click', () => setMode('login'));
  registerTab.addEventListener('click', () => setMode('register'));

  let busy = false;
  async function run(action, successMessage) {
    if (busy) return;
    busy = true;
    formError.textContent = '';
    submit.disabled = true;
    guest.disabled = true;
    try {
      const data = await action();
      ctx.state.user = data.user;
      try { await ctx.refreshMe(); } catch { /* 后续页面会再次读取 */ }
      ctx.toast(successMessage);
      ctx.go('#/test');
    } catch (error) {
      formError.textContent = errorText(error);
    } finally {
      busy = false;
      submit.disabled = false;
      guest.disabled = false;
    }
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (mode === 'login') {
      void run(() => api('/api/auth/login', { method: 'POST', body: { username: username.value, password: password.value } }), '欢迎回来');
    } else {
      void run(() => api('/api/auth/register', { method: 'POST', body: { username: username.value, password: password.value, nickname: nickname.value } }), '账号已创建');
    }
  });
  guest.addEventListener('click', () => {
    void run(() => api('/api/auth/guest', { method: 'POST' }), '已以游客身份进入');
  });

  return page;
}

async function renderRecord(ctx) {
  const content = ctx.state.content;
  if (!content) return errorPanel({ code: 'service_unavailable' }, ctx);

  const customRules = content.customRules || { pointsPerHour: 10, yuanPerPoint: 100, selfPointsPerHour: 10 };
  const tierRules = content.tierRules || { warningRatio: 0.8, warningMultiplier: 1.5, overMultiplier: 2 };
  const fmtNum = (value) => String(Number(Number(value).toFixed(2)));
  const warnPercent = Math.round(tierRules.warningRatio * 100);

  const page = el('div', 'page page-record');
  let data = await api('/api/records');
  let mode = 'fandom';
  let editingPlan = false;
  let paintedTier = null;
  const openCategories = { fandom: null, self: null };

  const planCard = el('section', 'card plan-card');
  const hero = buildBalanceHero();
  const modeSeg = el('div', 'seg mode-seg');
  const panels = el('div', 'panels');
  const todayCard = el('section', 'card');
  const chartCard = el('section', 'card');
  const footnote = el('p', 'page-footnote', `星币预算 = 本月计划时间 × ${customRules.pointsPerHour} + 本月计划金额 ÷ ${customRules.yuanPerPoint}；追星消耗达到预算 ${warnPercent}% 后按 ×${fmtNum(tierRules.warningMultiplier)} 扣，用完预算后按 ×${fmtNum(tierRules.overMultiplier)} 扣；自我关注行为稳定赚取星币，不受阶梯影响。`);
  page.append(planCard, hero.el, modeSeg, panels, todayCard, chartCard, footnote);

  function tierLevel() {
    return data.tier?.level || 0;
  }

  function tierMultiplier() {
    return data.tier?.multiplier || 1;
  }

  function hasPlan() {
    return Boolean(data.plan);
  }

  function monthLabel() {
    const month = String(data.month || '');
    const number = Number(month.slice(5));
    return number ? `${number} 月` : '本月';
  }

  function buildBalanceHero() {
    const card = el('section', 'balance-card');
    const labelRow = el('div', 'balance-row');
    const chip = el('span', 'balance-chip', '本月预算 —');
    labelRow.append(el('span', 'balance-label', '星币余额'), chip);
    const value = el('div', 'balance-value', '—');
    const meta = el('div', 'balance-meta');
    const earned = el('span', 'balance-stat earn', '已赚 +0');
    const spent = el('span', 'balance-stat cost', '已花 0');
    const count = el('span', 'balance-stat', '本月 0 笔');
    meta.append(earned, spent, count);
    const hint = el('p', 'balance-hint', '');
    card.append(labelRow, value, meta, hint);
    return { el: card, chip, value, earned, spent, count, hint };
  }

  function paintBalance() {
    hero.chip.textContent = `本月预算 ${data.budget}`;
    hero.value.textContent = String(data.balance);
    hero.earned.textContent = `已赚 +${data.earned}`;
    hero.spent.textContent = `已花 ${data.spent}`;
    hero.count.textContent = `本月 ${data.count} 笔`;
    if (tierLevel() === 2) {
      hero.hint.textContent = `预算已用完：追星进入 ×${fmtNum(tierRules.overMultiplier)} 档（每小时 ${fmtNum(customRules.pointsPerHour * tierRules.overMultiplier)} 星币），自我照顾照常回血。`;
    } else if (tierLevel() === 1) {
      hero.hint.textContent = `已消耗 ${Math.floor(data.ratio * 100 + 1e-9)}%：触发阶梯 ×${fmtNum(tierRules.warningMultiplier)}，追星每笔按 ${fmtNum(tierRules.warningMultiplier)} 倍扣，用完预算后 ×${fmtNum(tierRules.overMultiplier)}。`;
    } else {
      const left = Math.max(0, data.budget - data.spent);
      hero.hint.textContent = `预算还剩 ${left} 星币：消耗到 ${warnPercent}% 触发阶梯 ×${fmtNum(tierRules.warningMultiplier)}。`;
    }
  }

  function tierNote(level) {
    if (level === 2) {
      return `预算已用完：${monthLabel()}追星消耗按 ×${fmtNum(tierRules.overMultiplier)} 扣（每小时 ${fmtNum(customRules.pointsPerHour * tierRules.overMultiplier)} 星币）。`;
    }
    if (level === 1) {
      return `已进入阶梯：${monthLabel()}追星消耗按 ×${fmtNum(tierRules.warningMultiplier)} 扣（每小时 ${fmtNum(customRules.pointsPerHour * tierRules.warningMultiplier)} 星币），用完预算后按 ×${fmtNum(tierRules.overMultiplier)}。`;
    }
    return `预算消耗到 ${warnPercent}% 时，追星消耗进入 ×${fmtNum(tierRules.warningMultiplier)} 阶梯；用完预算后 ×${fmtNum(tierRules.overMultiplier)}。`;
  }

  function paintPlan() {
    planCard.textContent = '';
    if (!hasPlan() || editingPlan) renderPlanForm();
    else renderPlanSummary();
  }

  function renderPlanForm() {
    const initial = data.plan || { money: 0, hours: 0 };
    const head = el('div', 'card-head');
    head.append(
      el('h3', 'category-title', hasPlan() ? '修改本月计划' : `先定 ${monthLabel()}的追星计划`),
      el('span', 'card-sub', hasPlan() ? '保存后立即生效' : '填好才能开始记录'),
    );
    planCard.append(head);
    if (!hasPlan()) {
      planCard.append(el('p', 'plan-lead', `写下 ${monthLabel()}计划投入追星的金额和时间，我们会把它们折算成这个月的星币预算。`));
    }

    const form = el('div', 'cat-form');
    const moneyInput = textInput('number', '比如 1000');
    moneyInput.min = '0';
    moneyInput.max = '1000000';
    moneyInput.step = '1';
    moneyInput.inputMode = 'numeric';
    if (initial.money > 0) moneyInput.value = String(initial.money);
    const hoursInput = textInput('number', '比如 20');
    hoursInput.min = '0';
    hoursInput.max = '744';
    hoursInput.step = '0.5';
    hoursInput.inputMode = 'decimal';
    if (initial.hours > 0) hoursInput.value = String(initial.hours);

    const grid = el('div', 'custom-grid');
    grid.append(field('计划投入金额（元）', moneyInput), field('计划投入时间（小时）', hoursInput));

    const preview = el('div', 'plan-preview');
    const previewNum = el('span', 'custom-preview-num', '—');
    const previewHint = el('span', 'custom-preview-hint', '');
    preview.append(el('span', 'custom-preview-label', '本月星币预算'), previewNum, previewHint);

    function readPlan() {
      const money = Math.min(Math.max(Number(moneyInput.value) || 0, 0), 1000000);
      const hours = Math.min(Math.max(Number(hoursInput.value) || 0, 0), 744);
      return { money, hours };
    }

    function paintPreview() {
      const { money, hours } = readPlan();
      if (!money && !hours) {
        previewNum.textContent = '—';
        previewNum.classList.remove('active');
        previewHint.textContent = `预算 = 时间 × ${customRules.pointsPerHour} + 金额 ÷ ${customRules.yuanPerPoint}`;
        return;
      }
      const budget = Math.max(1, Math.round(hours * customRules.pointsPerHour + money / customRules.yuanPerPoint));
      previewNum.textContent = String(budget);
      previewNum.classList.add('active');
      const parts = [];
      if (money) parts.push(`¥${fmtNum(money)}`);
      if (hours) parts.push(`${fmtNum(hours)} 小时`);
      previewHint.textContent = `${parts.join(' + ')} → ${budget} 星币`;
    }
    hoursInput.addEventListener('input', paintPreview);
    moneyInput.addEventListener('input', paintPreview);
    paintPreview();

    const actions = el('div', 'plan-actions');
    const submit = actionButton(hasPlan() ? '保存计划' : '开始记录', 'btn btn-primary');
    submit.addEventListener('click', async () => {
      const { money, hours } = readPlan();
      if (!money && !hours) {
        ctx.toast('计划金额和时间至少填一项', 'error');
        moneyInput.focus();
        return;
      }
      submit.disabled = true;
      try {
        const saved = await api('/api/plan', { method: 'POST', body: { money, hours } });
        editingPlan = false;
        data = await api('/api/records');
        paintAll();
        ctx.toast(`本月星币预算 ${saved?.plan?.budget ?? data.budget} 星币`);
      } catch (error) {
        ctx.toast(errorText(error), 'error');
      } finally {
        submit.disabled = false;
      }
    });
    actions.append(submit);
    if (hasPlan()) {
      const cancel = actionButton('取消', 'btn btn-ghost');
      cancel.addEventListener('click', () => {
        editingPlan = false;
        paintPlan();
      });
      actions.append(cancel);
    }

    form.append(grid, preview, actions);
    planCard.append(form);
  }

  function renderPlanSummary() {
    const plan = data.plan;
    const ratio = Number(data.ratio) || 0;
    const level = tierLevel();
    const percent = Math.floor(ratio * 100 + 1e-9);

    const head = el('div', 'plan-head');
    const title = el('div', 'plan-title');
    title.append(
      el('h3', 'category-title', `${monthLabel()}追星计划`),
      el('span', `plan-tier lv-${level}`, level === 2 ? `超额 ×${fmtNum(tierRules.overMultiplier)}` : level === 1 ? `阶梯 ×${fmtNum(tierRules.warningMultiplier)}` : '×1 正常'),
    );
    const edit = actionButton('修改计划', 'btn-link');
    edit.addEventListener('click', () => {
      editingPlan = true;
      paintPlan();
    });
    head.append(title, edit);
    planCard.append(head);

    const stats = el('div', 'plan-stats');
    for (const item of [
      ['计划金额', `¥${fmtNum(plan.money)}`],
      ['计划时间', `${fmtNum(plan.hours)} 小时`],
      ['星币预算', String(data.budget)],
    ]) {
      const cell = el('div', 'plan-stat');
      cell.append(el('span', 'plan-stat-value', item[1]), el('span', 'plan-stat-label', item[0]));
      stats.append(cell);
    }
    planCard.append(stats);

    const progress = el('div', 'plan-progress');
    const bar = el('div', `plan-bar lv-${level}`);
    const fill = el('div', 'plan-bar-fill');
    fill.style.width = `${Math.min(100, Math.max(0, ratio * 100))}%`;
    bar.append(fill);
    const label = el('div', 'plan-progress-label');
    label.append(el('span', null, `已消耗 ${percent}%`), el('span', 'plan-progress-num', `${data.spent} / ${data.budget} 星币`));
    progress.append(bar, label);
    planCard.append(progress);

    planCard.append(el('p', `plan-note lv-${level}`, tierNote(level)));
  }

  function renderModeSeg() {
    modeSeg.textContent = '';
    for (const key of ['fandom', 'self']) {
      const item = el('button', `seg-item${mode === key ? ' active' : ''}`, MODE_META[key].label);
      item.type = 'button';
      item.addEventListener('click', () => {
        if (mode === key) return;
        mode = key;
        renderModeSeg();
        renderPanels();
      });
      modeSeg.append(item);
    }
  }

  function renderPanels() {
    panels.textContent = '';
    const behavior = content.behaviors[mode];
    const multiplier = tierMultiplier();
    let hint = behavior.hint || MODE_META[mode].hint;
    if (mode === 'fandom' && multiplier > 1) hint += ` · 当前阶梯 ×${fmtNum(multiplier)}，追星消耗已按阶梯折算`;
    panels.append(el('p', 'mode-hint', hint));
    for (const category of behavior.categories) panels.append(buildCategoryCard(category));
    panels.append(mode === 'fandom' ? buildCustomCard() : buildCustomSelfCard());
    paintedTier = tierLevel();
  }

  function refreshAfterChange() {
    if (!editingPlan) paintPlan();
    paintBalance();
    paintToday();
    paintChart();
    if (paintedTier !== tierLevel()) renderPanels();
  }

  async function handlePlanExpired(error) {
    if (error?.code !== 'plan_required') return;
    data = await api('/api/records');
    paintAll();
  }

  function buildCategoryCard(category) {
    const isSelf = mode === 'self';
    const isOpen = openCategories[mode] === category.id;
    const card = el('section', `card category-card${isOpen ? ' open' : ''}`);
    card.dataset.category = category.id;

    const toggle = el('button', 'category-toggle');
    toggle.type = 'button';
    toggle.setAttribute('aria-expanded', String(isOpen));
    const heading = el('span', 'category-toggle-main');
    heading.append(el('span', 'category-name', category.name));
    heading.append(el('span', 'category-preview', `${category.items.map((item) => item.name).join(' · ')} · 其他`));
    const caret = el('span', 'category-caret', '＋');
    caret.setAttribute('aria-hidden', 'true');
    toggle.append(heading, caret);
    toggle.addEventListener('click', () => {
      openCategories[mode] = openCategories[mode] === category.id ? null : category.id;
      renderPanels();
    });
    card.append(toggle);
    if (!isOpen) return card;

    const body = el('div', 'category-body');
    const chips = el('div', `option-grid${isSelf ? ' earn' : ''}`);

    const note = textInput('text', '备注（可选）');
    note.maxLength = 60;
    note.classList.add('cat-note');
    const submit = el('button', `btn ${isSelf ? 'btn-earn' : 'btn-cost'} cat-submit`, '记一笔');
    submit.type = 'button';
    const mainForm = el('div', 'option-form hidden');
    const mainRow = el('div', 'cat-row');
    mainRow.append(note, submit);
    mainForm.append(mainRow);

    const otherForm = buildOtherForm(category);
    otherForm.classList.add('hidden');

    let picked = null;
    function pick(chip, item, target) {
      for (const node of chips.querySelectorAll('.option-chip')) node.classList.toggle('active', node === chip);
      picked = item;
      mainForm.classList.toggle('hidden', target !== 'main');
      otherForm.classList.toggle('hidden', target !== 'other');
    }

    for (const item of category.items) {
      const shown = isSelf ? item.coins : -Math.max(1, Math.round(Math.abs(item.coins) * tierMultiplier()));
      const chip = el('button', 'option-chip');
      chip.type = 'button';
      chip.dataset.item = item.id;
      chip.append(el('span', 'option-name', item.name), el('span', 'option-cost', fmtSigned(shown)));
      chip.addEventListener('click', () => pick(chip, item, 'main'));
      chips.append(chip);
    }
    const otherChip = el('button', 'option-chip option-other', '其他（自己写）');
    otherChip.type = 'button';
    otherChip.dataset.item = '__other__';
    otherChip.addEventListener('click', () => pick(otherChip, null, 'other'));
    chips.append(otherChip);

    submit.addEventListener('click', () => {
      if (picked && !submit.disabled) void addRecord(picked, note, submit);
    });

    body.append(chips, mainForm, otherForm);
    card.append(body);
    return card;
  }

  function buildOtherForm(category) {
    const isSelf = mode === 'self';
    const form = el('div', 'option-form other-form');

    const titleInput = textInput('text', isSelf ? '比如：散步 / 练琴 / 和朋友吃饭' : '比如：买了演唱会周边');
    titleInput.maxLength = 40;
    titleInput.classList.add('other-title');
    const hoursInput = textInput('number', '0');
    hoursInput.min = '0';
    hoursInput.max = '24';
    hoursInput.step = '0.5';
    hoursInput.inputMode = 'decimal';
    hoursInput.classList.add('other-hours');
    const note = textInput('text', '备注（可选）');
    note.maxLength = 60;
    note.classList.add('other-note');

    form.append(field('做了什么', titleInput));
    let moneyInput = null;
    if (isSelf) {
      form.append(field('时长（小时）', hoursInput));
    } else {
      moneyInput = textInput('number', '0');
      moneyInput.min = '0';
      moneyInput.max = '100000';
      moneyInput.step = '1';
      moneyInput.inputMode = 'numeric';
      moneyInput.classList.add('other-money');
      const grid = el('div', 'custom-grid');
      grid.append(field('耗时（小时）', hoursInput), field('花费（元）', moneyInput));
      form.append(grid);
    }
    form.append(field('备注（可选）', note));

    const preview = el('div', `custom-preview${isSelf ? ' earn' : ''}`);
    const previewValue = el('span', 'custom-preview-num', '—');
    const previewHint = el('span', 'custom-preview-hint', isSelf ? '填入时长，自动折算星币' : '填入耗时或花费，自动折算星币');
    preview.append(el('span', 'custom-preview-label', isSelf ? '预计获得' : '预计消耗'), previewValue, previewHint);

    const rule = el('p', 'custom-rule', '');
    const submit = el('button', `btn ${isSelf ? 'btn-earn' : 'btn-cost'} other-submit`, '记一笔');
    submit.type = 'button';
    const actions = el('div', 'custom-actions');
    actions.append(rule, submit);
    form.append(preview, actions);

    function readValue() {
      const hours = Math.min(Math.max(Number(hoursInput.value) || 0, 0), 24);
      const money = moneyInput ? Math.min(Math.max(Number(moneyInput.value) || 0, 0), 100000) : 0;
      return { hours, money };
    }

    function paintRule() {
      if (isSelf) {
        rule.textContent = `每 1 小时 = ${customRules.selfPointsPerHour} 星币 · 自我关注稳定到账，不受阶梯影响`;
        return;
      }
      const multiplier = tierMultiplier();
      rule.textContent = multiplier > 1
        ? `当前阶梯 ×${fmtNum(multiplier)} · 每 1 小时 ≈ ${fmtNum(customRules.pointsPerHour * multiplier)} 星币 · 每 ${customRules.yuanPerPoint} 元 ≈ ${fmtNum(multiplier)} 星币`
        : `每 1 小时 ≈ ${customRules.pointsPerHour} 星币 · 每 ${customRules.yuanPerPoint} 元 ≈ 1 星币`;
    }

    function paintPreview() {
      const { hours, money } = readValue();
      if (!hours && !money) {
        previewValue.textContent = '—';
        previewValue.classList.remove('active');
        previewHint.textContent = isSelf ? '填入时长，自动折算星币' : '填入耗时或花费，自动折算星币';
        paintRule();
        return;
      }
      if (isSelf) {
        const coins = Math.max(1, Math.round(hours * customRules.selfPointsPerHour));
        previewValue.textContent = fmtSigned(coins);
        previewValue.classList.add('active');
        previewHint.textContent = `${hours} 小时`;
      } else {
        const multiplier = tierMultiplier();
        const base = hours * customRules.pointsPerHour + money / customRules.yuanPerPoint;
        const coins = Math.max(1, Math.round(base * multiplier));
        previewValue.textContent = fmtSigned(-coins);
        previewValue.classList.add('active');
        const parts = [hours ? `${hours} 小时` : '', money ? `${money} 元` : ''];
        if (multiplier > 1) parts.push(`阶梯 ×${fmtNum(multiplier)}`);
        previewHint.textContent = parts.filter(Boolean).join(' · ');
      }
      paintRule();
    }
    hoursInput.addEventListener('input', paintPreview);
    if (moneyInput) moneyInput.addEventListener('input', paintPreview);
    paintPreview();

    let busy = false;
    async function submitOther() {
      if (busy) return;
      const title = titleInput.value.trim();
      if (!title) {
        ctx.toast('先写一句你做了什么', 'error');
        titleInput.focus();
        return;
      }
      const { hours, money } = readValue();
      if (!hours && !money) {
        ctx.toast(isSelf ? '补上时长，星币才能折算' : '补上耗时或花费，星币才能折算', 'error');
        hoursInput.focus();
        return;
      }
      busy = true;
      submit.disabled = true;
      const beforeLevel = tierLevel();
      try {
        const payload = isSelf
          ? { id: crypto.randomUUID(), behaviorId: 'custom-self', title, hours, note: note.value, localDate: todayLocal() }
          : {
            id: crypto.randomUUID(), behaviorId: 'custom', title, hours, money, note: note.value,
            categoryKey: category.id.replace('fandom-', ''), localDate: todayLocal(),
          };
        const result = await api('/api/records', { method: 'POST', body: payload });
        titleInput.value = '';
        hoursInput.value = '';
        if (moneyInput) moneyInput.value = '';
        note.value = '';
        data = await api('/api/records');
        refreshAfterChange();
        let message = `已记录「${title}」${fmtSigned(result?.record?.coins ?? 0)} 星币`;
        if (!isSelf && tierLevel() > beforeLevel) message += ` · 已进入 ×${fmtNum(tierMultiplier())} 阶梯`;
        ctx.toast(message);
        if (document.body.contains(form)) paintPreview();
      } catch (error) {
        if (!isSelf) await handlePlanExpired(error).catch(() => {});
        ctx.toast(errorText(error), 'error');
      } finally {
        busy = false;
        submit.disabled = false;
      }
    }
    submit.addEventListener('click', () => void submitOther());
    return form;
  }

  async function addRecord(item, noteInput, button) {
    button.disabled = true;
    try {
      const beforeLevel = tierLevel();
      const result = await api('/api/records', {
        method: 'POST',
        body: { id: crypto.randomUUID(), behaviorId: item.id, note: noteInput.value, localDate: todayLocal() },
      });
      noteInput.value = '';
      data = await api('/api/records');
      refreshAfterChange();
      let message = `已记录「${item.name}」${fmtSigned(result?.record?.coins ?? item.coins)} 星币`;
      if (tierLevel() > beforeLevel) message += ` · 已进入 ×${fmtNum(tierMultiplier())} 阶梯`;
      ctx.toast(message);
    } catch (error) {
      await handlePlanExpired(error).catch(() => {});
      ctx.toast(errorText(error), 'error');
    } finally {
      button.disabled = false;
    }
  }

  function buildCustomCard() {
    const card = el('section', 'card custom-card');
    const head = el('div', 'card-head');
    head.append(el('h3', 'category-title', '自定义一笔'), el('span', 'card-sub', '按耗时与花费自动折算星币'));
    card.append(head);
    const form = el('div', 'cat-form');

    const titleInput = textInput('text', '比如：买了同款物料 / 刷物料');
    titleInput.maxLength = 40;
    const hoursInput = textInput('number', '0');
    hoursInput.min = '0';
    hoursInput.max = '24';
    hoursInput.step = '0.5';
    hoursInput.inputMode = 'decimal';
    const moneyInput = textInput('number', '0');
    moneyInput.min = '0';
    moneyInput.max = '100000';
    moneyInput.step = '1';
    moneyInput.inputMode = 'numeric';
    const note = textInput('text', '备注（可选）');
    note.maxLength = 60;

    const grid = el('div', 'custom-grid');
    grid.append(field('耗时（小时）', hoursInput), field('花费（元）', moneyInput));

    const preview = el('div', 'custom-preview');
    const previewValue = el('span', 'custom-preview-num', '—');
    const previewHint = el('span', 'custom-preview-hint', '填入耗时或花费，自动折算星币');
    preview.append(el('span', 'custom-preview-label', '预计消耗'), previewValue, previewHint);

    const rule = el('p', 'custom-rule', '');
    const submit = el('button', 'btn btn-cost', '记一笔');
    submit.type = 'button';

    const actions = el('div', 'custom-actions');
    actions.append(rule, submit);
    form.append(field('做了什么', titleInput), grid, field('备注（可选）', note), preview, actions);
    card.append(form);

    function paintRule() {
      const multiplier = tierMultiplier();
      rule.textContent = multiplier > 1
        ? `当前阶梯 ×${fmtNum(multiplier)} · 每 1 小时 ≈ ${fmtNum(customRules.pointsPerHour * multiplier)} 星币 · 每 ${customRules.yuanPerPoint} 元 ≈ ${fmtNum(multiplier)} 星币`
        : `每 1 小时 ≈ ${customRules.pointsPerHour} 星币 · 每 ${customRules.yuanPerPoint} 元 ≈ 1 星币`;
    }

    function readValue() {
      const hours = Math.min(Math.max(Number(hoursInput.value) || 0, 0), 24);
      const money = Math.min(Math.max(Number(moneyInput.value) || 0, 0), 100000);
      return { hours, money };
    }

    function paintPreview() {
      const { hours, money } = readValue();
      if (!hours && !money) {
        previewValue.textContent = '—';
        previewValue.classList.remove('active');
        previewHint.textContent = '填入耗时或花费，自动折算星币';
        paintRule();
        return;
      }
      const multiplier = tierMultiplier();
      const base = hours * customRules.pointsPerHour + money / customRules.yuanPerPoint;
      const coins = Math.max(1, Math.round(base * multiplier));
      previewValue.textContent = fmtSigned(-coins);
      previewValue.classList.add('active');
      const parts = [hours ? `${hours} 小时` : '', money ? `${money} 元` : ''];
      if (multiplier > 1) parts.push(`阶梯 ×${fmtNum(multiplier)}`);
      previewHint.textContent = parts.filter(Boolean).join(' · ');
      paintRule();
    }
    hoursInput.addEventListener('input', paintPreview);
    moneyInput.addEventListener('input', paintPreview);
    paintPreview();

    async function submitCustom() {
      const title = titleInput.value.trim();
      if (!title) {
        ctx.toast('先写一句你做了什么', 'error');
        titleInput.focus();
        return;
      }
      const { hours, money } = readValue();
      if (!hours && !money) {
        ctx.toast('补上耗时或花费，星币才能折算', 'error');
        hoursInput.focus();
        return;
      }
      const beforeLevel = tierLevel();
      submit.disabled = true;
      try {
        const result = await api('/api/records', {
          method: 'POST',
          body: { id: crypto.randomUUID(), behaviorId: 'custom', title, hours, money, note: note.value, localDate: todayLocal() },
        });
        titleInput.value = '';
        hoursInput.value = '';
        moneyInput.value = '';
        note.value = '';
        data = await api('/api/records');
        refreshAfterChange();
        let message = `已记录「${title}」${fmtSigned(result?.record?.coins ?? 0)} 星币`;
        if (tierLevel() > beforeLevel) message += ` · 已进入 ×${fmtNum(tierMultiplier())} 阶梯`;
        ctx.toast(message);
        if (document.body.contains(card)) paintPreview();
      } catch (error) {
        await handlePlanExpired(error).catch(() => {});
        ctx.toast(errorText(error), 'error');
      } finally {
        submit.disabled = false;
      }
    }
    submit.addEventListener('click', () => void submitCustom());
    return card;
  }

  function buildCustomSelfCard() {
    const card = el('section', 'card custom-card custom-self-card');
    const head = el('div', 'card-head');
    head.append(el('h3', 'category-title', '自定义一笔'), el('span', 'card-sub', '按照顾自己的时间折算星币'));
    card.append(head);
    const form = el('div', 'cat-form');

    const titleInput = textInput('text', '比如：散步 / 练琴 / 和朋友吃饭');
    titleInput.maxLength = 40;
    const hoursInput = textInput('number', '0');
    hoursInput.min = '0';
    hoursInput.max = '24';
    hoursInput.step = '0.5';
    hoursInput.inputMode = 'decimal';
    const note = textInput('text', '备注（可选）');
    note.maxLength = 60;

    const preview = el('div', 'custom-preview earn');
    const previewValue = el('span', 'custom-preview-num', '—');
    const previewHint = el('span', 'custom-preview-hint', '填入时长，自动折算星币');
    preview.append(el('span', 'custom-preview-label', '预计获得'), previewValue, previewHint);

    const rule = el('p', 'custom-rule', `每 1 小时 = ${customRules.selfPointsPerHour} 星币 · 自我关注稳定到账，不受阶梯影响`);
    const submit = el('button', 'btn btn-earn', '记一笔');
    submit.type = 'button';

    const actions = el('div', 'custom-actions');
    actions.append(rule, submit);
    form.append(field('做了什么', titleInput), field('时长（小时）', hoursInput), field('备注（可选）', note), preview, actions);
    card.append(form);

    function readHours() {
      return Math.min(Math.max(Number(hoursInput.value) || 0, 0), 24);
    }

    function paintPreview() {
      const hours = readHours();
      if (!hours) {
        previewValue.textContent = '—';
        previewValue.classList.remove('active');
        previewHint.textContent = '填入时长，自动折算星币';
        return;
      }
      const coins = Math.max(1, Math.round(hours * customRules.selfPointsPerHour));
      previewValue.textContent = fmtSigned(coins);
      previewValue.classList.add('active');
      previewHint.textContent = `${hours} 小时`;
    }
    hoursInput.addEventListener('input', paintPreview);

    async function submitSelf() {
      const title = titleInput.value.trim();
      if (!title) {
        ctx.toast('先写一句你做了什么', 'error');
        titleInput.focus();
        return;
      }
      const hours = readHours();
      if (!hours) {
        ctx.toast('补上时长，星币才能折算', 'error');
        hoursInput.focus();
        return;
      }
      submit.disabled = true;
      try {
        const result = await api('/api/records', {
          method: 'POST',
          body: { id: crypto.randomUUID(), behaviorId: 'custom-self', title, hours, note: note.value, localDate: todayLocal() },
        });
        titleInput.value = '';
        hoursInput.value = '';
        note.value = '';
        data = await api('/api/records');
        refreshAfterChange();
        ctx.toast(`已记录「${title}」${fmtSigned(result?.record?.coins ?? 0)} 星币`);
      } catch (error) {
        ctx.toast(errorText(error), 'error');
      } finally {
        submit.disabled = false;
      }
    }
    submit.addEventListener('click', () => void submitSelf());
    return card;
  }

  function paintToday() {
    todayCard.textContent = '';
    const today = todayLocal();
    const rows = data.records.filter((record) => record.local_date === today);
    const head = el('div', 'card-head');
    head.append(el('h3', 'card-title', '今日记录'), el('span', 'card-sub', rows.length ? `${rows.length} 笔` : '还没有'));
    todayCard.append(head);
    if (!rows.length) {
      todayCard.append(el('p', 'empty-text', '今天还没有记录，先从上面记一笔吧。'));
      return;
    }
    const list = el('div', 'rec-list');
    for (const record of rows) {
      const row = el('div', 'rec-row');
      const time = el('span', 'rec-time', fmtTime(record.created_at));
      const main = el('div', 'rec-main');
      const subText = [record.category, record.note].filter(Boolean).join(' · ');
      main.append(el('span', 'rec-name', record.behavior), el('span', 'rec-sub', subText));
      const coins = el('span', `rec-coins ${record.coins > 0 ? 'earn' : 'cost'}`, fmtSigned(record.coins));
      row.append(time, main, coins);
      list.append(row);
    }
    todayCard.append(list);
  }

  function paintChart() {
    chartCard.textContent = '';
    const head = el('div', 'card-head');
    head.append(el('h3', 'card-title', '近 14 天净收支'), el('span', 'card-sub', '每根柱子是一天的星币变化'));
    chartCard.append(head);

    const days = [];
    const now = new Date();
    for (let offset = 13; offset >= 0; offset -= 1) {
      const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset);
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
      days.push({ key, value: Number(data.daily?.[key]) || 0, label: `${date.getMonth() + 1}/${date.getDate()}` });
    }
    const maxAbs = Math.max(10, ...days.map((day) => Math.abs(day.value)));
    const chart = el('div', 'chart');
    for (const day of days) {
      const column = el('div', 'chart-col');
      const bar = el('div', `chart-bar${day.value < 0 ? ' neg' : ''}`);
      bar.style.height = `${Math.max(4, Math.round((Math.abs(day.value) / maxAbs) * 62))}px`;
      bar.title = `${day.label}：${fmtSigned(day.value)} 星币`;
      column.append(bar, el('span', 'chart-label', day.label));
      chart.append(column);
    }
    chartCard.append(chart);
  }

  function paintAll() {
    const ready = hasPlan();
    for (const node of [hero.el, modeSeg, panels, todayCard, chartCard, footnote]) {
      node.classList.toggle('hidden', !ready);
    }
    paintPlan();
    if (!ready) return;
    paintedTier = null;
    renderModeSeg();
    renderPanels();
    paintBalance();
    paintToday();
    paintChart();
  }

  paintAll();
  return page;
}

const MIRROR_RANGES = ['0−25', '26−50', '51−75', '76−100'];

function mirrorRange(tier) {
  const index = Math.min(Math.max(Number(tier) || 1, 1), MIRROR_RANGES.length) - 1;
  return MIRROR_RANGES[index];
}

function radarNode(dims) {
  const NS = 'http://www.w3.org/2000/svg';
  const size = 360;
  const center = size / 2;
  const radius = 102;
  const labelRadius = 128;
  const angle = (index) => ((-90 + index * 72) * Math.PI) / 180;
  const point = (index, r) => [center + Math.cos(angle(index)) * r, center + Math.sin(angle(index)) * r];
  const make = (tag, attrs) => {
    const node = document.createElementNS(NS, tag);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
    return node;
  };

  const svg = make('svg', { viewBox: `0 0 ${size} ${size}`, class: 'radar-svg', role: 'img', 'aria-label': '五维镜像雷达图' });

  for (const level of [5, 10, 15, 20]) {
    const r = (level / 20) * radius;
    svg.append(make('polygon', {
      points: [0, 1, 2, 3, 4].map((index) => point(index, r).map((value) => value.toFixed(1)).join(',')).join(' '),
      class: level === 20 ? 'radar-ring radar-ring-outer' : 'radar-ring',
    }));
  }

  for (let index = 0; index < 5; index += 1) {
    const [x, y] = point(index, radius);
    svg.append(make('line', { x1: center, y1: center, x2: x.toFixed(1), y2: y.toFixed(1), class: 'radar-axis' }));
  }

  const scaled = dims.map((dim) => (Math.max(0, Math.min(20, Number(dim.score) || 0)) / 20) * radius);
  svg.append(make('polygon', {
    points: scaled.map((r, index) => point(index, r).map((value) => value.toFixed(1)).join(',')).join(' '),
    class: 'radar-data',
  }));
  scaled.forEach((r, index) => {
    const [x, y] = point(index, r);
    svg.append(make('circle', { cx: x.toFixed(1), cy: y.toFixed(1), r: 3, class: 'radar-dot' }));
  });

  dims.forEach((dim, index) => {
    const [x, y] = point(index, labelRadius);
    const text = make('text', {
      x: x.toFixed(1),
      y: y.toFixed(1),
      class: 'radar-label',
      'text-anchor': Math.abs(x - center) < 12 ? 'middle' : x > center ? 'start' : 'end',
      'dominant-baseline': 'middle',
    });
    text.textContent = dim.name;
    svg.append(text);
  });

  return svg;
}

async function renderTest(ctx) {
  const mirror = ctx.state.content?.mirror;
  if (!mirror) return errorPanel({ code: 'service_unavailable' }, ctx);

  const page = el('div', 'page page-test');
  const container = el('div', 'mirror');
  page.append(container);

  try {
    const data = await api('/api/test/latest');
    ctx.state.latestTest = data.result;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) throw error;
  }

  function topRow(onHistory, historyActive = false) {
    const row = el('div', 'mirror-top');
    row.append(el('span', 'mirror-brand', '✦ STAR MIRROR'));
    if (onHistory) {
      const pill = el('button', 'mirror-history-pill', '我的记录');
      pill.type = 'button';
      pill.classList.toggle('active', historyActive);
      pill.addEventListener('click', onHistory);
      row.append(pill);
    }
    return row;
  }

  function showHome() {
    container.textContent = '';
    container.append(topRow(() => void showHistory()));

    const hero = el('section', 'mirror-hero');
    const ring = el('div', 'mirror-ring');
    ring.append(
      el('span', 'mirror-ring-num', String(mirror.questions.length)),
      el('span', 'mirror-ring-label', 'SCENES'),
    );
    hero.append(ring);
    hero.append(el('h1', 'mirror-title', mirror.title));
    hero.append(el('p', 'mirror-sub', mirror.subtitle));

    const cta = el('button', 'mirror-cta');
    cta.type = 'button';
    cta.append(el('span', null, '开始测试'), el('span', 'mirror-cta-arrow', '→'));
    cta.addEventListener('click', () => showFlow());
    hero.append(cta);
    container.append(hero);

    if (ctx.state.latestTest) {
      const last = ctx.state.latestTest;
      const card = el('button', 'mirror-last');
      card.type = 'button';
      const line = el('span', 'mirror-last-line');
      line.append(el('span', 'mirror-last-label', '上次测于'), el('span', 'mirror-last-date', fmtDate(last.createdAt)));
      const meta = el('span', 'mirror-last-meta');
      meta.append(el('span', 'mirror-last-tier', last.tierName || ''), el('span', 'mirror-last-score', `${fmtScore(last.score)} 分`));
      card.append(line, meta);
      card.addEventListener('click', () => showResult(last));
      container.append(card);
    }

    const info = el('section', 'mirror-info');
    const tags = el('div', 'mirror-info-tags');
    tags.append(el('span', 'mirror-info-tag', '10 幕日常情景'), el('span', 'mirror-info-tag', '只描述投入方式'));
    info.append(tags);
    info.append(el('p', 'mirror-info-text', '每一幕都没有标准答案，选的只是那一刻的你，而不是“你应该是谁”。结果仅映照此刻的投入方式，不构成任何心理诊断。'));
    container.append(info);

    container.append(el('p', 'mirror-foot', '· 安静地看一眼自己，就很好 ·'));
  }

  function showResult(result) {
    container.textContent = '';
    container.append(topRow(() => void showHistory()));

    const dims = Array.isArray(result.dims) ? result.dims : [];
    const card = el('section', 'mirror-result');
    card.append(el('p', 'mirror-eyebrow', 'YOUR MIRROR'));

    if (dims.length === 5) {
      const radar = el('div', 'mirror-radar');
      radar.append(radarNode(dims));
      card.append(radar);
    }

    card.append(el('span', 'mirror-tier-pill', result.tierName || ''));
    const score = el('div', 'mirror-score');
    score.append(el('span', 'mirror-score-value', fmtScore(result.score)), el('span', 'mirror-score-max', '/ 100'));
    card.append(score);
    card.append(el('p', 'mirror-range', `总分 · ${mirrorRange(result.tier)} 区间`));
    if (result.tagline) card.append(el('p', 'mirror-tagline', `「${result.tagline}」`));
    card.append(el('p', 'mirror-date', `测于 ${fmtDateTime(result.createdAt)}`));

    if (result.insight) {
      const insight = el('div', 'mirror-insight');
      insight.append(el('span', 'mirror-insight-label', '镜像速写'), el('p', 'mirror-insight-text', result.insight));
      card.append(insight);
    }

    if (dims.length) {
      const list = el('div', 'mirror-dims');
      list.append(el('p', 'mirror-dims-title', '五维细分解析'));
      for (const dim of dims) {
        const row = el('article', 'mirror-dim');
        const head = el('div', 'mirror-dim-head');
        const left = el('div', 'mirror-dim-id');
        left.append(el('span', 'mirror-dim-name', dim.name || ''), el('span', 'mirror-dim-level', dim.level || ''));
        head.append(left, el('span', 'mirror-dim-score', `${fmtScore(dim.score)} / 20`));
        row.append(head);
        const bar = el('div', 'mirror-dim-bar');
        const fill = el('span', 'mirror-dim-fill');
        fill.style.width = `${(Math.max(0, Math.min(20, Number(dim.score) || 0)) / 20) * 100}%`;
        bar.append(fill);
        row.append(bar);
        row.append(el('p', 'mirror-dim-text', dim.text || ''));
        list.append(row);
      }
      card.append(list);
    } else {
      card.append(el('p', 'mirror-dim-text', '这是一条旧版检查结果，只有总分与层级；重新测一次就能看到五维解析。'));
    }

    container.append(card);

    const actions = el('div', 'mirror-actions');
    const again = el('button', 'mirror-btn primary', '再测一次');
    again.type = 'button';
    again.addEventListener('click', () => showFlow());
    const share = el('button', 'mirror-btn', '分享到广场');
    share.type = 'button';
    share.addEventListener('click', async () => {
      share.disabled = true;
      try {
        await api('/api/posts', { method: 'POST', body: { type: 'card' } });
        ctx.toast('已分享到广场');
      } catch (error) {
        ctx.toast(errorText(error), 'error');
      } finally {
        share.disabled = false;
      }
    });
    const historyBtn = el('button', 'mirror-btn', '我的记录');
    historyBtn.type = 'button';
    historyBtn.addEventListener('click', () => void showHistory());
    actions.append(again, share, historyBtn);
    container.append(actions);

    container.append(el('p', 'mirror-disclaimer', '结果仅用于这次项目的行为记录对比，不作为心理诊断。'));
    container.append(el('p', 'mirror-foot', '· 安静地看一眼自己，就很好 ·'));
  }

  function showFlow() {
    container.textContent = '';
    const total = mirror.questions.length;
    const quiz = el('section', 'mirror-quiz');
    const head = el('div', 'mquiz-head');
    const back = el('button', 'mquiz-back', '‹ 上一题');
    back.type = 'button';
    const step = el('span', 'mquiz-step');
    head.append(back, step, el('span', 'mquiz-head-spacer'));
    const progress = el('div', 'mquiz-progress');
    const fill = el('div', 'mquiz-progress-fill');
    progress.append(fill);
    const body = el('div', 'mquiz-body');
    const tag = el('span', 'mquiz-tag');
    const question = el('p', 'mquiz-question');
    const options = el('div', 'mquiz-options');
    const hint = el('p', 'mquiz-hint', '选择后自动进入下一幕 · 随时可以返回修改');
    body.append(tag, question, options, hint);
    quiz.append(head, progress, body);
    container.append(quiz);

    const answers = {};
    let index = 0;
    let sending = false;
    let advanceTimer = null;

    function paint() {
      const current = mirror.questions[index];
      step.textContent = `第 ${index + 1} / ${total} 题`;
      fill.style.width = `${(index / total) * 100}%`;
      tag.textContent = current.scene ? `${current.scene} · ${current.title}` : current.title || '';
      question.textContent = current.text;
      options.textContent = '';
      current.options.forEach((option, optionIndex) => {
        const button = el('button', `mopt${answers[current.id] === option.id ? ' chosen' : ''}`);
        button.type = 'button';
        button.append(el('span', 'mopt-badge', String.fromCharCode(65 + optionIndex)));
        button.append(el('span', 'mopt-text', option.text));
        button.addEventListener('click', () => choose(current.id, option.id));
        options.append(button);
      });
      back.classList.toggle('hidden', index === 0 || sending);
    }

    function choose(questionId, optionId) {
      if (sending) return;
      answers[questionId] = optionId;
      paint();
      clearTimeout(advanceTimer);
      advanceTimer = setTimeout(() => {
        if (index < total - 1) {
          index += 1;
          paint();
        } else {
          void submit();
        }
      }, 190);
    }

    async function submit() {
      sending = true;
      clearTimeout(advanceTimer);
      fill.style.width = '100%';
      step.textContent = '正在生成镜像…';
      back.classList.add('hidden');
      body.textContent = '';
      const waiting = el('div', 'mquiz-waiting');
      waiting.append(el('span', 'loading-dot'), el('p', 'mquiz-waiting-text', '正在把你选的十幕，收进一面镜子里…'));
      body.append(waiting);
      try {
        const data = await api('/api/test', {
          method: 'POST',
          body: { id: crypto.randomUUID(), answers },
        });
        ctx.state.latestTest = data.result;
        ctx.toast('镜像已生成');
        showResult(data.result);
      } catch (error) {
        ctx.toast(errorText(error), 'error');
        sending = false;
        index = total - 1;
        body.textContent = '';
        body.append(tag, question, options, hint);
        paint();
      }
    }

    back.addEventListener('click', () => {
      if (index > 0 && !sending) {
        index -= 1;
        paint();
      }
    });
    paint();
  }

  async function showHistory() {
    container.textContent = '';
    container.append(topRow(null));
    const headRow = el('div', 'mirror-history-head');
    const back = el('button', 'mquiz-back', '‹ 返回');
    back.type = 'button';
    back.addEventListener('click', showHome);
    headRow.append(back, el('span', 'mirror-history-title', '我的镜像记录'));
    container.append(headRow);

    const section = el('section', 'mirror-history');
    section.append(loadingCard('正在读取记录…'));
    container.append(section);

    let data;
    try {
      data = await api('/api/test/history');
    } catch (error) {
      section.textContent = '';
      section.append(el('p', 'mirror-info-text', errorText(error)));
      return;
    }
    const results = data.results || [];
    section.textContent = '';
    if (!results.length) {
      section.append(el('p', 'mirror-info-text', '还没有测过。回到首页，从十幕情景开始。'));
      container.append(el('p', 'mirror-foot', '· 安静地看一眼自己，就很好 ·'));
      return;
    }

    const best = Math.max(...results.map((entry) => Number(entry.score) || 0));
    const stats = el('div', 'mirror-history-stats');
    for (const [label, value] of [
      ['测试次数', String(results.length)],
      ['最高分', fmtScore(best)],
      ['最近一次', fmtScore(results[0].score)],
    ]) {
      const cell = el('div', 'mirror-history-stat');
      cell.append(el('span', 'mhs-value', value), el('span', 'mhs-label', label));
      stats.append(cell);
    }
    section.append(stats);

    const list = el('div', 'mirror-history-list');
    for (const entry of results) {
      const row = el('button', 'mirror-history-item');
      row.type = 'button';
      const when = el('span', 'mhi-date', fmtDateTime(entry.createdAt));
      row.append(when, el('span', 'mhi-tier', entry.tierName || ''), el('span', 'mhi-score', `${fmtScore(entry.score)} 分`));
      row.addEventListener('click', () => showResult(entry));
      list.append(row);
    }
    section.append(list);
    container.append(el('p', 'mirror-foot', '· 安静地看一眼自己，就很好 ·'));
  }

  showHome();
  return page;
}

async function renderSquare(ctx) {
  const content = ctx.state.content;
  const page = el('div', 'page page-square');
  let posts = [];
  let avatars = {};
  let moodPanel;
  const composer = buildComposer();
  const feed = el('section', 'feed');
  page.append(composer, feed);

  function buildComposer() {
    const card = el('section', 'card composer');
    card.append(el('h2', 'card-title', '分享这一刻'));
    const box = el('textarea', 'input composer-input');
    box.rows = 3;
    box.maxLength = 300;
    box.placeholder = '这一刻的想法…（发布后会出现在广场）';
    const publish = actionButton('发布动态', 'btn btn-primary');
    publish.addEventListener('click', async () => {
      const text = box.value.trim();
      if (!text) {
        ctx.toast('先写点什么再发布', 'error');
        box.focus();
        return;
      }
      publish.disabled = true;
      try {
        await api('/api/posts', { method: 'POST', body: { type: 'text', text } });
        box.value = '';
        ctx.toast('已发布到广场');
        await loadFeed();
      } catch (error) {
        ctx.toast(errorText(error), 'error');
      } finally {
        publish.disabled = false;
      }
    });
    const publishRow = el('div', 'composer-publish-row');
    publishRow.append(publish);
    card.append(box, publishRow);

    card.append(el('div', 'composer-divider', '或者分享一张卡片'));
    const actions = el('div', 'share-actions');
    for (const item of [
      { type: 'card', title: '我的镜像', desc: '最近一次测试的结果' },
      { type: 'balance', title: '我的余额', desc: '当前的天平状态' },
      { type: 'mood', title: '今天的心情', desc: '顺手记一笔情绪' },
    ]) {
      const button = el('button', 'share-btn');
      button.type = 'button';
      button.append(el('span', 'share-title', item.title), el('span', 'share-desc', item.desc));
      button.addEventListener('click', () => {
        if (item.type === 'mood') {
          moodPanel?.classList.toggle('hidden');
          return;
        }
        void shareSnapshot(item.type);
      });
      actions.append(button);
    }
    card.append(actions);

    moodPanel = el('div', 'mood-panel hidden');
    const chips = el('div', 'mood-chips');
    let selectedMood = content?.moods?.[0] || '开心';
    const chipButtons = [];
    for (const mood of content?.moods || []) {
      const chip = el('button', 'chip', mood);
      chip.type = 'button';
      chip.addEventListener('click', () => {
        selectedMood = mood;
        for (const entry of chipButtons) entry.el.classList.toggle('on', entry.mood === mood);
      });
      chipButtons.push({ el: chip, mood });
      chips.append(chip);
    }
    chipButtons[0]?.el.classList.add('on');

    const note = textInput('text', '想补充一句（可选）');
    note.maxLength = 60;
    const shareWrap = el('label', 'check-row');
    const shareBox = el('input');
    shareBox.type = 'checkbox';
    shareBox.checked = true;
    shareWrap.append(shareBox, el('span', null, '同时分享到广场'));

    const save = actionButton('保存心情', 'btn btn-primary');
    save.addEventListener('click', async () => {
      save.disabled = true;
      try {
        await api('/api/moods', {
          method: 'POST',
          body: { mood: selectedMood, note: note.value, share: shareBox.checked },
        });
        note.value = '';
        moodPanel.classList.add('hidden');
        ctx.toast(shareBox.checked ? '心情已记录并分享' : '心情已记录');
        if (shareBox.checked) await loadFeed();
      } catch (error) {
        ctx.toast(errorText(error), 'error');
      } finally {
        save.disabled = false;
      }
    });
    moodPanel.append(chips, note, shareWrap, save);
    card.append(moodPanel);
    return card;
  }

  async function shareSnapshot(type) {
    try {
      await api('/api/posts', { method: 'POST', body: { type } });
      ctx.toast('已分享到广场');
      await loadFeed();
    } catch (error) {
      ctx.toast(errorText(error), 'error');
    }
  }

  async function loadFeed() {
    feed.textContent = '';
    feed.append(loadingCard('正在读取广场…'));
    try {
      const data = await api('/api/posts');
      posts = data.posts || [];
      avatars = data.avatars || {};
      for (const post of posts) post.comments = post.comments || [];
      paintFeed();
    } catch (error) {
      feed.textContent = '';
      feed.append(errorPanel(error, ctx));
    }
  }

  function paintFeed() {
    feed.textContent = '';
    const head = el('div', 'feed-top');
    const headRow = el('div', 'card-head feed-head');
    headRow.append(el('h2', 'card-title', '广场'), el('span', 'card-sub', posts.length ? `${posts.length} 条动态` : ''));
    head.append(headRow, el('p', 'square-note', '只有主动发言或评论的同学，才会在广场留下记录。'));
    feed.append(head);
    if (!posts.length) {
      const empty = el('section', 'card empty-card');
      empty.append(el('p', 'empty-title', '广场还很安静'), el('p', 'empty-text', '写一条动态，或者在别人的动态下评论，就会留下你的记录。'));
      feed.append(empty);
      return;
    }
    for (const post of posts) feed.append(buildPost(post));
  }

  function buildPost(post) {
    const card = el('article', 'card post');
    const head = el('header', 'post-head');
    const avatar = avatarNode(post.author_name, avatars[post.userId], 'avatar');
    const who = el('div', 'post-who');
    who.append(el('strong', 'post-author', post.author_name || '匿名'), el('span', 'post-time', timeAgo(post.created_at)));
    head.append(avatar, who, el('span', `type-badge type-${post.type}`, POST_TYPE_LABEL[post.type] || '分享'));
    card.append(head);

    const body = el('div', 'post-body');
    if (post.type === 'card') {
      const mini = el('div', `mini-tier tier-${post.payload.tier}`);
      mini.append(
        el('span', 'mini-level', '镜像'),
        el('span', 'mini-name', post.payload.tierName || ''),
        el('span', 'mini-score', fmtScore(post.payload.score ?? '')),
      );
      body.append(mini);
      if (post.payload.tagline) body.append(el('p', 'post-text', post.payload.tagline));
    } else if (post.type === 'balance') {
      const wrap = el('div', 'share-balance');
      wrap.append(el('span', 'sb-value', String(post.payload.balance ?? 0)), el('span', 'sb-label', '星币余额'));
      body.append(wrap);
      body.append(el('p', 'post-text', `已赚 +${post.payload.earned ?? 0} · 已花 ${post.payload.spent ?? 0} · 共 ${post.payload.recordsCount ?? 0} 笔`));
    } else if (post.type === 'mood') {
      body.append(el('span', 'mood-word', post.payload.mood || ''));
      if (post.payload.note) body.append(el('p', 'post-text', post.payload.note));
    } else if (post.type === 'text') {
      body.append(el('p', 'post-text post-para', post.payload.text || ''));
    }
    card.append(body);

    const foot = el('footer', 'post-foot');
    const actions = el('div', 'post-actions');
    const like = el('button', `like-btn${post.likedByMe ? ' liked' : ''}`);
    like.type = 'button';
    like.append(icon('heart', 'icon icon-heart'), el('span', 'like-count', String(post.like_count ?? 0)));
    like.disabled = post.likedByMe;
    like.addEventListener('click', async () => {
      like.disabled = true;
      try {
        const data = await api(`/api/posts/${post.id}/like`, { method: 'POST' });
        post.like_count = data.likeCount;
        post.likedByMe = true;
        like.classList.add('liked');
        like.querySelector('.like-count').textContent = String(data.likeCount);
      } catch (error) {
        like.disabled = false;
        ctx.toast(errorText(error), 'error');
      }
    });
    const commentBtn = el('button', 'comment-btn');
    commentBtn.type = 'button';
    const commentCount = el('span', 'comment-count', String((post.comments || []).length));
    commentBtn.append(icon('chat', 'icon icon-heart'), commentCount);
    actions.append(like, commentBtn);
    foot.append(actions);
    card.append(foot);

    const interact = el('div', 'post-interact hidden');
    const commentList = el('div', 'comment-list');
    const commentForm = el('div', 'comment-form hidden');
    const input = textInput('text', '写评论…');
    input.maxLength = 200;
    const send = el('button', 'comment-send', '发送');
    send.type = 'button';
    commentForm.append(input, send);

    function paintInteract() {
      commentList.textContent = '';
      const comments = post.comments || [];
      for (const comment of comments) {
        const row = el('div', 'comment-row');
        row.append(avatarNode(comment.name, avatars[comment.userId], 'avatar avatar-xs'));
        const main = el('div', 'comment-main');
        const line = el('p', 'comment-line');
        line.append(
          el('span', 'comment-name', comment.name || '匿名'),
          el('span', 'comment-sep', '：'),
          el('span', 'comment-text', comment.text),
        );
        main.append(line, el('span', 'comment-time', timeAgo(comment.createdAt)));
        row.append(main);
        commentList.append(row);
      }
      interact.classList.toggle('hidden', !comments.length && !post.commenting);
      commentForm.classList.toggle('hidden', !post.commenting);
      commentCount.textContent = String(comments.length);
    }

    commentBtn.addEventListener('click', () => {
      post.commenting = !post.commenting;
      paintInteract();
      if (post.commenting) input.focus();
    });

    async function submitComment() {
      const text = input.value.trim();
      if (!text) {
        ctx.toast('先写一句评论', 'error');
        input.focus();
        return;
      }
      send.disabled = true;
      try {
        const result = await api(`/api/posts/${post.id}/comments`, { method: 'POST', body: { text } });
        post.comments = [...(post.comments || []), result.comment];
        if (ctx.state.user?.avatar) avatars[result.comment.userId] = ctx.state.user.avatar;
        input.value = '';
        post.commenting = false;
        paintInteract();
        ctx.toast('已评论');
      } catch (error) {
        ctx.toast(errorText(error), 'error');
      } finally {
        send.disabled = false;
      }
    }
    send.addEventListener('click', () => void submitComment());
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        void submitComment();
      }
    });

    paintInteract();
    interact.append(commentList, commentForm);
    card.append(interact);
    return card;
  }

  await loadFeed();
  return page;
}

async function renderMe(ctx) {
  const me = await api('/api/me');
  ctx.state.user = { ...me.user, avatar: me.avatar || null };
  ctx.state.me = me;
  ctx.state.balance = me.balance;
  ctx.state.latestTest = me.latestTest;

  const page = el('div', 'page page-me');
  const card = el('section', 'card profile-card');
  const head = el('div', 'profile-head');
  let avatar = me.avatar || null;
  const avatarWrap = el('div', 'avatar-wrap');
  function paintAvatar() {
    avatarWrap.textContent = '';
    avatarWrap.append(avatarNode(me.user.nickname, avatar, 'avatar avatar-lg'));
  }
  paintAvatar();
  const info = el('div', 'profile-info');
  const nameRow = el('div', 'profile-name-row');
  nameRow.append(el('h2', 'profile-name', me.user.nickname));
  nameRow.append(el('span', `role-badge ${me.user.role === 'admin' ? 'admin' : me.user.isGuest ? 'guest' : 'member'}`,
    me.user.role === 'admin' ? '管理员' : me.user.isGuest ? '游客' : '成员'));
  info.append(nameRow, el('p', 'profile-sub', `@${me.user.username} · ${fmtDate(me.user.joinedAt)}加入`));

  const pickInput = el('input');
  pickInput.type = 'file';
  pickInput.accept = 'image/*';
  pickInput.className = 'avatar-input';
  const pick = el('label', 'avatar-pick');
  pick.append(el('span', null, '从相册换头像'), pickInput);
  pickInput.addEventListener('change', () => { void uploadAvatar(); });
  info.append(pick);

  async function readAvatarData(file) {
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error('decode'));
        image.src = url;
      });
      const size = 192;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const context2d = canvas.getContext('2d');
      const side = Math.min(img.naturalWidth, img.naturalHeight);
      const sx = (img.naturalWidth - side) / 2;
      const sy = (img.naturalHeight - side) / 2;
      context2d.drawImage(img, sx, sy, side, side, 0, 0, size, size);
      return canvas.toDataURL('image/jpeg', 0.82);
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  async function uploadAvatar() {
    const file = pickInput.files && pickInput.files[0];
    pickInput.value = '';
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      ctx.toast('这张图太大了，换一张小一点的', 'error');
      return;
    }
    pick.classList.add('busy');
    try {
      let dataUrl;
      try {
        dataUrl = await readAvatarData(file);
      } catch {
        ctx.toast('这张图片读不出来，换一张试试', 'error');
        return;
      }
      const result = await api('/api/avatar', { method: 'POST', body: { dataUrl } });
      avatar = result?.avatar || dataUrl;
      me.avatar = avatar;
      ctx.state.user = { ...(ctx.state.user || me.user), avatar };
      paintAvatar();
      const topAvatar = document.querySelector('.topbar .user-chip .avatar');
      if (topAvatar) topAvatar.replaceWith(avatarNode(me.user.nickname, avatar, 'avatar avatar-sm'));
      ctx.toast('头像已更新');
    } catch (error) {
      ctx.toast(errorText(error), 'error');
    } finally {
      pick.classList.remove('busy');
    }
  }

  head.append(avatarWrap, info);
  card.append(head);

  const stats = el('div', 'profile-stats');
  for (const item of [
    ['星币余额', String(me.balance)],
    ['本月记录', String(me.recordsCount)],
    ['镜像测试', `${me.testsCount} 次`],
  ]) {
    const cell = el('div', 'profile-stat');
    cell.append(el('span', 'ps-value', item[1]), el('span', 'ps-label', item[0]));
    stats.append(cell);
  }
  card.append(stats);
  page.append(card);

  if (me.latestTest) {
    const testCard = el('section', 'card mini-result');
    testCard.append(el('span', 'mini-result-label', '最近一次镜像测试'));
    const row = el('div', 'mini-result-row');
    row.append(
      el('span', 'mini-result-name', me.latestTest.tierName || ''),
      el('span', 'mini-result-score', `${fmtScore(me.latestTest.score)} 分`),
    );
    testCard.append(row);
    testCard.append(actionButton('查看或重新测试', 'btn-link', () => ctx.go('#/test')));
    page.append(testCard);
  }

  const actions = el('section', 'card');
  actions.append(el('h3', 'card-title', '账户'));
  const actionList = el('div', 'action-list');
  actionList.append(
    actionButton('去记一笔', 'btn btn-ghost', () => ctx.go('#/record')),
    actionButton('社区广场', 'btn btn-ghost', () => ctx.go('#/square')),
  );
  if (me.user.role === 'admin') {
    actionList.append(actionButton('管理后台', 'btn btn-ghost', () => ctx.go('#/admin')));
  }
  actions.append(actionList);

  if (!me.user.isGuest) {
    const current = textInput('password', '当前口令', 'current-password');
    const next = textInput('password', '新口令（至少 8 位）', 'new-password');
    const pwdPanel = el('div', 'pwd-panel hidden');
    const savePwd = actionButton('确认修改', 'btn btn-ghost');
    savePwd.addEventListener('click', async () => {
      savePwd.disabled = true;
      try {
        await api('/api/auth/password', {
          method: 'POST',
          body: { currentPassword: current.value, newPassword: next.value },
        });
        current.value = '';
        next.value = '';
        pwdPanel.classList.add('hidden');
        ctx.toast('口令已更新');
      } catch (error) {
        ctx.toast(errorText(error), 'error');
      } finally {
        savePwd.disabled = false;
      }
    });
    pwdPanel.append(field('当前口令', current), field('新口令', next), savePwd);
    const toggle = actionButton('修改口令', 'btn-link', () => pwdPanel.classList.toggle('hidden'));
    actions.append(toggle, pwdPanel);
  }

  const logout = actionButton('退出登录', 'btn btn-soft btn-block', async () => {
    try { await api('/api/auth/logout', { method: 'POST' }); } catch { /* 退出失败也回到登录页 */ }
    ctx.state.user = null;
    ctx.state.latestTest = null;
    ctx.state.balance = null;
    ctx.toast('已退出登录');
    ctx.go('#/login');
  });
  actions.append(logout);
  page.append(actions);

  const about = el('section', 'card about-card');
  about.append(
    el('h3', 'card-title', '关于这个站点'),
    el('p', 'about-text', '「行为天平」记录每天的追星投入和自我照顾，并用「追星心理镜像测试」的十幕情景看见自己在追星里的样子。数据会同步到项目后台，仅用于本次项目的行为倾向分析，管理员可导出汇总数据。'),
    el('p', 'about-version', '示教版 v0.2 · 镜像题库为 CTB 项目定稿版本，行为清单可继续替换'),
  );
  page.append(about);
  return page;
}

async function renderAdmin(ctx) {
  if (ctx.state.user?.role !== 'admin') {
    ctx.go('#/record');
    return el('div', 'page');
  }
  const [overview, usersData, testsData] = await Promise.all([
    api('/api/admin/overview'),
    api('/api/admin/users'),
    api('/api/admin/tests'),
  ]);
  const page = el('div', 'page page-admin');

  page.append(el('h1', 'page-title', '管理后台'), el('p', 'page-sub', `最后更新 ${fmtDateTime(overview.generatedAt)}`));

  const stats = el('section', 'stat-grid');
  for (const item of [
    ['用户数', String(overview.users.total)],
    ['游客账号', String(overview.users.guests)],
    ['行为记录', String(overview.records.total)],
    ['镜像测试', String(overview.tests)],
    ['平均镜像分', fmtScore(overview.avgTestScore)],
    ['近 24 小时活跃', String(overview.activeToday)],
    ['平均余额', String(overview.avgBalance)],
    ['近 24 小时记录', String(overview.records.today)],
  ]) {
    const cell = el('div', 'stat-card');
    cell.append(el('span', 'stat-value', item[1]), el('span', 'stat-label', item[0]));
    stats.append(cell);
  }
  page.append(stats);

  const exportCard = el('section', 'card');
  exportCard.append(el('h3', 'card-title', '导出数据'), el('p', 'card-sub', 'CSV 可直接用 Excel 打开，已处理中文编码。'));
  const exportRow = el('div', 'export-row');
  const recBtn = actionButton('导出全部记录', 'btn btn-dark');
  recBtn.addEventListener('click', async () => {
    recBtn.disabled = true;
    try {
      await downloadCsv('/api/admin/export?type=records', 'behavior-records.csv');
      ctx.toast('记录已开始下载');
    } catch (error) {
      ctx.toast(errorText(error), 'error');
    } finally {
      recBtn.disabled = false;
    }
  });
  const userBtn = actionButton('导出用户汇总', 'btn btn-ghost');
  userBtn.addEventListener('click', async () => {
    userBtn.disabled = true;
    try {
      await downloadCsv('/api/admin/export?type=users', 'behavior-users.csv');
      ctx.toast('用户汇总已开始下载');
    } catch (error) {
      ctx.toast(errorText(error), 'error');
    } finally {
      userBtn.disabled = false;
    }
  });
  const testBtn = actionButton('导出测试结果', 'btn btn-ghost');
  testBtn.addEventListener('click', async () => {
    testBtn.disabled = true;
    try {
      await downloadCsv('/api/admin/export?type=tests', 'behavior-tests.csv');
      ctx.toast('测试结果已开始下载');
    } catch (error) {
      ctx.toast(errorText(error), 'error');
    } finally {
      testBtn.disabled = false;
    }
  });
  exportRow.append(recBtn, userBtn, testBtn);
  exportCard.append(exportRow);
  page.append(exportCard);

  const tableCard = el('section', 'card');
  tableCard.append(el('h3', 'card-title', `用户（${usersData.users.length}）`));
  const wrap = el('div', 'table-wrap');
  const table = el('table', 'admin-table');
  const thead = el('thead');
  const headRow = el('tr');
  for (const label of ['用户', '类型', '记录', '测试', '余额', '最近记录', '']) headRow.append(el('th', null, label));
  thead.append(headRow);
  const tbody = el('tbody');
  for (const user of usersData.users) {
    const row = el('tr');
    const userCell = el('td');
    userCell.append(el('span', 'cell-strong', user.nickname), el('span', 'cell-sub', `@${user.username}`));
    row.append(userCell);
    row.append(el('td', null, user.role === 'admin' ? '管理员' : user.isGuest ? '游客' : '用户'));
    row.append(el('td', null, String(user.recordsCount)));
    row.append(el('td', 'cell-num', String(user.testsCount ?? 0)));
    row.append(el('td', 'cell-num', String(user.balance)));
    row.append(el('td', null, user.lastRecordAt ? timeAgo(user.lastRecordAt) : '—'));
    const actionCell = el('td');
    actionCell.append(actionButton('查看', 'btn-link', () => { void showUserRecords(user); }));
    row.append(actionCell);
    tbody.append(row);
  }
  table.append(thead, tbody);
  wrap.append(table);
  tableCard.append(wrap);
  page.append(tableCard);

  const testsCard = el('section', 'card');
  testsCard.append(el('h3', 'card-title', `镜像测试结果（${testsData.tests.length}）`), el('p', 'card-sub', '最近 300 条，按时间倒序。'));
  if (testsData.tests.length) {
    const testsWrap = el('div', 'table-wrap');
    const testsTable = el('table', 'admin-table');
    const testsHead = el('thead');
    const testsHeadRow = el('tr');
    for (const label of ['用户', '时间', '总分', '镜像层级']) testsHeadRow.append(el('th', null, label));
    testsHead.append(testsHeadRow);
    const testsBody = el('tbody');
    for (const test of testsData.tests) {
      const tr = el('tr');
      const who = el('td');
      who.append(el('span', 'cell-strong', test.user?.nickname || '匿名'), el('span', 'cell-sub', `@${test.user?.username || '—'}`));
      tr.append(who);
      tr.append(el('td', null, fmtDateTime(test.createdAt)));
      tr.append(el('td', 'cell-num', fmtScore(test.score)));
      tr.append(el('td', null, test.tierName));
      testsBody.append(tr);
    }
    testsTable.append(testsHead, testsBody);
    testsWrap.append(testsTable);
    testsCard.append(testsWrap);
  } else {
    testsCard.append(el('p', 'empty-text', '还没有人做过镜像测试。'));
  }
  page.append(testsCard);

  const detail = el('section', 'card hidden');
  page.append(detail);

  async function showUserRecords(user) {
    detail.classList.remove('hidden');
    detail.textContent = '';
    detail.append(el('h3', 'card-title', `${user.nickname} 的最近数据`));
    let data;
    try {
      data = await api(`/api/admin/users/${user.id}/records`);
    } catch (error) {
      detail.append(el('p', 'empty-text', errorText(error)));
      return;
    }

    if (data.tests?.length) {
      detail.append(el('h4', 'cell-strong', '镜像测试'));
      const testWrap = el('div', 'table-wrap');
      const testTable = el('table', 'admin-table');
      const testHead = el('thead');
      const testHeadRow = el('tr');
      for (const label of ['时间', '总分', '镜像层级']) testHeadRow.append(el('th', null, label));
      testHead.append(testHeadRow);
      const testBody = el('tbody');
      for (const test of data.tests) {
        const tr = el('tr');
        tr.append(el('td', null, fmtDateTime(test.createdAt)));
        tr.append(el('td', 'cell-num', fmtScore(test.score)));
        tr.append(el('td', null, test.tierName));
        testBody.append(tr);
      }
      testTable.append(testHead, testBody);
      testWrap.append(testTable);
      detail.append(testWrap);
    }

    if (data.records.length) {
      detail.append(el('h4', 'cell-strong', '行为记录'));
      const innerWrap = el('div', 'table-wrap');
      const innerTable = el('table', 'admin-table');
      const innerHead = el('thead');
      const headTr = el('tr');
      for (const label of ['日期', '类型', '分类', '行为', '星币', '备注']) headTr.append(el('th', null, label));
      innerHead.append(headTr);
      const innerBody = el('tbody');
      for (const record of data.records) {
        const tr = el('tr');
        tr.append(el('td', null, record.local_date));
        tr.append(el('td', null, record.kind === 'fandom' ? '追星' : '自我'));
        tr.append(el('td', null, record.category));
        tr.append(el('td', null, record.behavior));
        tr.append(el('td', `cell-num ${record.coins > 0 ? 'earn' : 'cost'}`, fmtSigned(record.coins)));
        tr.append(el('td', null, record.note || '—'));
        innerBody.append(tr);
      }
      innerTable.append(innerHead, innerBody);
      innerWrap.append(innerTable);
      detail.append(innerWrap);
    }

    if (!data.tests?.length && !data.records.length) {
      detail.append(el('p', 'empty-text', '还没有记录。'));
    }
    detail.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  return page;
}


const app = document.getElementById('app');
const toastEl = document.getElementById('toast');

const state = {
  user: null,
  content: null,
  latestTest: null,
  balance: null,
  me: null,
  ready: false,
};

const routes = [
  { id: 'login', hash: '#/login', title: '登录', public: true, view: renderLogin },
  { id: 'test', hash: '#/test', title: '追星心理镜像', view: renderTest },
  { id: 'record', hash: '#/record', title: '行为记录', view: renderRecord },
  { id: 'square', hash: '#/square', title: '社区广场', view: renderSquare },
  { id: 'me', hash: '#/me', title: '我的', view: renderMe },
  { id: 'admin', hash: '#/admin', title: '管理后台', view: renderAdmin },
];

const ctx = { state, toast, go, reload: () => render(), refreshMe };

let toastTimer = null;
function toast(message, tone = 'info') {
  toastEl.textContent = message;
  toastEl.className = `toast show${tone === 'error' ? ' error' : ''}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.className = `toast${tone === 'error' ? ' error' : ''}`;
  }, 2600);
}

function go(hash) {
  if (location.hash === hash) render();
  else location.hash = hash;
}

function loadingNode() {
  const box = el('div', 'loading');
  box.append(el('span', 'loading-dot'), el('span', null, '正在载入…'));
  return box;
}

function renderShell(route) {
  const shell = el('div', 'shell');

  const header = el('header', 'topbar');
  const brand = el('a', 'topbar-brand');
  brand.href = '#/test';
  const mark = el('span', 'brand-mark small');
  mark.append(icon('scale', 'icon icon-brand'));
  brand.append(mark, el('span', 'topbar-title', '行为天平'));

  const chip = el('a', 'user-chip');
  chip.href = '#/me';
  chip.append(avatarNode(state.user?.nickname, state.user?.avatar, 'avatar avatar-sm'));
  chip.append(el('span', 'user-chip-name', state.user?.nickname || ''));
  if (state.user?.role === 'admin') chip.append(el('span', 'role-badge admin', '管理员'));
  header.append(brand, chip);

  const main = el('main', 'main');
  main.id = 'view';

  const nav = el('nav', 'tabbar');
  const inner = el('div', 'tabbar-inner');
  const items = [
    { id: 'test', hash: '#/test', label: '检查', icon: 'compass' },
    { id: 'record', hash: '#/record', label: '记录', icon: 'book' },
    { id: 'square', hash: '#/square', label: '广场', icon: 'chat' },
    { id: 'me', hash: '#/me', label: '我的', icon: 'user' },
  ];
  if (state.user?.role === 'admin') items.push({ id: 'admin', hash: '#/admin', label: '后台', icon: 'sliders' });
  for (const item of items) {
    const link = el('a', `tab${route.id === item.id ? ' active' : ''}`);
    link.href = item.hash;
    link.append(icon(item.icon), el('span', null, item.label));
    inner.append(link);
  }
  nav.append(inner);

  shell.append(header, main, nav);
  return shell;
}

let renderToken = 0;
async function render() {
  if (!state.ready) return;
  const hash = location.hash || '#/login';
  const route = routes.find((entry) => entry.hash === hash);
  if (!route) {
    location.hash = state.user ? '#/test' : '#/login';
    return;
  }
  if (!route.public && !state.user) {
    location.hash = '#/login';
    return;
  }
  if (route.public && state.user) {
    location.hash = '#/test';
    return;
  }
  if (route.id === 'admin' && state.user?.role !== 'admin') {
    location.hash = '#/record';
    return;
  }

  document.title = `${route.title} · 行为天平`;
  const token = ++renderToken;
  app.textContent = '';
  let main;
  if (route.public) {
    main = el('main', 'main main-auth');
    app.append(main);
  } else {
    app.append(renderShell(route));
    main = app.querySelector('#view');
  }
  main.append(loadingNode());

  try {
    const node = await route.view(ctx);
    if (token !== renderToken) return;
    main.textContent = '';
    main.append(node);
  } catch (error) {
    if (token !== renderToken) return;
    if (error instanceof ApiError && error.status === 401) {
      state.user = null;
      location.hash = '#/login';
      return;
    }
    main.textContent = '';
    const card = el('section', 'card empty-card');
    card.append(el('h2', 'empty-title', '出了点问题'), el('p', 'empty-text', errorText(error)));
    const retry = el('button', 'btn btn-primary', '重试');
    retry.type = 'button';
    retry.addEventListener('click', () => render());
    card.append(retry);
    main.append(card);
  }
}

async function refreshMe() {
  const me = await api('/api/me');
  state.user = { ...me.user, avatar: me.avatar || null };
  state.me = me;
  state.balance = me.balance;
  state.latestTest = me.latestTest;
  if (!state.content) {
    try { state.content = await api('/api/content'); } catch { /* 内容接口失败时留给页面重试 */ }
  }
  return me;
}

async function boot() {
  try { state.content = await api('/api/content'); } catch { state.content = null; }
  try {
    await refreshMe();
  } catch {
    state.user = null;
  }
  state.ready = true;
  if (!location.hash) location.hash = state.user ? '#/test' : '#/login';
  render();
}

globalThis.addEventListener('hashchange', () => { void render(); });
void boot();
})();
