// ---------------------------------------------------------------
// State
// ---------------------------------------------------------------
const STATE = { sports: [], providers: [], plans: [], sessions: [], payments: [] };
let route = { screen: 'dashboard', params: {} };

const $app = () => document.getElementById('app-content');
const fmt$ = n => `$${Number(n || 0).toLocaleString('en-HK')}`;
const todayISO = () => new Date().toISOString().slice(0, 10);

async function loadAll() {
  const [sports, providers, plans, sessions, payments] = await Promise.all([
    dbSelect('sports', { order: 'sort_order' }),
    dbSelect('providers'),
    dbSelect('plans'),
    dbSelect('sessions', { order: 'session_date', ascending: false }),
    dbSelect('payments', { order: 'paid_date', ascending: false }),
  ]);
  Object.assign(STATE, { sports, providers, plans, sessions, payments });
}

function go(screen, params = {}) {
  route = { screen, params };
  render();
  window.scrollTo(0, 0);
}

function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  setTimeout(() => el.classList.remove('show'), 1800);
}

// ---------------------------------------------------------------
// Derived helpers
// ---------------------------------------------------------------
const activeSports = () => STATE.sports.filter(s => !s.archived);
const providersOf = sportId => STATE.providers.filter(p => p.sport_id === sportId && p.active);
const plansOf = providerId => STATE.plans.filter(pl => pl.provider_id === providerId && pl.active);
const plansForSport = sportId => providersOf(sportId).flatMap(p => plansOf(p.id).map(pl => ({ ...pl, provider: p })));
const sessionsOfPlan = planId => STATE.sessions.filter(s => s.plan_id === planId);
const completedSessionsOfPlan = planId => sessionsOfPlan(planId).filter(s => s.status === 'completed');
const paymentsOfPlan = planId => STATE.payments.filter(p => p.plan_id === planId);

function planRemaining(plan) {
  if (plan.mode !== 'package') return null;
  return Math.max(0, (plan.total_sessions || 0) - completedSessionsOfPlan(plan.id).length);
}
function planNextDue(plan) {
  if (plan.mode !== 'subscription') return null;
  const pays = paymentsOfPlan(plan.id);
  if (!pays.length) return null;
  return pays[0].covers_until || null;
}
function daysUntil(dateStr) {
  if (!dateStr) return null;
  return Math.ceil((new Date(dateStr) - new Date(todayISO())) / 86400000);
}

function sportMonthStats(sportId, ym /* 'YYYY-MM' */) {
  const sessions = STATE.sessions.filter(s => s.sport_id === sportId && s.session_date.slice(0, 7) === ym);
  const spend = sessions.filter(s => s.status !== 'refunded').reduce((a, s) => a + Number(s.amount || 0), 0)
    + STATE.payments.filter(p => plansForSport(sportId).some(pl => pl.id === p.plan_id) && p.paid_date.slice(0, 7) === ym)
        .reduce((a, p) => a + Number(p.amount || 0), 0);
  const hours = sessions.filter(s => s.status === 'completed').reduce((a, s) => a + Number(s.hours || 0), 0);
  return { spend, hours };
}
function sportAllTimeStats(sportId) {
  const sessions = STATE.sessions.filter(s => s.sport_id === sportId && s.status === 'completed');
  const hours = sessions.reduce((a, s) => a + Number(s.hours || 0), 0);
  let span = null;
  if (sessions.length) {
    const dates = sessions.map(s => s.session_date).sort();
    const first = new Date(dates[0]), last = new Date(dates[dates.length - 1]);
    const months = Math.max(1, Math.round((last - first) / (30.44 * 86400000)));
    span = months;
  }
  return { hours, span, count: sessions.length };
}

