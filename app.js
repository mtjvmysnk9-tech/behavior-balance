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

const SVG_PARSER = new DOMParser();

function icon(name, className = 'icon') {
  const span = document.createElement('span');
  span.className = className;
  const markup = ICONS[name];
  if (markup) {
    const parsed = SVG_PARSER.parseFromString(markup, 'image/svg+xml');
    if (parsed.documentElement && parsed.getElementsByTagName('parsererror').length === 0) {
      span.append(document.importNode(parsed.documentElement, true));
    }
  }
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
  fandom: { label: '追星行为', hint: '每一次投入都会消耗精力币' },
  self: { label: '自我关注行为', hint: '每一次照顾自己都会赚取精力币' },
};

const POST_TYPE_LABEL = { card: '标签卡', balance: '余额', mood: '心情' };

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
  card.append(el('p', 'auth-version', '示教版 v0.1 · 题库与行为清单为占位内容，定稿后替换'));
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
      ctx.go('#/record');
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

  const page = el('div', 'page page-record');
  let data = await api('/api/records');
  let mode = 'fandom';

  const hero = buildBalanceHero();
  const modeSeg = el('div', 'seg mode-seg');
  const panels = el('div', 'panels');
  const todayCard = el('section', 'card');
  const chartCard = el('section', 'card');
  const footnote = el('p', 'page-footnote', `余额 = 初始 ${content.coinsStart} + 自我关注收益 − 追星消耗；余额允许为负，方便如实记录。`);
  page.append(hero.el, modeSeg, panels, todayCard, chartCard, footnote);

  function buildBalanceHero() {
    const card = el('section', 'balance-card');
    const labelRow = el('div', 'balance-row');
    labelRow.append(el('span', 'balance-label', '精力币余额'), el('span', 'balance-chip', `初始 ${content.coinsStart}`));
    const value = el('div', 'balance-value', '—');
    const meta = el('div', 'balance-meta');
    const earned = el('span', 'balance-stat earn', '已赚 +0');
    const spent = el('span', 'balance-stat cost', '已花 0');
    const count = el('span', 'balance-stat', '共 0 笔');
    meta.append(earned, spent, count);
    const hint = el('p', 'balance-hint', '');
    card.append(labelRow, value, meta, hint);
    return { el: card, value, earned, spent, count, hint };
  }

  function paintBalance() {
    hero.value.textContent = String(data.balance);
    hero.earned.textContent = `已赚 +${data.earned}`;
    hero.spent.textContent = `已花 ${data.spent}`;
    hero.count.textContent = `共 ${data.count} 笔`;
    hero.hint.textContent = data.balance < 0
      ? '余额为负：这段时间的消耗多于补给，先照顾一下自己。'
      : data.balance < content.coinsStart / 2
        ? '余额偏低：留意一下追星占用的时间和精力。'
        : '还有余量：保持你的节奏，也别忘了补给。';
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
    panels.append(el('p', 'mode-hint', behavior.hint || MODE_META[mode].hint));
    for (const category of behavior.categories) panels.append(buildCategoryCard(category));
  }

  function buildCategoryCard(category) {
    const card = el('section', 'card category-card');
    card.append(el('h3', 'category-title', category.name));
    const form = el('div', 'cat-form');

    const select = el('select', 'input select');
    for (const item of category.items) {
      const option = el('option', null, `${item.name}（${fmtSigned(item.coins)}）`);
      option.value = item.id;
      select.append(option);
    }

    const note = textInput('text', '备注（可选）');
    note.maxLength = 60;

    const submit = el('button', `btn ${mode === 'fandom' ? 'btn-cost' : 'btn-earn'}`, '记一笔');
    submit.type = 'button';

    const row = el('div', 'cat-row');
    row.append(select, submit);
    form.append(row, note);
    card.append(form);

    submit.addEventListener('click', () => {
      const item = category.items.find((entry) => entry.id === select.value);
      if (item) void addRecord(item, note, submit);
    });
    return card;
  }

  async function addRecord(item, noteInput, button) {
    button.disabled = true;
    try {
      await api('/api/records', {
        method: 'POST',
        body: { id: crypto.randomUUID(), behaviorId: item.id, note: noteInput.value, localDate: todayLocal() },
      });
      noteInput.value = '';
      ctx.toast(`已记录「${item.name}」${fmtSigned(item.coins)} 精力币`);
      data = await api('/api/records');
      paintBalance();
      paintToday();
      paintChart();
    } catch (error) {
      ctx.toast(errorText(error), 'error');
    } finally {
      button.disabled = false;
    }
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
    head.append(el('h3', 'card-title', '近 14 天净收支'), el('span', 'card-sub', '每根柱子是一天的精力币变化'));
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
      bar.title = `${day.label}：${fmtSigned(day.value)} 精力币`;
      column.append(bar, el('span', 'chart-label', day.label));
      chart.append(column);
    }
    chartCard.append(chart);
  }

  renderModeSeg();
  renderPanels();
  paintBalance();
  paintToday();
  paintChart();
  return page;
}