function sportReminders(sportId) {
  const out = [];
  for (const plan of plansForSport(sportId)) {
    if (plan.mode === 'subscription') {
      const due = planNextDue(plan);
      const d = daysUntil(due);
      if (due === null) out.push({ level: 'warn', text: `${plan.provider.name}：未有續費紀錄` });
      else if (d < 0) out.push({ level: 'danger', text: `${plan.provider.name}：已過期 ${-d} 日` });
      else if (d <= 7) out.push({ level: 'warn', text: `${plan.provider.name}：${d} 日後到期` });
    }
    if (plan.mode === 'package') {
      const rem = planRemaining(plan);
      if (rem !== null && rem <= 2 && rem > 0) out.push({ level: 'warn', text: `${plan.provider.name}：淨返 ${rem} 堂` });
      if (rem === 0) out.push({ level: 'danger', text: `${plan.provider.name}：堂數用晒` });
    }
  }
  return out;
}

// ---------------------------------------------------------------
// Render: shell
// ---------------------------------------------------------------
function render() {
  $app().innerHTML = SCREENS[route.screen](route.params);
  renderTabbar();
}
function renderTabbar() {
  document.querySelectorAll('.tab').forEach(t => {
    t.classList.toggle('active', t.dataset.screen === route.screen);
  });
}

// ---------------------------------------------------------------
// Screen: Dashboard
// ---------------------------------------------------------------
function screenDashboard() {
  const sports = activeSports();
  const ym = todayISO().slice(0, 7);
  const allReminders = sports.flatMap(s => sportReminders(s.id).map(r => ({ ...r, sport: s })));

  if (!sports.length) {
    return shell(`
      <div class="empty">
        <div class="big">🏸</div>
        <p>未有運動資料</p>
        <button class="btn btn-primary" onclick="go('manage')">去新增運動</button>
      </div>`);
  }

  const banner = allReminders.length ? `
    <div class="reminder-banner">
      ⏰ ${allReminders.map(r => `${r.sport.name} · ${r.text}`).join('　')}
    </div>` : '';

  const cards = sports.map(sport => {
    const { spend, hours } = sportMonthStats(sport.id, ym);
    const reminders = sportReminders(sport.id);
    const providers = providersOf(sport.id);
    const pkgPlan = plansForSport(sport.id).find(p => p.mode === 'package' && p.total_sessions);
    const tally = pkgPlan ? renderTally(pkgPlan, planRemaining(pkgPlan)) : '';
    return `
      <div class="sport-card" style="--accent:${sport.color}" onclick="go('sport', {id:'${sport.id}'})">
        ${reminders.length ? `<span class="badge due">提醒</span>` : ''}
        <div class="icon-wrap">${iconSvg(sport.icon)}</div>
        <h3>${sport.name}</h3>
        <div class="sub">${providers.map(p => p.name).join(' · ') || '未有教練'}</div>
        <div class="stat mono">${hours}<span style="font-size:12px;color:var(--text-dim)">hr</span></div>
        <div class="stat-label">本月鐘數 · ${fmt$(spend)}</div>
        ${tally}
      </div>`;
  }).join('');

  return shell(`
    ${banner}
    <div class="card-grid">${cards}</div>
  `);
}

function renderTally(plan, remaining) {
  const total = plan.total_sessions;
  const used = total - remaining;
  const dots = Array.from({ length: total }, (_, i) =>
    `<div class="dot ${i < used ? 'used' : ''}"></div>`).join('');
  return `<div class="tally">${dots}</div>`;
}

// ---------------------------------------------------------------
// Screen: Sport detail
// ---------------------------------------------------------------
function screenSport(params) {
  const sport = STATE.sports.find(s => s.id === params.id);
  if (!sport) return shell(`<div class="empty">搵唔到呢個運動</div>`);
  const plans = plansForSport(sport.id);
  const recent = STATE.sessions.filter(s => s.sport_id === sport.id).slice(0, 15);
  const all = sportAllTimeStats(sport.id);

  const planRows = plans.map(plan => {
    let stat = '';
    if (plan.mode === 'package') {
      const rem = planRemaining(plan);
      stat = `<div class="stat-label" style="margin-top:6px">${fmt$(plan.package_price)} / ${plan.total_sessions}堂</div>${renderTally(plan, rem)}`;
    } else if (plan.mode === 'subscription') {
      const due = planNextDue(plan);
      stat = `<div class="stat-label" style="margin-top:6px">${plan.period === 'semester' ? '每學期' : '每月'} ${fmt$(plan.monthly_price)}${due ? ` · 到期 ${due}` : ' · 未有續費紀錄'}</div>
        <button class="btn btn-ghost" style="margin-top:8px" onclick="go('renew',{planId:'${plan.id}'})">登記續費</button>`;
    } else {
      stat = `<div class="stat-label" style="margin-top:6px">單堂即場收費</div>`;
    }
    return `<div class="list-row" style="display:block">
      <div class="left"><span class="dot-chip" style="background:${sport.color}"></span><span class="name">${plan.provider.name} · ${plan.label}</span></div>
      ${stat}
    </div>`;
  }).join('');

  const sessionRows = recent.map(s => {
    const plan = STATE.plans.find(p => p.id === s.plan_id);
    const cls = s.status === 'refunded' ? 'refund' : s.status === 'cancelled' ? 'cancel' : '';
    return `<div class="list-row" onclick="go('sessionEdit',{id:'${s.id}'})">
      <div class="left">
        <span class="dot-chip" style="background:${sport.color}"></span>
        <div><div class="name">${s.session_date}${s.group_size ? ` · 1對${s.group_size}` : ''}</div>
        <div class="meta">${plan ? plan.provider.name : ''} · ${s.hours}hr ${s.status !== 'completed' ? `· ${s.status === 'refunded' ? '已退款' : '已取消'}` : ''}</div></div>
      </div>
      <div class="amount ${cls}">${fmt$(s.amount)}</div>
    </div>`;
  }).join('') || `<div class="empty">未有記錄</div>`;

  return shell(`
    <div class="topbar">
      <div><span class="eyebrow" onclick="go('dashboard')" style="cursor:pointer">← 返回</span><h1 style="margin-top:2px">${sport.name}</h1></div>
      <div class="icon-wrap" style="--accent:${sport.color}"><span style="color:${sport.color}">${iconSvg(sport.icon)}</span></div>
    </div>
    <div class="stat-row">
      <div class="stat-box"><div class="v">${all.hours}</div><div class="l">總鐘數</div></div>
      <div class="stat-box"><div class="v">${all.span || '–'}</div><div class="l">已學月數</div></div>
      <div class="stat-box"><div class="v">${all.count}</div><div class="l">總堂數</div></div>
    </div>
    <div class="section">
      <div class="section-head"><h2>收費方案</h2></div>
      ${planRows}
    </div>
    <div class="section">
      <div class="section-head"><h2>最近記錄</h2></div>
      ${sessionRows}
    </div>
    <button class="btn btn-primary" onclick="go('log',{sportId:'${sport.id}'})">＋ 記一堂</button>
  `);
}