async function renderTest(ctx) {
  const content = ctx.state.content;
  if (!content) return errorPanel({ code: 'service_unavailable' }, ctx);

  const page = el('div', 'page page-test');
  const container = el('div', 'test-container');
  page.append(container);

  try {
    const data = await api('/api/test/latest');
    ctx.state.latestTest = data.result;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) throw error;
  }

  function showIntro() {
    container.textContent = '';
    const card = el('section', 'card intro-card');
    card.append(
      el('p', 'eyebrow', '行为检查'),
      el('h2', 'intro-title', '看看最近的你，天平偏向哪一边'),
      el('p', 'intro-text', '10 道题，大约 2 分钟。没有对错，凭第一感觉选就好。结果会生成一张属于你的标签卡，可以分享到广场。'),
    );
    const start = actionButton('开始检查', 'btn btn-dark btn-block', showFlow);
    card.append(start);
    container.append(card);
  }

  function showResult(result) {
    container.textContent = '';
    const meta = content.tiers.find((tier) => tier.tier === result.tier) || content.tiers[0];
    const card = el('article', `tier-card tier-${result.tier}`);
    const top = el('div', 'tier-top');
    top.append(el('span', 'tier-badge', `LEVEL ${result.tier}`), el('span', 'tier-date', fmtDate(result.createdAt)));
    card.append(top);
    card.append(el('h2', 'tier-name', meta.name));
    const score = el('div', 'tier-score');
    score.append(el('span', 'tier-score-value', String(result.score)), el('span', 'tier-score-max', '/ 100'));
    card.append(score);
    card.append(el('p', 'tier-tagline', meta.tagline));
    const dots = el('div', 'tier-dots');
    for (let index = 1; index <= 5; index += 1) dots.append(el('span', `dot${index <= result.tier ? ' on' : ''}`));
    card.append(dots);
    container.append(card);

    const actions = el('div', 'test-actions');
    actions.append(
      actionButton('去记一笔', 'btn btn-primary', () => ctx.go('#/record')),
      shareResultButton(),
      actionButton('重新测一次', 'btn btn-soft', showFlow),
    );
    container.append(actions);
    container.append(el('p', 'test-note', '结果仅用于这次项目的行为记录对比，不作为心理诊断。'));
  }

  function shareResultButton() {
    const button = actionButton('分享到广场', 'btn btn-ghost');
    button.addEventListener('click', async () => {
      button.disabled = true;
      try {
        await api('/api/posts', { method: 'POST', body: { type: 'card' } });
        ctx.toast('已分享到广场');
      } catch (error) {
        ctx.toast(errorText(error), 'error');
      } finally {
        button.disabled = false;
      }
    });
    return button;
  }

  function showFlow() {
    container.textContent = '';
    const flow = el('section', 'card test-flow');
    const progress = el('div', 'test-progress');
    const fill = el('div', 'test-progress-fill');
    progress.append(fill);
    const step = el('p', 'test-step');
    const question = el('h2', 'test-question');
    const options = el('div', 'test-options');
    const back = el('button', 'btn-link', '上一题');
    back.type = 'button';
    flow.append(progress, step, question, options, back);
    container.append(flow);

    let index = 0;
    let sending = false;
    const answers = {};

    function paint() {
      const current = content.questions[index];
      step.textContent = `第 ${index + 1} / ${content.questions.length} 题`;
      fill.style.width = `${(index / content.questions.length) * 100}%`;
      question.textContent = current.text;
      options.textContent = '';
      for (const option of current.options) {
        const button = el('button', `test-option${answers[current.id] === option.id ? ' chosen' : ''}`, option.text);
        button.type = 'button';
        button.addEventListener('click', () => choose(current.id, option.id));
        options.append(button);
      }
      back.classList.toggle('hidden', index === 0);
    }

    function choose(questionId, optionId) {
      if (sending) return;
      answers[questionId] = optionId;
      if (index < content.questions.length - 1) {
        index += 1;
        paint();
      } else {
        void submit();
      }
    }

    async function submit() {
      sending = true;
      fill.style.width = '100%';
      step.textContent = '正在生成你的标签卡…';
      question.textContent = '';
      options.textContent = '';
      back.classList.add('hidden');
      try {
        const data = await api('/api/test', {
          method: 'POST',
          body: { id: crypto.randomUUID(), answers },
        });
        ctx.state.latestTest = data.result;
        ctx.toast('标签卡已生成');
        showResult(data.result);
      } catch (error) {
        ctx.toast(errorText(error), 'error');
        sending = false;
        index = content.questions.length - 1;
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

  if (ctx.state.latestTest) showResult(ctx.state.latestTest);
  else showIntro();
  return page;
}

async function renderSquare(ctx) {
  const content = ctx.state.content;
  const page = el('div', 'page page-square');
  let posts = [];
  let moodPanel;
  const composer = buildComposer();
  const feed = el('section', 'feed');
  page.append(composer, feed);

  function buildComposer() {
    const card = el('section', 'card composer');
    card.append(el('h2', 'card-title', '分享点什么'));
    const actions = el('div', 'share-actions');
    for (const item of [
      { type: 'card', title: '我的标签卡', desc: '这次检查的结果' },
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
      posts = data.posts;
      paintFeed();
    } catch (error) {
      feed.textContent = '';
      feed.append(errorPanel(error, ctx));
    }
  }

  function paintFeed() {
    feed.textContent = '';
    const head = el('div', 'card-head feed-head');
    head.append(el('h2', 'card-title', '广场'), el('span', 'card-sub', posts.length ? `${posts.length} 条分享` : ''));
    feed.append(head);
    if (!posts.length) {
      const empty = el('section', 'card empty-card');
      empty.append(el('p', 'empty-title', '广场还很安静'), el('p', 'empty-text', '分享一张标签卡或余额，让天平们互相看见。'));
      feed.append(empty);
      return;
    }
    for (const post of posts) feed.append(buildPost(post));
  }

  function buildPost(post) {
    const card = el('article', 'card post');
    const head = el('header', 'post-head');
    const avatar = el('div', 'avatar', (post.author_name || '?').slice(0, 1));
    const who = el('div', 'post-who');
    who.append(el('strong', 'post-author', post.author_name || '匿名'), el('span', 'post-time', timeAgo(post.created_at)));
    head.append(avatar, who, el('span', `type-badge type-${post.type}`, POST_TYPE_LABEL[post.type] || '分享'));
    card.append(head);

    const body = el('div', 'post-body');
    if (post.type === 'card') {
      const mini = el('div', `mini-tier tier-${post.payload.tier}`);
      mini.append(
        el('span', 'mini-level', `LV.${post.payload.tier}`),
        el('span', 'mini-name', post.payload.tierName || ''),
        el('span', 'mini-score', String(post.payload.score ?? '')),
      );
      body.append(mini);
      if (post.payload.tagline) body.append(el('p', 'post-text', post.payload.tagline));
    } else if (post.type === 'balance') {
      const wrap = el('div', 'share-balance');
      wrap.append(el('span', 'sb-value', String(post.payload.balance ?? 0)), el('span', 'sb-label', '精力币余额'));
      body.append(wrap);
      body.append(el('p', 'post-text', `已赚 +${post.payload.earned ?? 0} · 已花 ${post.payload.spent ?? 0} · 共 ${post.payload.recordsCount ?? 0} 笔`));
    } else if (post.type === 'mood') {
      body.append(el('span', 'mood-word', post.payload.mood || ''));
      if (post.payload.note) body.append(el('p', 'post-text', post.payload.note));
    }
    card.append(body);

    const foot = el('footer', 'post-foot');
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
    foot.append(like);
    card.append(foot);
    return card;
  }

  await loadFeed();
  return page;
}

async function renderMe(ctx) {
  const me = await api('/api/me');
  ctx.state.user = me.user;
  ctx.state.me = me;
  ctx.state.balance = me.balance;
  ctx.state.latestTest = me.latestTest;

  const page = el('div', 'page page-me');
  const card = el('section', 'card profile-card');
  const head = el('div', 'profile-head');
  const avatar = el('div', 'avatar avatar-lg', (me.user.nickname || '?').slice(0, 1));
  const info = el('div', 'profile-info');
  const nameRow = el('div', 'profile-name-row');
  nameRow.append(el('h2', 'profile-name', me.user.nickname));
  nameRow.append(el('span', `role-badge ${me.user.role === 'admin' ? 'admin' : me.user.isGuest ? 'guest' : 'member'}`,
    me.user.role === 'admin' ? '管理员' : me.user.isGuest ? '游客' : '成员'));
  info.append(nameRow, el('p', 'profile-sub', `@${me.user.username} · ${fmtDate(me.user.joinedAt)}加入`));
  head.append(avatar, info);
  card.append(head);

  const stats = el('div', 'profile-stats');
  for (const item of [
    ['精力币余额', String(me.balance)],
    ['记录笔数', String(me.recordsCount)],
    ['行为检查', `${me.testsCount} 次`],
  ]) {
    const cell = el('div', 'profile-stat');
    cell.append(el('span', 'ps-value', item[1]), el('span', 'ps-label', item[0]));
    stats.append(cell);
  }
  card.append(stats);
  page.append(card);

  if (me.latestTest) {
    const testCard = el('section', 'card mini-result');
    testCard.append(el('span', 'mini-result-label', '最近一次行为检查'));
    const row = el('div', 'mini-result-row');
    row.append(
      el('span', 'mini-result-name', `LV.${me.latestTest.tier} ${me.latestTest.tierName}`),
      el('span', 'mini-result-score', `${me.latestTest.score} 分`),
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
    el('p', 'about-text', '「行为天平」记录每天的追星投入和自我照顾，用精力币观察时间与精力的流向。数据会同步到项目后台，仅用于本次项目的行为倾向分析，管理员可导出汇总数据。'),
    el('p', 'about-version', '示教版 v0.1 · 题库与行为清单为占位内容，项目组定稿后替换'),
  );
  page.append(about);
  return page;
}

async function renderAdmin(ctx) {
  if (ctx.state.user?.role !== 'admin') {
    ctx.go('#/record');
    return el('div', 'page');
  }
  const [overview, usersData] = await Promise.all([api('/api/admin/overview'), api('/api/admin/users')]);
  const page = el('div', 'page page-admin');

  page.append(el('h1', 'page-title', '管理后台'), el('p', 'page-sub', `最后更新 ${fmtDateTime(overview.generatedAt)}`));

  const stats = el('section', 'stat-grid');
  for (const item of [
    ['用户数', String(overview.users.total)],
    ['游客账号', String(overview.users.guests)],
    ['行为记录', String(overview.records.total)],
    ['近 24 小时记录', String(overview.records.today)],
    ['近 24 小时活跃', String(overview.activeToday)],
    ['平均余额', String(overview.avgBalance)],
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
  exportRow.append(recBtn, userBtn);
  exportCard.append(exportRow);
  page.append(exportCard);

  const tableCard = el('section', 'card');
  tableCard.append(el('h3', 'card-title', `用户（${usersData.users.length}）`));
  const wrap = el('div', 'table-wrap');
  const table = el('table', 'admin-table');
  const thead = el('thead');
  const headRow = el('tr');
  for (const label of ['用户', '类型', '记录', '余额', '最近记录', '']) headRow.append(el('th', null, label));
  thead.append(headRow);
  const tbody = el('tbody');
  for (const user of usersData.users) {
    const row = el('tr');
    const userCell = el('td');
    userCell.append(el('span', 'cell-strong', user.nickname), el('span', 'cell-sub', `@${user.username}`));
    row.append(userCell);
    row.append(el('td', null, user.role === 'admin' ? '管理员' : user.isGuest ? '游客' : '用户'));
    row.append(el('td', null, String(user.recordsCount)));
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

  const detail = el('section', 'card hidden');
  page.append(detail);

  async function showUserRecords(user) {
    detail.classList.remove('hidden');
    detail.textContent = '';
    detail.append(el('h3', 'card-title', `${user.nickname} 的最近记录`));
    let data;
    try {
      data = await api(`/api/admin/users/${user.id}/records`);
    } catch (error) {
      detail.append(el('p', 'empty-text', errorText(error)));
      return;
    }
    if (!data.records.length) {
      detail.append(el('p', 'empty-text', '还没有记录。'));
      return;
    }
    const innerWrap = el('div', 'table-wrap');
    const innerTable = el('table', 'admin-table');
    const innerHead = el('thead');
    const headTr = el('tr');
    for (const label of ['日期', '类型', '分类', '行为', '币值', '备注']) headTr.append(el('th', null, label));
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
  { id: 'record', hash: '#/record', title: '行为记录', view: renderRecord },
  { id: 'test', hash: '#/test', title: '行为检查', view: renderTest },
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
  brand.href = '#/record';
  const mark = el('span', 'brand-mark small');
  mark.append(icon('scale', 'icon icon-brand'));
  brand.append(mark, el('span', 'topbar-title', '行为天平'));

  const chip = el('a', 'user-chip');
  chip.href = '#/me';
  chip.append(el('span', 'avatar avatar-sm', (state.user?.nickname || '?').slice(0, 1)));
  chip.append(el('span', 'user-chip-name', state.user?.nickname || ''));
  if (state.user?.role === 'admin') chip.append(el('span', 'role-badge admin', '管理员'));
  header.append(brand, chip);

  const main = el('main', 'main');
  main.id = 'view';

  const nav = el('nav', 'tabbar');
  const inner = el('div', 'tabbar-inner');
  const items = [
    { id: 'record', hash: '#/record', label: '记录', icon: 'book' },
    { id: 'test', hash: '#/test', label: '检查', icon: 'compass' },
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
    location.hash = state.user ? '#/record' : '#/login';
    return;
  }
  if (!route.public && !state.user) {
    location.hash = '#/login';
    return;
  }
  if (route.public && state.user) {
    location.hash = '#/record';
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
  state.user = me.user;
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
  if (!location.hash) location.hash = state.user ? '#/record' : '#/login';
  render();
}

globalThis.addEventListener('hashchange', () => { void render(); });
void boot();
})();