// ---------------------------------------------------------------
// Screen: Log a session
// ---------------------------------------------------------------
function screenLog(params) {
  const sports = activeSports();
  const sportId = params.sportId || sports[0]?.id;
  const sport = STATE.sports.find(s => s.id === sportId);
  const plans = sport ? plansForSport(sport.id) : [];
  const planId = params.planId || plans[0]?.id;
  const plan = plans.find(p => p.id === planId);

  let priceControls = '';
  if (plan && plan.mode === 'per_session' && plan.price_matrix) {
    const opts = plan.price_matrix;
    priceControls = `
      <label>時長 / 人數</label>
      <div class="chip-row">
        ${opts.map((o, i) => `<div class="chip ${i === 0 ? 'active' : ''}" data-idx="${i}" onclick="selectMatrixOption(this,${JSON.stringify(o).replace(/"/g, '&quot;')})">${o.hours}hr · 1對${o.group_size}</div>`).join('')}
      </div>
      <div class="price-preview"><span>價錢</span><span class="val mono" id="priceVal">${fmt$(opts[0]?.price)}</span></div>`;
  } else if (plan) {
    priceControls = `<div class="price-preview"><span>金額</span><span class="val mono" id="priceVal">${plan.mode === 'package' ? '已包喺套餐' : fmt$(0)}</span></div>`;
  }

  return shell(`
    <div class="topbar"><h1>記一堂</h1></div>
    <div class="form-card">
      <label>日期</label>
      <input type="date" id="f-date" value="${todayISO()}">

      <label>運動</label>
      <select id="f-sport" onchange="go('log',{sportId:this.value})">
        ${sports.map(s => `<option value="${s.id}" ${s.id === sportId ? 'selected' : ''}>${s.name}</option>`).join('')}
      </select>

      <label>教練 / 方案</label>
      <select id="f-plan" onchange="go('log',{sportId:'${sportId}',planId:this.value})">
        ${plans.map(p => `<option value="${p.id}" ${p.id === planId ? 'selected' : ''}>${p.provider.name} · ${p.label}</option>`).join('')}
      </select>

      <div id="price-controls">${priceControls}</div>

      <label>備註 (可留空)</label>
      <input type="text" id="f-notes" placeholder="例如：補堂">

      <button class="btn btn-primary" onclick="saveSession('${planId || ''}','${sportId || ''}')">儲存</button>
    </div>
  `);
}

let currentMatrixSelection = null;
function selectMatrixOption(el, opt) {
  document.querySelectorAll('#price-controls .chip').forEach(c => c.classList.remove('active'));
  el.classList.add('active');
  currentMatrixSelection = opt;
  document.getElementById('priceVal').textContent = fmt$(opt.price);
}

async function saveSession(planId, sportId) {
  if (!planId || !sportId) { toast('請先喺 Manage 度加運動同教練'); return; }
  const plan = STATE.plans.find(p => p.id === planId);
  const date = document.getElementById('f-date').value || todayISO();
  const notes = document.getElementById('f-notes').value;
  let hours = plan.default_hours, group_size = null, amount = 0;
  if (plan.mode === 'per_session') {
    const sel = currentMatrixSelection || plan.price_matrix[0];
    hours = sel.hours; group_size = sel.group_size; amount = sel.price;
  }
  await dbInsert('sessions', {
    plan_id: planId, sport_id: sportId, session_date: date,
    hours, group_size, amount, status: 'completed', notes,
  });
  await loadAll();
  toast('已記錄 ✓');
  go('sport', { id: sportId });
}

// ---------------------------------------------------------------
// Screen: edit a session (cancel / refund)
// ---------------------------------------------------------------
function screenSessionEdit(params) {
  const s = STATE.sessions.find(x => x.id === params.id);
  if (!s) return shell(`<div class="empty">搵唔到記錄</div>`);
  const plan = STATE.plans.find(p => p.id === s.plan_id);
  const sport = STATE.sports.find(sp => sp.id === s.sport_id);
  return shell(`
    <div class="topbar"><span class="eyebrow" onclick="go('sport',{id:'${sport.id}'})" style="cursor:pointer">← 返回</span></div>
    <h1 style="margin-bottom:14px">${sport.name} · ${s.session_date}</h1>
    <div class="form-card">
      <div class="list-row" style="border:none;padding:0;margin:0">
        <div class="left"><div class="name">${plan ? plan.provider.name + ' · ' + plan.label : ''}</div></div>
        <div class="amount mono">${fmt$(s.amount)}</div>
      </div>
      <label>狀態</label>
      <div class="chip-row">
        <div class="chip ${s.status === 'completed' ? 'active' : ''}" onclick="setSessionStatus('${s.id}','completed','${sport.id}')">正常</div>
        <div class="chip ${s.status === 'cancelled' ? 'active' : ''}" onclick="setSessionStatus('${s.id}','cancelled','${sport.id}')">取消</div>
        <div class="chip ${s.status === 'refunded' ? 'active' : ''}" onclick="setSessionStatus('${s.id}','refunded','${sport.id}')">退款</div>
      </div>
      <button class="btn btn-danger" onclick="deleteSession('${s.id}','${sport.id}')">刪除呢條記錄</button>
    </div>
  `);
}
async function setSessionStatus(id, status, sportId) {
  await dbUpdate('sessions', id, { status });
  await loadAll();
  toast('已更新');
  go('sport', { id: sportId });
}
async function deleteSession(id, sportId) {
  if (!confirm('確定刪除呢條記錄？')) return;
  await dbDelete('sessions', id);
  await loadAll();
  toast('已刪除');
  go('sport', { id: sportId });
}

// ---------------------------------------------------------------
// Screen: log a subscription renewal payment
// ---------------------------------------------------------------
function screenRenew(params) {
  const plan = STATE.plans.find(p => p.id === params.planId);
  if (!plan) return shell(`<div class="empty">搵唔到方案</div>`);
  const months = plan.period === 'semester' ? 5 : 1;
  const defaultUntil = new Date(); defaultUntil.setMonth(defaultUntil.getMonth() + months);
  return shell(`
    <div class="topbar"><h1>登記續費</h1></div>
    <div class="form-card">
      <label>方案</label>
      <div class="list-row" style="border:none;padding:0;margin:0"><span class="name">${plan.label}</span></div>
      <label>交費日期</label>
      <input type="date" id="f-pdate" value="${todayISO()}">
      <label>金額</label>
      <input type="number" id="f-pamount" value="${plan.monthly_price || 0}">
      <label>俾到幾時 (下次要交)</label>
      <input type="date" id="f-puntil" value="${defaultUntil.toISOString().slice(0,10)}">
      <button class="btn btn-primary" onclick="savePayment('${plan.id}','${plan.provider_id}')">儲存</button>
    </div>
  `);
}
async function savePayment(planId, providerId) {
  const provider = STATE.providers.find(p => p.id === providerId);
  const plan = STATE.plans.find(p => p.id === planId);
  await dbInsert('payments', {
    plan_id: planId,
    paid_date: document.getElementById('f-pdate').value,
    amount: Number(document.getElementById('f-pamount').value || 0),
    covers_until: document.getElementById('f-puntil').value,
  });
  await loadAll();
  toast('續費已登記 ✓');
  const sport = STATE.sports.find(s => s.id === provider.sport_id);
  go('sport', { id: sport.id });
}

// ---------------------------------------------------------------
// Screen: Manage (sports / providers / plans CRUD)
// ---------------------------------------------------------------
function screenManage() {
  const sportRows = STATE.sports.map(sport => `
    <div class="list-row">
      <div class="left"><span class="dot-chip" style="background:${sport.color}"></span>
        <div><div class="name">${sport.name}${sport.archived ? ' (已封存)' : ''}</div>
        <div class="meta">${providersOf(sport.id).length} 個教練/機構</div></div>
      </div>
      <div class="btn-row" style="gap:6px">
        <button class="btn btn-ghost" style="margin:0;padding:6px 10px;font-size:11px" onclick="go('manageProvider',{sportId:'${sport.id}'})">教練</button>
        <button class="btn btn-ghost" style="margin:0;padding:6px 10px;font-size:11px" onclick="archiveSport('${sport.id}',${!sport.archived})">${sport.archived ? '恢復' : '封存'}</button>
      </div>
    </div>`).join('');

  return shell(`
    <div class="topbar"><h1>管理</h1></div>
    <div class="section">
      <div class="section-head"><h2>運動</h2><span class="link" onclick="go('sportForm')">＋ 新增運動</span></div>
      ${sportRows || `<div class="empty">未有運動</div>`}
    </div>
  `);
}

function screenSportForm() {
  const presetColors = ['#C9D94A', '#D9752B', '#33C7C0', '#3E9AE0', '#E8A33D', '#E15A4D'];
  const iconKeys = Object.keys(ICONS);
  return shell(`
    <div class="topbar"><span class="eyebrow" onclick="go('manage')" style="cursor:pointer">← 返回</span></div>
    <h1 style="margin-bottom:14px">新增運動</h1>
    <div class="form-card">
      <label>名稱</label>
      <input type="text" id="f-name" placeholder="例如：Dodgebee">
      <label>圖示</label>
      <div class="chip-row" id="icon-picker">
        ${iconKeys.map((k, i) => `<div class="chip ${i === 0 ? 'active' : ''}" data-icon="${k}" onclick="pickChip(this,'icon-picker')" style="padding:9px">${iconSvg(k).replace('<svg', '<svg style="width:16px;height:16px;vertical-align:middle;stroke:currentColor"')}</div>`).join('')}
      </div>
      <label>顏色</label>
      <div class="chip-row" id="color-picker">
        ${presetColors.map((c, i) => `<div class="chip ${i === 0 ? 'active' : ''}" data-color="${c}" onclick="pickChip(this,'color-picker')" style="width:28px;height:28px;padding:0;border-radius:50%;background:${c};border-color:${c}"></div>`).join('')}
      </div>
      <button class="btn btn-primary" onclick="saveSport()">儲存</button>
    </div>
  `);
}
function pickChip(el, groupId) {
  document.querySelectorAll(`#${groupId} .chip`).forEach(c => c.classList.remove('active'));
  el.classList.add('active');
}
async function saveSport() {
  const name = document.getElementById('f-name').value.trim();
  if (!name) { toast('請輸入名稱'); return; }
  const icon = document.querySelector('#icon-picker .chip.active')?.dataset.icon || 'circle';
  const color = document.querySelector('#color-picker .chip.active')?.dataset.color || '#C9D94A';
  await dbInsert('sports', { name, icon, color, sort_order: STATE.sports.length });
  await loadAll();
  toast('已新增 ✓');
  go('manage');
}
async function archiveSport(id, archived) {
  await dbUpdate('sports', id, { archived });
  await loadAll();
  go('manage');
}

function screenManageProvider(params) {
  const sport = STATE.sports.find(s => s.id === params.sportId);
  const providers = STATE.providers.filter(p => p.sport_id === sport.id);
  const rows = providers.map(pr => `
    <div class="list-row">
      <div class="left"><div><div class="name">${pr.name}${pr.active ? '' : ' (已停用)'}</div>
      <div class="meta">${plansOf(pr.id).length} 個收費方案</div></div></div>
      <div class="btn-row" style="gap:6px">
        <button class="btn btn-ghost" style="margin:0;padding:6px 10px;font-size:11px" onclick="go('planForm',{providerId:'${pr.id}'})">方案</button>
        <button class="btn btn-ghost" style="margin:0;padding:6px 10px;font-size:11px" onclick="toggleProvider('${pr.id}',${!pr.active},'${sport.id}')">${pr.active ? '停用' : '恢復'}</button>
      </div>
    </div>`).join('');
  return shell(`
    <div class="topbar"><span class="eyebrow" onclick="go('manage')" style="cursor:pointer">← 返回</span></div>
    <h1 style="margin-bottom:14px">${sport.name} · 教練/機構</h1>
    <div class="form-card" style="margin-bottom:16px">
      <label>新增教練 / 機構</label>
      <input type="text" id="f-pname" placeholder="例如：轉咗嘅新教練">
      <button class="btn btn-primary" onclick="saveProvider('${sport.id}')">新增</button>
    </div>
    ${rows || `<div class="empty">未有教練</div>`}
  `);
}
async function saveProvider(sportId) {
  const name = document.getElementById('f-pname').value.trim();
  if (!name) { toast('請輸入名稱'); return; }
  await dbInsert('providers', { sport_id: sportId, name, active: true });
  await loadAll();
  toast('已新增 ✓');
  go('manageProvider', { sportId });
}
async function toggleProvider(id, active, sportId) {
  await dbUpdate('providers', id, { active });
  await loadAll();
  go('manageProvider', { sportId });
}

function screenPlanForm(params) {
  const provider = STATE.providers.find(p => p.id === params.providerId);
  const plans = plansOf(provider.id);
  const rows = plans.map(pl => `
    <div class="list-row">
      <div class="left"><div class="name">${pl.label}</div></div>
      <button class="btn btn-ghost" style="margin:0;padding:6px 10px;font-size:11px" onclick="deletePlan('${pl.id}','${provider.id}')">刪除</button>
    </div>`).join('');
  return shell(`
    <div class="topbar"><span class="eyebrow" onclick="go('manageProvider',{sportId:'${provider.sport_id}'})" style="cursor:pointer">← 返回</span></div>
    <h1 style="margin-bottom:14px">${provider.name} · 收費方案</h1>
    ${rows}
    <div class="form-card" style="margin-top:14px">
      <label>方案名稱</label>
      <input type="text" id="pf-label" placeholder="例如：1對1 單堂">
      <label>類型</label>
      <div class="chip-row" id="mode-picker">
        <div class="chip active" data-mode="per_session" onclick="pickModeChip(this)">單堂即場</div>
        <div class="chip" data-mode="package" onclick="pickModeChip(this)">儲值包堂</div>
        <div class="chip" data-mode="subscription" onclick="pickModeChip(this)">月費/期費</div>
      </div>
      <div id="mode-fields">${planModeFields('per_session')}</div>
      <button class="btn btn-primary" onclick="savePlan('${provider.id}')">儲存方案</button>
    </div>
  `);
}
function planModeFields(mode) {
  if (mode === 'package') return `
    <label>總堂數</label><input type="number" id="pf-total">
    <label>套餐總價</label><input type="number" id="pf-price">
    <label>每堂時長 (小時)</label><input type="number" id="pf-hours" value="1" step="0.5">`;
  if (mode === 'subscription') return `
    <label>週期</label>
    <div class="chip-row" id="period-picker">
      <div class="chip active" data-period="monthly" onclick="pickChip(this,'period-picker')">每月</div>
      <div class="chip" data-period="semester" onclick="pickChip(this,'period-picker')">每學期</div>
    </div>
    <label>金額</label><input type="number" id="pf-mprice">
    <label>每次時長 (小時)</label><input type="number" id="pf-hours" value="1" step="0.5">`;
  return `
    <label>時長 / 人數 (可加多個組合)</label>
    <div id="matrix-rows">${matrixRow(0)}</div>
    <span class="link" style="display:inline-block;margin-top:8px" onclick="addMatrixRow()">＋ 加多個組合</span>`;
}
let matrixCount = 1;
function matrixRow(i) {
  return `<div class="btn-row" style="gap:6px;margin-top:${i ? '8px' : '0'}">
    <input type="number" placeholder="小時" id="mx-hours-${i}" value="1" step="0.5">
    <input type="number" placeholder="人數" id="mx-group-${i}" value="1">
    <input type="number" placeholder="價錢" id="mx-price-${i}">
  </div>`;
}
function addMatrixRow() {
  document.getElementById('matrix-rows').insertAdjacentHTML('beforeend', matrixRow(matrixCount));
  matrixCount++;
}
function pickModeChip(el) {
  pickChip(el, 'mode-picker');
  matrixCount = 1;
  document.getElementById('mode-fields').innerHTML = planModeFields(el.dataset.mode);
}
async function savePlan(providerId) {
  const label = document.getElementById('pf-label').value.trim();
  if (!label) { toast('請輸入方案名稱'); return; }
  const mode = document.querySelector('#mode-picker .chip.active').dataset.mode;
  const provider = STATE.providers.find(p => p.id === providerId);
  const sportId = provider.sport_id;
  let payload = { provider_id: providerId, label, mode, active: true };
  if (mode === 'package') {
    payload.total_sessions = Number(document.getElementById('pf-total').value || 0);
    payload.package_price = Number(document.getElementById('pf-price').value || 0);
    payload.default_hours = Number(document.getElementById('pf-hours').value || 1);
  } else if (mode === 'subscription') {
    payload.period = document.querySelector('#period-picker .chip.active').dataset.period;
    payload.monthly_price = Number(document.getElementById('pf-mprice').value || 0);
    payload.default_hours = Number(document.getElementById('pf-hours').value || 1);
  } else {
    const matrix = [];
    for (let i = 0; i < matrixCount; i++) {
      const h = document.getElementById(`mx-hours-${i}`);
      if (!h) continue;
      matrix.push({
        hours: Number(h.value || 1),
        group_size: Number(document.getElementById(`mx-group-${i}`).value || 1),
        price: Number(document.getElementById(`mx-price-${i}`).value || 0),
      });
    }
    payload.price_matrix = matrix;
    payload.default_hours = matrix[0]?.hours || 1;
  }
  await dbInsert('plans', payload);
  await loadAll();
  toast('已新增方案 ✓');
  go('planForm', { providerId });
}
async function deletePlan(id, providerId) {
  if (!confirm('刪除呢個方案？相關記錄都會一併刪除。')) return;
  await dbDelete('plans', id);
  await loadAll();
  toast('已刪除');
  go('planForm', { providerId });
}

// ---------------------------------------------------------------
// Screen: Reports
// ---------------------------------------------------------------
function screenReports() {
  const now = new Date();
  const ym = now.toISOString().slice(0, 7);
  const sports = activeSports();
  const monthTotal = sports.reduce((a, s) => a + sportMonthStats(s.id, ym).spend, 0);

  const monthRows = sports.map(s => {
    const { spend, hours } = sportMonthStats(s.id, ym);
    return `<div class="list-row">
      <div class="left"><span class="dot-chip" style="background:${s.color}"></span><span class="name">${s.name}</span></div>
      <div style="text-align:right"><div class="amount mono">${fmt$(spend)}</div><div class="meta">${hours}hr</div></div>
    </div>`;
  }).join('');

  const allTimeRows = sports.map(s => {
    const a = sportAllTimeStats(s.id);
    return `<div class="list-row">
      <div class="left"><span class="dot-chip" style="background:${s.color}"></span><span class="name">${s.name}</span></div>
      <div style="text-align:right"><div class="amount mono">${a.hours}hr</div><div class="meta">${a.span ? a.span + ' 個月' : '–'} · ${a.count} 堂</div></div>
    </div>`;
  }).join('');

  return shell(`
    <div class="topbar"><h1>報表</h1></div>
    <div class="section">
      <div class="section-head"><h2>本月支出 (${ym})</h2><span class="link">總計 ${fmt$(monthTotal)}</span></div>
      ${monthRows || `<div class="empty">未有記錄</div>`}
    </div>
    <div class="section">
      <div class="section-head"><h2>累積時數 / 學習月數</h2></div>
      ${allTimeRows || `<div class="empty">未有記錄</div>`}
    </div>
  `);
}

// ---------------------------------------------------------------
// Shell / layout
// ---------------------------------------------------------------
function shell(inner) {
  if (route.screen === 'dashboard') {
    return `
      <div class="topbar">
        <div>
          <span class="eyebrow"><span class="sync-dot ${usingSupabase ? 'on' : 'off'}"></span>${usingSupabase ? '已同步' : '本機模式'}</span>
          <h1 style="margin-top:2px">兒子運動記錄</h1>
        </div>
      </div>
      ${inner}`;
  }
  return inner;
}

const SCREENS = {
  dashboard: screenDashboard,
  sport: screenSport,
  log: screenLog,
  sessionEdit: screenSessionEdit,
  renew: screenRenew,
  manage: screenManage,
  sportForm: screenSportForm,
  manageProvider: screenManageProvider,
  planForm: screenPlanForm,
  reports: screenReports,
};

// ---------------------------------------------------------------
// Boot
// ---------------------------------------------------------------
async function boot() {
  initDb();
  await loadAll();
  render();
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('service-worker.js').catch(() => {});
  }
}
document.addEventListener('DOMContentLoaded', boot);
