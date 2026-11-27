'use strict';

/* ============================================================
   AutoControl — dados, estado e utilidades
   ============================================================ */
const STORAGE_KEY = 'autocontrol.v2';
const DAY_MS = 86400000;
const TYPES = {
  oleo:       { label: 'Troca de óleo',   icon: 'droplet',   tint: '#3b78d6', bg: '#edf4ff' },
  pneus:      { label: 'Troca de pneus',  icon: 'disc',      tint: '#7659cf', bg: '#f2eeff' },
  freios:     { label: 'Freios',          icon: 'shield',    tint: '#d95d53', bg: '#fff0ee' },
  bateria:    { label: 'Bateria',         icon: 'battery',   tint: '#b27812', bg: '#fff8e8' },
  revisao:    { label: 'Revisão geral',   icon: 'clipboard', tint: '#19856b', bg: '#eaf8f3' },
  suspensao:  { label: 'Suspensão',       icon: 'activity',  tint: '#6373b9', bg: '#f0f2ff' },
  motor:      { label: 'Motor',           icon: 'cog',       tint: '#925f45', bg: '#fbf1eb' },
  outros:     { label: 'Outros',          icon: 'wrench',    tint: '#64778c', bg: '#f1f5f9' }
};
const VEHICLE_COLORS = {
  'Branco': '#e7edf3', 'Prata': '#c3cfdb', 'Cinza grafite': '#7f8c99',
  'Preto': '#344456', 'Azul': '#5e8fc6', 'Vermelho': '#c86259',
  'Verde': '#5b927b', 'Bege': '#c8b69d', 'Amarelo': '#d8b84c', 'Laranja': '#d68a4d'
};
const CHART_COLORS = ['#3973e6', '#17a67b', '#7c5ce7', '#e6a23c', '#d96157', '#4aa1bc', '#9c7b64'];

function currency(value, decimals = 2) {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency', currency: 'BRL',
    minimumFractionDigits: decimals, maximumFractionDigits: decimals
  }).format(Number(value || 0));
}
function money(value) { return currency(value, 2); }
function money0(value) { return currency(value, 0); }
function compactMoney(value) {
  const n = Number(value || 0);
  if (n >= 1000000) return 'R$ ' + (n / 1000000).toFixed(1).replace('.', ',') + ' mi';
  if (n >= 1000) return 'R$ ' + (n / 1000).toFixed(n % 1000 === 0 ? 0 : 1).replace('.', ',') + ' mil';
  return 'R$ ' + Math.round(n);
}
function number(value) { return new Intl.NumberFormat('pt-BR').format(Number(value || 0)); }
function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function normalize(value) {
  return String(value || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
}
function icon(name, cls = '') {
  return `<svg class="icon ${cls}" aria-hidden="true"><use href="#i-${name}"></use></svg>`;
}
function $one(selector, root = document) { return root.querySelector(selector); }
function $all(selector, root = document) { return [...root.querySelectorAll(selector)]; }
function toISODate(date) {
  const d = new Date(date);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
function dateFromISO(iso) {
  if (!iso) return null;
  const d = new Date(iso + 'T12:00:00');
  return Number.isNaN(d.getTime()) ? null : d;
}
function offsetDate(days) {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + Number(days || 0));
  return toISODate(d);
}
function todayISO() { return offsetDate(0); }
function daysUntil(iso) {
  if (!iso) return null;
  const target = dateFromISO(iso);
  if (!target) return null;
  const now = new Date();
  now.setHours(12, 0, 0, 0);
  return Math.round((target.getTime() - now.getTime()) / DAY_MS);
}
function formatDate(iso, options = {}) {
  const date = dateFromISO(iso);
  if (!date) return '—';
  return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', year: 'numeric', ...options })
    .format(date).replace(/\./g, '').replace(/\bde\b/gi, '').replace(/\s+/g, ' ').trim();
}
function formatDayMonth(iso) {
  const date = dateFromISO(iso);
  if (!date) return { day: '--', month: '---', full: '—' };
  return {
    day: String(date.getDate()).padStart(2, '0'),
    month: new Intl.DateTimeFormat('pt-BR', { month: 'short' }).format(date).replace('.', '').slice(0, 3).toUpperCase(),
    full: formatDate(iso)
  };
}
function monthLabel(date) {
  return new Intl.DateTimeFormat('pt-BR', { month: 'short' }).format(date).replace('.', '').replace(/^./, c => c.toUpperCase());
}
function capitalize(value) { return String(value || '').replace(/^./, c => c.toUpperCase()); }
function relativeDue(iso) {
  const days = daysUntil(iso);
  if (days === null) return { text: 'Sem data', cls: '' };
  if (days < 0) return { text: days === -1 ? 'Vencida ontem' : `Atrasada há ${Math.abs(days)} dias`, cls: 'due' };
  if (days === 0) return { text: 'É hoje', cls: 'soon' };
  if (days === 1) return { text: 'Amanhã', cls: 'soon' };
  if (days <= 30) return { text: `Em ${days} dias`, cls: 'soon' };
  return { text: formatDate(iso, { year: undefined }), cls: '' };
}
function initials(name) {
  return String(name || 'AutoControl').trim().split(/\s+/).slice(0, 2).map(p => p[0]).join('').toUpperCase();
}
function uid(prefix = 'id') {
  return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}
function typeMeta(type) { return TYPES[type] || TYPES.outros; }
function colorHex(colorName) {
  if (VEHICLE_COLORS[colorName]) return VEHICLE_COLORS[colorName];
  const found = Object.keys(VEHICLE_COLORS).find(k => normalize(colorName).includes(normalize(k)));
  return found ? VEHICLE_COLORS[found] : '#a9bcca';
}
function lighten(hex, amount = 0.82) {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const mix = c => Math.round(c + (255 - c) * amount);
  return `rgb(${mix(r)}, ${mix(g)}, ${mix(b)})`;
}

/* ============================================================
   Estado inicial (sem dados fictícios)
   ============================================================ */
function createInitialState() {
  return {
    version: 2,
    profile: { name: 'Meu perfil', role: 'Conta local', email: '' },
    vehicles: [],
    maintenances: []
  };
}

function loadState() {
  try {
    // Remove os dados de demonstração da versão anterior.
    localStorage.removeItem('autocontrol.v1');
  } catch (error) { /* armazenamento indisponível */ }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.vehicles) && Array.isArray(parsed.maintenances)) {
        if (!parsed.profile || !parsed.profile.name) {
          parsed.profile = { ...(parsed.profile || {}), name: 'Meu perfil', role: 'Conta local', email: parsed.profile?.email || '' };
        }
        return parsed;
      }
    }
  } catch (error) {
    console.warn('AutoControl: não foi possível ler os dados salvos.', error);
  }
  const initial = createInitialState();
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(initial)); } catch (error) { console.warn(error); }
  return initial;
}

let state = loadState();
const ui = {
  historyQuery: '', historyVehicle: 'all', historyType: 'all', historyPeriod: 'all', historyPage: 1,
  vehicleQuery: '', vehicleStatus: 'all', vehicleSort: 'recent', maintenanceQuery: '', chartPeriod: 6, reportPeriod: 6
};
let currentView = 'dashboard';
let notificationOpen = false;
let pendingConfirmation = null;
const VIEW_TITLES = { dashboard: 'Visão geral', veiculos: 'Meus veículos', manutencoes: 'Manutenções', historico: 'Histórico', relatorios: 'Relatórios' };

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch (error) {
    console.warn(error);
    showToast('Não foi possível salvar', 'O armazenamento do navegador pode estar cheio.', 'error');
    return false;
  }
}
function getVehicle(id) { return state.vehicles.find(v => v.id === id) || null; }
function getMaintenance(id) { return state.maintenances.find(m => m.id === id) || null; }
function maintenancesOf(vehicleId) {
  return state.maintenances.filter(m => m.vehicleId === vehicleId).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
}
function latestMaintenanceOf(vehicleId) { return maintenancesOf(vehicleId)[0] || null; }
function totalMaintenanceCost(records = state.maintenances) {
  return records.reduce((sum, m) => sum + (Number(m.cost) || 0), 0);
}
function monthKey(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return '';
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}
function getMonthlyTotals(months = 6) {
  const result = [];
  const base = new Date();
  base.setDate(1);
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(base.getFullYear(), base.getMonth() - i, 1);
    const key = monthKey(d);
    const total = state.maintenances
      .filter(m => m.date && m.date.slice(0, 7) === key)
      .reduce((sum, m) => sum + (Number(m.cost) || 0), 0);
    result.push({ date: d, key, label: monthLabel(d), total });
  }
  return result;
}
function currentMonthCost() {
  const key = todayISO().slice(0, 7);
  return state.maintenances.filter(m => m.date && m.date.slice(0, 7) === key).reduce((s, m) => s + (Number(m.cost) || 0), 0);
}
function inPeriod(record, period) {
  if (!period || period === 'all') return true;
  const days = daysUntil(record.date);
  if (period === '30') return days !== null && days >= -30;
  if (period === '90') return days !== null && days >= -90;
  if (period === 'year') return record.date && record.date.slice(0, 4) === String(new Date().getFullYear());
  return true;
}
function getSchedules() {
  const byVehicle = {};
  state.maintenances.forEach(record => {
    if (!record.nextReview || !record.vehicleId) return;
    const existing = byVehicle[record.vehicleId];
    if (!existing || String(record.date).localeCompare(String(existing.date)) > 0) byVehicle[record.vehicleId] = record;
  });
  return Object.values(byVehicle)
    .map(record => {
      const vehicle = getVehicle(record.vehicleId);
      if (!vehicle) return null;
      const days = daysUntil(record.nextReview);
      return { record, vehicle, days, status: days < 0 ? 'late' : days <= 30 ? 'soon' : 'ok' };
    })
    .filter(Boolean)
    .sort((a, b) => String(a.record.nextReview).localeCompare(String(b.record.nextReview)));
}
function getDocs(vehicle) {
  return [
    { key: 'insurance', label: 'Seguro', date: vehicle.insuranceDue, icon: 'shield' },
    { key: 'licensing', label: 'Licenciamento', date: vehicle.licensingDue, icon: 'file' }
  ].filter(d => d.date);
}
function getAllAlerts() {
  const alerts = [];
  getSchedules().forEach(item => {
    if (Number.isNaN(item.days) || item.days > 30) return;
    alerts.push({
      id: item.record.id + '-review', kind: 'maintenance', vehicleId: item.vehicle.id, idRecord: item.record.id,
      severity: item.days < 0 ? 'danger' : 'warning',
      title: item.days < 0 ? `Revisão atrasada · ${item.vehicle.name}` : `Revisão próxima · ${item.vehicle.name}`,
      detail: `${typeMeta(item.record.type).label} · ${item.days < 0 ? `atrasada há ${Math.abs(item.days)} dias` : relativeDue(item.record.nextReview).text.toLowerCase()}`,
      days: item.days, date: item.record.nextReview
    });
  });
  state.vehicles.forEach(vehicle => {
    getDocs(vehicle).forEach(doc => {
      const days = daysUntil(doc.date);
      if (days === null || Number.isNaN(days) || days > 30) return;
      alerts.push({
        id: vehicle.id + '-' + doc.key, kind: 'document', vehicleId: vehicle.id, docKey: doc.key,
        severity: days < 0 ? 'danger' : 'warning',
        title: days < 0 ? `${doc.label} vencido · ${vehicle.name}` : `${doc.label} a vencer · ${vehicle.name}`,
        detail: days < 0 ? `Venceu em ${formatDate(doc.date)}` : `${relativeDue(doc.date).text} · ${formatDate(doc.date)}`,
        days, date: doc.date
      });
    });
  });
  return alerts.sort((a, b) => a.days - b.days);
}
function overdueSchedules() { return getSchedules().filter(s => s.days < 0); }
function vehicleStatus(vehicle) {
  const schedule = getSchedules().find(s => s.vehicle.id === vehicle.id);
  if (schedule && schedule.days < 0) return { label: 'Revisão atrasada', cls: 'pill--danger', tone: 'late' };
  const docs = getDocs(vehicle);
  if (docs.some(d => daysUntil(d.date) < 0)) return { label: 'Documento vencido', cls: 'pill--danger', tone: 'late' };
  if (schedule && schedule.days <= 30) return { label: 'Revisão próxima', cls: 'pill--warning', tone: 'soon' };
  if (docs.some(d => daysUntil(d.date) <= 30)) return { label: 'Documento próximo', cls: 'pill--warning', tone: 'soon' };
  return { label: 'Em dia', cls: 'pill--success', tone: 'ok' };
}
function fleetHealth() {
  if (!state.vehicles.length) return 0;
  const overdue = overdueSchedules().length;
  const soonDocs = state.vehicles.flatMap(getDocs).filter(d => { const n = daysUntil(d.date); return n >= 0 && n <= 30; }).length;
  const soonSchedules = getSchedules().filter(s => s.days >= 0 && s.days <= 30).length;
  return Math.max(52, Math.min(100, 100 - overdue * 15 - soonDocs * 5 - soonSchedules * 4));
}
function topWorkshop() {
  const counts = {};
  state.maintenances.forEach(m => { if (m.shop) counts[m.shop] = (counts[m.shop] || 0) + 1; });
  return Object.entries(counts).sort((a, b) => b[1] - a[1])[0] || ['—', 0];
}
function typeBreakdown() {
  const costs = {};
  Object.keys(TYPES).forEach(k => costs[k] = 0);
  state.maintenances.forEach(m => { costs[m.type] = (costs[m.type] || 0) + (Number(m.cost) || 0); });
  return Object.entries(costs).map(([type, cost]) => ({ type, cost, ...typeMeta(type) })).filter(item => item.cost > 0).sort((a, b) => b.cost - a.cost);
}
function vehicleBreakdown() {
  return state.vehicles.map((vehicle, index) => {
    const records = maintenancesOf(vehicle.id);
    return {
      vehicle, records, total: totalMaintenanceCost(records),
      color: CHART_COLORS[index % CHART_COLORS.length],
      last: records[0] || null,
      schedule: getSchedules().find(s => s.vehicle.id === vehicle.id) || null
    };
  }).sort((a, b) => b.total - a.total);
}
function latestRecords(limit = 5) {
  return [...state.maintenances].sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, limit);
}
function plate(vehicle) { return escapeHTML((vehicle.plate || '—').toUpperCase()); }
function vehicleDisplay(vehicle) { return escapeHTML(`${vehicle.brand} ${vehicle.model}`); }

/* ============================================================
   Arte do veículo e gráficos
   ============================================================ */
function carArt(vehicle, className = 'car-art') {
  const color = colorHex(vehicle?.color);
  const darker = colorHex(vehicle?.color) === '#e7edf3' ? '#cbd6e2' : color;
  return `<svg class="${className}" viewBox="0 0 280 112" role="img" aria-label="${escapeHTML(vehicle?.name || 'Veículo')}">
    <ellipse cx="140" cy="97" rx="107" ry="8" fill="#19304a" opacity=".12"/>
    <path d="M21 76c0-10 8-16 21-19l26-19c8-6 18-9 29-9h51c14 0 26 5 36 16l17 19 25 5c11 2 17 8 17 17v6c0 3-2 5-5 5h-18" fill="${darker}" stroke="#7e8f9f" stroke-opacity=".35" stroke-width="1.3"/>
    <path d="M67 57 92 35c6-5 13-7 21-7h30l2 29H67Z" fill="#d8e7f2" opacity=".9"/>
    <path d="M151 28h22c10 0 18 4 25 12l11 17h-58V28Z" fill="#c9dcec" opacity=".9"/>
    <path d="M177 31v24M151 32v23M95 39l-18 18" fill="none" stroke="#9db5c8" stroke-width="1.2" opacity=".65"/>
    <path d="M49 66h42M157 66h63" stroke="#f9fcff" stroke-width="1.6" stroke-linecap="round" opacity=".7"/>
    <path d="M211 55h9v8h-10" fill="#e5f5e5" stroke="#7b9380" stroke-width="1" opacity=".9"/>
    <path d="M23 72h32" stroke="#d8c275" stroke-width="3" stroke-linecap="round" opacity=".8"/>
    <path d="M222 72h19" stroke="#ce7168" stroke-width="3" stroke-linecap="round" opacity=".8"/>
    <path d="M91 76h75" stroke="#a5b3c0" stroke-width="1.5" stroke-linecap="round" opacity=".55"/>
    <circle cx="84" cy="79" r="18" fill="#26394b"/>
    <circle cx="84" cy="79" r="11" fill="#b9c8d4"/>
    <circle cx="84" cy="79" r="4.5" fill="#5a7083"/>
    <circle cx="197" cy="79" r="18" fill="#26394b"/>
    <circle cx="197" cy="79" r="11" fill="#b9c8d4"/>
    <circle cx="197" cy="79" r="4.5" fill="#5a7083"/>
    <path d="M102 24h42" stroke="#f4f9fd" stroke-width="2" stroke-linecap="round" opacity=".65"/>
    <path d="M48 60c-3 2-5 5-6 9" stroke="#f6fbff" stroke-width="1.7" stroke-linecap="round" opacity=".65"/>
  </svg>`;
}

function smoothPath(points) {
  if (!points.length) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] || points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] || p2;
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
  }
  return d;
}
function niceStep(value) {
  const raw = Math.max(value, 250);
  const candidates = [100, 200, 250, 400, 500, 750, 1000, 1250, 1500, 2000, 2500, 3000, 4000, 5000, 7500, 10000];
  return candidates.find(c => c >= raw) || Math.ceil(raw / 10000) * 10000;
}
function expenseChartSVG(months = 6) {
  const series = getMonthlyTotals(months);
  const W = 760, H = 252, left = 45, right = 17, top = 26, bottom = 34;
  const plotW = W - left - right;
  const plotH = H - top - bottom;
  const maxRaw = Math.max(...series.map(s => s.total), 1000);
  const step = niceStep(maxRaw / 4);
  const max = step * 4;
  const points = series.map((item, index) => ({
    ...item,
    x: left + (series.length === 1 ? plotW / 2 : (index * plotW) / (series.length - 1)),
    y: top + plotH - (item.total / max) * plotH
  }));
  const line = smoothPath(points);
  const last = points[points.length - 1];
  const area = `${line} L ${last.x.toFixed(2)} ${top + plotH} L ${points[0].x.toFixed(2)} ${top + plotH} Z`;
  const grid = [0, 1, 2, 3, 4].map(i => {
    const y = top + (i * plotH) / 4;
    const value = max - i * step;
    return `<line class="gridline" x1="${left}" y1="${y}" x2="${W - right}" y2="${y}" ${i === 4 ? 'stroke="#e5ebf2"' : ''}/>
      <text class="axis-label" x="${left - 9}" y="${y + 3}" text-anchor="end" fill="#98a6b7">${value === 0 ? 'R$ 0' : compactMoney(value)}</text>`;
  }).join('');
  const labels = points.map((p, i) => `<text class="month-label ${i === points.length - 1 ? 'current' : ''}" x="${p.x}" y="${H - 10}" text-anchor="middle">${p.label}</text>`).join('');
  const dots = points.map((p, i) => i === points.length - 1 ? `
    <circle cx="${p.x}" cy="${p.y}" r="4.3" class="last-point"><title>${p.label}: ${money(p.total)}</title></circle>
    <g transform="translate(${Math.min(Math.max(p.x - 36, left), W - right - 72)}, ${Math.max(p.y - 30, 4)})">
      <rect width="72" height="20" rx="6" fill="#163455"/>
      <text x="36" y="13" text-anchor="middle" font-size="8" font-weight="700" fill="#fff">${compactMoney(p.total)}</text>
    </g>` : `<circle cx="${p.x}" cy="${p.y}" r="3.5" class="point"><title>${p.label}: ${money(p.total)}</title></circle>`).join('');
  return `<svg class="expense-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Gráfico de gastos mensais">
    <defs>
      <linearGradient id="expenseFill" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#3b78e7" stop-opacity=".22"/>
        <stop offset="100%" stop-color="#3b78e7" stop-opacity=".015"/>
      </linearGradient>
    </defs>
    ${grid}
    <path d="${area}" fill="url(#expenseFill)"/>
    <path d="${line}" fill="none" stroke="#3472e5" stroke-width="2.5" stroke-linecap="round"/>
    ${dots}
    ${labels}
  </svg>`;
}
function donutBackground(items, total) {
  if (!items.length || !total) return 'conic-gradient(#edf2f7 0 100%)';
  let cursor = 0;
  const segments = items.map(item => {
    const start = cursor;
    cursor += (item.value / total) * 100;
    return `${item.color} ${start.toFixed(1)}% ${Math.max(cursor, start).toFixed(1)}%`;
  });
  return `conic-gradient(${segments.join(', ')})`;
}

/* ============================================================
   Interface, navegação e feedback
   ============================================================ */
function syncIdentity() {
  const name = state.profile?.name || 'Meu perfil';
  const ini = initials(name);
  ['sidebarName', 'topName'].forEach(id => { const el = document.getElementById(id); if (el) el.textContent = name; });
  ['sidebarAvatar', 'topAvatar'].forEach(id => { const el = document.getElementById(id); if (el) el.textContent = ini; });
  const profileButton = document.getElementById('profileBtn');
  if (profileButton) profileButton.setAttribute('aria-label', `Perfil de ${name}`);
}
function updateNotificationBadge() {
  const alerts = getAllAlerts();
  const badge = document.getElementById('bellCount');
  const nav = document.getElementById('navAlerts');
  if (badge) {
    badge.textContent = alerts.length > 9 ? '9+' : String(alerts.length);
    badge.style.display = alerts.length ? 'grid' : 'none';
  }
  if (nav) {
    nav.textContent = String(alerts.length);
    nav.style.display = alerts.length ? 'inline-flex' : 'none';
  }
}
function showToast(title, message = '', tone = 'success') {
  const root = document.getElementById('toastRoot');
  if (!root) return;
  const toast = document.createElement('div');
  toast.className = `toast ${tone === 'error' ? 'error' : ''}`;
  toast.setAttribute('role', 'status');
  toast.innerHTML = `<span class="toast-icon">${icon(tone === 'error' ? 'alert' : 'check-circle')}</span>
    <div class="toast-copy"><strong>${escapeHTML(title)}</strong>${message ? `<span>${escapeHTML(message)}</span>` : ''}</div>
    <button class="toast-close" type="button" aria-label="Fechar aviso">${icon('x')}</button>`;
  root.appendChild(toast);
  const remove = () => { toast.style.opacity = '0'; toast.style.transform = 'translateY(5px)'; setTimeout(() => toast.remove(), 180); };
  toast.querySelector('.toast-close').addEventListener('click', remove);
  setTimeout(remove, 4200);
}
function setView(view, options = {}) {
  if (!VIEW_TITLES[view]) view = 'dashboard';
  currentView = view;
  document.getElementById('breadcrumbCurrent').textContent = VIEW_TITLES[view];
  $all('.nav-item').forEach(item => item.classList.toggle('active', item.dataset.view === view));
  closeMobileSidebar();
  closeNotifications();
  closeSearch();
  renderCurrentView();
  if (!options.keepScroll) {
    const main = document.getElementById('viewRoot');
    if (main) main.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
function renderCurrentView() {
  const root = document.getElementById('viewRoot');
  if (!root) return;
  const renderers = { dashboard: renderDashboard, veiculos: renderVehicles, manutencoes: renderMaintenance, historico: renderHistory, relatorios: renderReports };
  root.innerHTML = `<div class="view-enter">${renderers[currentView]()}</div>`;
  syncIdentity();
  updateNotificationBadge();
  bindCurrentView();
  if (currentView === 'dashboard') renderChartInto('#chartMount', ui.chartPeriod);
  if (currentView === 'relatorios') renderChartInto('#reportChartMount', ui.reportPeriod);
}
function refreshApp() {
  persist();
  updateNotificationBadge();
  renderCurrentView();
}
function renderChartInto(selector, months) {
  const mount = document.querySelector(selector);
  if (mount) mount.innerHTML = expenseChartSVG(months);
}
function bindCurrentView() {
  const chartButtons = $all('[data-chart-period]');
  chartButtons.forEach(button => button.addEventListener('click', () => {
    const period = Number(button.dataset.chartPeriod) || 6;
    if (currentView === 'relatorios') ui.reportPeriod = period; else ui.chartPeriod = period;
    renderCurrentView();
  }));
  const vehicleSearch = document.getElementById('vehicleSearch');
  if (vehicleSearch) vehicleSearch.addEventListener('input', () => { ui.vehicleQuery = vehicleSearch.value; refreshVehicleGrid(); });
  $all('[data-vehicle-filter]').forEach(button => button.addEventListener('click', () => {
    ui.vehicleStatus = button.dataset.vehicleFilter;
    $all('[data-vehicle-filter]').forEach(b => b.classList.toggle('active', b.dataset.vehicleFilter === ui.vehicleStatus));
    refreshVehicleGrid();
  }));
  const vehicleSort = document.getElementById('vehicleSort');
  if (vehicleSort) vehicleSort.addEventListener('change', () => { ui.vehicleSort = vehicleSort.value; refreshVehicleGrid(); });
  ['historySearch', 'historyVehicle', 'historyType', 'historyPeriod'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener(el.tagName === 'SELECT' ? 'change' : 'input', () => {
      ui.historyQuery = (document.getElementById('historySearch')?.value || '').trim();
      ui.historyVehicle = document.getElementById('historyVehicle')?.value || 'all';
      ui.historyType = document.getElementById('historyType')?.value || 'all';
      ui.historyPeriod = document.getElementById('historyPeriod')?.value || 'all';
      ui.historyPage = 1;
      refreshHistoryTable();
    });
  });
  $all('[data-history-page]').forEach(button => button.addEventListener('click', () => {
    const go = Number(button.dataset.historyPage);
    if (Number.isFinite(go) && go > 0) { ui.historyPage = go; refreshHistoryTable(); }
  }));
  const maintenanceSearch = document.getElementById('maintenanceSearch');
  if (maintenanceSearch) maintenanceSearch.addEventListener('input', () => {
    ui.maintenanceQuery = maintenanceSearch.value;
    const wrap = document.getElementById('maintenanceTableWrap');
    if (wrap) wrap.innerHTML = maintenanceTableHTML(ui.maintenanceQuery);
  });
}

/* ============================================================
   Componentes compartilhados das telas
   ============================================================ */
function typeIcon(type, className = 'service-type-icon') {
  const meta = typeMeta(type);
  return `<span class="${className}" style="--tint:${meta.tint};--tint-bg:${meta.bg}">${icon(meta.icon)}</span>`;
}
function statusPill(vehicle) {
  const status = vehicleStatus(vehicle);
  return `<span class="pill ${status.cls}"><i class="dot"></i>${escapeHTML(status.label)}</span>`;
}
function serviceRow(record, options = {}) {
  if (!record) return '';
  const vehicle = getVehicle(record.vehicleId);
  const meta = typeMeta(record.type);
  const date = options.hideDate ? '' : `<span class="service-date">${formatDate(record.date, { year: undefined })}</span>`;
  return `<div class="service-row" data-action="open-maintenance" data-id="${escapeHTML(record.id)}" tabindex="0" role="button" aria-label="Ver manutenção ${escapeHTML(record.description)}">
    ${typeIcon(record.type)}
    <div class="service-copy">
      <div class="service-title">${escapeHTML(record.description)}</div>
      <div class="service-meta"><span>${escapeHTML(vehicle?.name || 'Veículo removido')}</span><i class="dot"></i><span>${escapeHTML(meta.label)}</span></div>
    </div>
    ${date}
    <span class="service-price">${money(record.cost)}</span>
    <span class="row-arrow">${icon('chevron-right')}</span>
  </div>`;
}
function alertStripHTML() {
  if (!state.vehicles.length) {
    return `<div class="alert-strip">
      <span class="alert-icon">${icon('sparkles')}</span>
      <div class="alert-copy"><strong>Bem-vindo ao AutoControl</strong><span>Comece cadastrando seu primeiro veículo. Levou menos de um minuto.</span></div>
      <button class="alert-action" data-action="new-vehicle">Cadastrar veículo <span>${icon('arrow-right')}</span></button>
    </div>`;
  }
  const alerts = getAllAlerts();
  if (!alerts.length) {
    return `<div class="alert-strip is-success">
      <span class="alert-icon">${icon('check-circle')}</span>
      <div class="alert-copy"><strong>Tudo em ordem com a sua frota</strong><span>Nenhuma revisão ou documento vence nos próximos 30 dias.</span></div>
      <button class="alert-action" data-view="relatorios">Ver resumo ${icon('arrow-right')}</button>
    </div>`;
  }
  const hasDanger = alerts.some(a => a.severity === 'danger');
  const summary = alerts.slice(0, 2).map(a => `${a.title}`).join(' · ');
  return `<div class="alert-strip ${hasDanger ? 'is-danger' : ''}">
    <span class="alert-icon">${icon(hasDanger ? 'alert' : 'clock')}</span>
    <div class="alert-copy"><strong>${alerts.length === 1 ? '1 pendência precisa da sua atenção' : `${alerts.length} pendências precisam da sua atenção`}</strong><span>${escapeHTML(summary)}</span></div>
    <button class="alert-action" data-action="focus-alert">Resolver agora <span>${icon('arrow-right')}</span></button>
  </div>`;
}
function emptyStateHTML(iconName, title, description, actionLabel = '', action = '') {
  return `<div class="empty-state">
    <div class="empty-state-icon">${icon(iconName)}</div>
    <h3>${escapeHTML(title)}</h3>
    <p>${escapeHTML(description)}</p>
    ${actionLabel ? `<button class="btn btn-primary" data-action="${escapeHTML(action)}">${icon('plus')}${escapeHTML(actionLabel)}</button>` : ''}
  </div>`;
}

/* ============================================================
   Visão geral
   ============================================================ */
function renderDashboard() {
  const schedules = getSchedules();
  const overdue = overdueSchedules();
  const totalCost = totalMaintenanceCost();
  const thisMonthCost = currentMonthCost();
  const health = fleetHealth();
  const thisMonthCount = state.maintenances.filter(m => (m.date || '').slice(0, 7) === todayISO().slice(0, 7)).length;
  const monthSeries = getMonthlyTotals(ui.chartPeriod);
  const periodTotal = monthSeries.reduce((sum, item) => sum + item.total, 0);
  const previous = monthSeries[monthSeries.length - 2]?.total || 0;
  const latest = monthSeries[monthSeries.length - 1]?.total || 0;
  const trend = previous > 0 ? ((latest - previous) / previous) * 100 : (latest > 0 ? 100 : 0);
  const trendText = trend === 0 ? 'Sem variação' : `${Math.abs(trend) >= 10 ? Math.round(Math.abs(trend)) : Math.abs(trend).toFixed(1).replace('.', ',')}% ${trend > 0 ? 'acima' : 'abaixo'}`;
  const now = new Date();
  const dateLabel = capitalize(new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short' }).format(now).replace('.', ''));
  const latestFive = latestRecords(5);
  const inDay = schedules.filter(s => s.days >= 0).length;
  const docsNext = state.vehicles.flatMap(v => getDocs(v).map(doc => ({ ...doc, vehicle: v }))).sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const initialsStack = state.vehicles.slice(0, 3).map(v => `<span>${escapeHTML(initials(v.name))}</span>`).join('');

  return `
    <div class="page-head dashboard-page-head">
      <div class="page-title-wrap">
        <h1>Visão geral</h1>
        <p>Um panorama completo da sua frota, dos cuidados e dos próximos compromissos.</p>
      </div>
      <div class="page-actions">
        <span class="date-chip">${icon('calendar')}Hoje, ${escapeHTML(dateLabel)}</span>
        <button class="btn btn-secondary" data-action="new-vehicle">${icon('plus')}Veículo</button>
        <button class="btn btn-primary" data-action="new-maintenance">${icon('plus')}Nova manutenção</button>
      </div>
    </div>

    ${alertStripHTML()}

    ${!state.vehicles.length ? `<section class="panel" style="margin-bottom:16px;border-color:#dbe8fb;background:linear-gradient(105deg,#f6faff,#ffffff)">
      <div class="panel-body" style="padding:16px 20px;display:flex;align-items:center;gap:14px;flex-wrap:wrap">
        <span class="stat-icon" style="--icon-color:#2f68cf;--icon-bg:#e8f1ff;width:36px;height:36px;border-radius:10px">${icon('car')}</span>
        <div style="flex:1;min-width:220px"><h2 class="panel-title">Seu painel está pronto para começar</h2><p class="panel-subtitle" style="margin-top:4px">Cadastre um veículo, registre os serviços e acompanhe seus gastos — tudo fica salvo neste navegador.</p></div>
        <div style="display:flex;gap:7px;flex-wrap:wrap"><button class="btn btn-secondary" data-view="historico">${icon('history')}Ver histórico</button><button class="btn btn-primary" data-action="new-vehicle">${icon('plus')}Cadastrar veículo</button></div>
      </div>
    </section>` : !state.maintenances.length ? `<section class="alert-strip" style="border-color:#dce9fa;background:linear-gradient(100deg,#f7fbff,#fcfeff)">
      <span class="alert-icon" style="background:#e8f2ff;color:#2f68cf">${icon('wrench')}</span>
      <div class="alert-copy"><strong>Seu primeiro veículo já está na garagem</strong><span>Registre a primeira manutenção para começar a acompanhar gastos e revisões.</span></div>
      <button class="alert-action" data-action="new-maintenance" style="color:#2563eb">Registrar serviço <span>${icon('arrow-right')}</span></button>
    </section>` : ''}

    <div class="stat-grid">
      <article class="stat-card" style="--card-glow:rgba(70,111,194,.07)">
        <div class="stat-top"><span class="stat-label">Veículos na frota</span><span class="stat-icon" style="--icon-color:#3e71cb;--icon-bg:#edf4ff">${icon('car')}</span></div>
        <div class="stat-value">${state.vehicles.length}</div>
        <div class="stat-foot"><span class="stat-avatar-stack">${initialsStack}</span><strong>${state.vehicles.length === 1 ? 'veículo ativo' : 'veículos ativos'}</strong></div>
      </article>
      <article class="stat-card" style="--card-glow:rgba(17,142,102,.06)">
        <div class="stat-top"><span class="stat-label">Total gasto em manutenção</span><span class="stat-icon" style="--icon-color:#138d69;--icon-bg:#e9f8f2">${icon('coins')}</span></div>
        <div class="stat-value"><span class="currency">R$</span>${number(totalCost).replace(/\s/g, '')}</div>
        <div class="stat-foot">${icon('calendar')}${money(thisMonthCost)} <strong>neste mês</strong></div>
      </article>
      <article class="stat-card" style="--card-glow:rgba(120,87,209,.06)">
        <div class="stat-top"><span class="stat-label">Manutenções realizadas</span><span class="stat-icon" style="--icon-color:#7558ca;--icon-bg:#f1edff">${icon('wrench')}</span></div>
        <div class="stat-value">${state.maintenances.length}</div>
        <div class="stat-foot">${icon('check-circle')}<strong>${thisMonthCount}</strong> ${thisMonthCount === 1 ? 'serviço realizado' : 'serviços realizados'} em ${capitalize(new Intl.DateTimeFormat('pt-BR', { month: 'long' }).format(now))}</div>
      </article>
      <article class="stat-card" style="--card-glow:rgba(217,132,15,.07)">
        <div class="stat-top"><span class="stat-label">Próximas manutenções</span><span class="stat-icon" style="--icon-color:#c18719;--icon-bg:#fff7e5">${icon('clock')}</span></div>
        <div class="stat-value">${schedules.length}</div>
        <div class="stat-foot">${!schedules.length ? `<span>Nenhuma revisão agendada</span>` : overdue.length ? `<span class="down">${icon('alert')} ${overdue.length} ${overdue.length === 1 ? 'atrasada' : 'atrasadas'}</span><span>·</span><span>${inDay} em dia</span>` : `<span class="up">${icon('check-circle')} Nenhuma atrasada</span><span>·</span><span>${inDay} em dia</span>`}</div>
      </article>
    </div>

    <div class="dashboard-grid">
      <div class="dash-main">
        <section class="panel chart-panel">
          <div class="panel-head">
            <div><h2 class="panel-title">Gastos com manutenção</h2><p class="panel-subtitle">Acompanhe a evolução do seu investimento na frota.</p></div>
            <div class="panel-head-actions"><div class="segmented" role="group" aria-label="Período do gráfico">
              <button data-chart-period="6" class="${ui.chartPeriod === 6 ? 'active' : ''}">6 meses</button>
              <button data-chart-period="12" class="${ui.chartPeriod === 12 ? 'active' : ''}">12 meses</button>
            </div></div>
          </div>
          <div class="chart-summary">
            <div><div class="chart-total">${money0(periodTotal)}</div><div class="chart-total-label">total no período</div></div>
            <span class="chart-trend" title="Comparação com o mês anterior" style="${trend > 0 ? 'color:#a66506;background:#fff7e8' : ''}">${icon(trend > 0 ? 'trend-up' : 'arrow-down')}${escapeHTML(trendText)}</span>
          </div>
          <div class="chart-wrap" id="chartMount">${expenseChartSVG(ui.chartPeriod)}</div>
          <div class="chart-legend"><span class="chart-legend-item"><i></i>Gasto mensal</span><span class="chart-legend-item chart-legend-item--muted"><i></i>Período selecionado</span><span class="chart-legend-total">Média mensal <strong>${money0(periodTotal / ui.chartPeriod)}</strong></span></div>
        </section>

        <section class="panel recent-panel">
          <div class="panel-head"><div><h2 class="panel-title">Serviços recentes</h2><p class="panel-subtitle">Os últimos registros adicionados à sua frota.</p></div><button class="link-btn" data-view="historico">Ver histórico ${icon('arrow-right')}</button></div>
          <div class="service-list">
            ${latestFive.length ? latestFive.map(record => serviceRow(record)).join('') : emptyStateHTML('wrench', 'Nenhum serviço ainda', 'Registre a primeira manutenção para acompanhar os gastos.', 'Registrar manutenção', 'new-maintenance')}
          </div>
          ${latestFive.length ? `<div class="panel-footer"><button class="link-btn" data-view="manutencoes">Ver todos os serviços ${icon('arrow-right')}</button></div>` : ''}
        </section>
      </div>

      <aside class="dash-side">
        <section class="panel side-panel agenda-panel">
          <div class="panel-head"><div><h2 class="panel-title">Agenda de revisões</h2><p class="panel-subtitle">Seus próximos compromissos.</p></div><button class="link-btn" data-view="manutencoes">Ver agenda ${icon('arrow-right')}</button></div>
          <div class="agenda-list">
            ${schedules.length ? schedules.slice(0, 3).map(item => {
              const date = formatDayMonth(item.record.nextReview);
              const due = relativeDue(item.record.nextReview);
              return `<div class="agenda-item" data-action="open-maintenance" data-id="${escapeHTML(item.record.id)}" tabindex="0" role="button">
                <div class="agenda-date ${item.status === 'late' ? 'is-late' : item.status === 'soon' ? 'is-soon' : ''}"><strong>${date.day}</strong><span>${date.month}</span></div>
                <div class="agenda-copy"><div class="agenda-car">${escapeHTML(item.vehicle.name)}</div><div class="agenda-type">${escapeHTML(typeMeta(item.record.type).label)}</div><div class="agenda-due ${due.cls}">${escapeHTML(due.text)}</div></div>
              </div>`;
            }).join('') : `<div class="empty-mini">${icon('check-circle')}<br>Nenhuma revisão agendada.</div>`}
          </div>
        </section>

        <section class="panel side-panel">
          <div class="panel-head"><div><h2 class="panel-title">Saúde da frota</h2><p class="panel-subtitle">Revisões e documentos.</p></div>${state.vehicles.length ? `<span class="pill ${health >= 85 ? 'pill--success' : health >= 65 ? 'pill--warning' : 'pill--danger'}">${health >= 85 ? 'Muito boa' : health >= 65 ? 'Atenção' : 'Crítica'}</span>` : `<span class="pill pill--neutral">Sem dados</span>`}</div>
          ${state.vehicles.length ? `<div class="health-body">
            <div class="health-ring" style="--pct:${health}%"><div class="health-ring-inner"><strong>${health}<span>%</span></strong><small>saudável</small></div></div>
            <div class="health-copy">
              <h4>${health >= 85 ? 'Sua frota está bem cuidada' : health >= 65 ? 'Há cuidados pendentes' : 'Sua frota precisa de atenção'}</h4>
              <p>Baseado em revisões, documentos e alertas ativos.</p>
              <div class="health-lines">
                <div class="health-line"><span><i class="dot" style="background:${schedules.filter(s => s.days >= 0).length === schedules.length ? '#1ba77a' : '#e3a22b'}"></i>Revisões</span><strong>${schedules.filter(s => s.days >= 0).length}/${schedules.length} em dia</strong></div>
                <div class="health-line"><span><i class="dot" style="background:${getAllAlerts().filter(a => a.kind === 'document').length ? '#e3a22b' : '#1ba77a'}"></i>Documentos</span><strong>${getAllAlerts().filter(a => a.kind === 'document').length} em atenção</strong></div>
              </div>
            </div>
          </div>` : `<div class="health-body"><div class="health-copy"><h4>Cadastre seu primeiro veículo</h4><p>Assim que houver um veículo, calculamos a saúde da frota com base em revisões e documentos.</p><button class="btn btn-secondary btn-sm" data-action="new-vehicle">${icon('plus')}Cadastrar veículo</button></div></div>`}
        </section>

        <section class="panel side-panel docs-panel">
          <div class="panel-head"><div><h2 class="panel-title">Próximos documentos</h2><p class="panel-subtitle">Validade por veículo.</p></div><button class="link-btn" data-view="veiculos">Ver frota ${icon('arrow-right')}</button></div>
          <div class="doc-list">
            ${docsNext.length ? docsNext.slice(0, 3).map(doc => {
              const due = relativeDue(doc.date);
              const days = daysUntil(doc.date);
              const tone = days < 0 ? 'pill--danger' : days <= 30 ? 'pill--warning' : 'pill--success';
              return `<div class="doc-row ${days <= 30 ? 'is-soon' : ''}"><span class="doc-icon">${icon(doc.icon)}</span><div class="doc-copy"><strong>${escapeHTML(doc.label)} · ${escapeHTML(doc.vehicle.name)}</strong><span>Vence ${formatDate(doc.date, { year: undefined })}</span></div><span class="pill ${tone}">${escapeHTML(due.text)}</span></div>`;
            }).join('') : `<div class="empty-mini">${icon('file')}<br>Nenhum documento cadastrado.<br>Edite um veículo para incluir as datas.</div>`}
          </div>
        </section>
      </aside>
    </div>`;
}

/* ============================================================
   Meus veículos
   ============================================================ */
function vehiclesFiltered() {
  const query = normalize(ui.vehicleQuery);
  const sort = ui.vehicleSort || 'recent';
  let list = state.vehicles.filter(vehicle => {
    const status = vehicleStatus(vehicle);
    const matchesQuery = !query || normalize(`${vehicle.name} ${vehicle.brand} ${vehicle.model} ${vehicle.plate} ${vehicle.color} ${vehicle.fuel} ${vehicle.year}`).includes(query);
    const matchesStatus = ui.vehicleStatus === 'all' || status.tone === ui.vehicleStatus;
    return matchesQuery && matchesStatus;
  });
  list = [...list].sort((a, b) => {
    if (sort === 'mileage') return Number(b.mileage) - Number(a.mileage);
    if (sort === 'name') return String(a.name).localeCompare(String(b.name), 'pt-BR');
    if (sort === 'next') {
      const sa = getSchedules().find(s => s.vehicle.id === a.id);
      const sb = getSchedules().find(s => s.vehicle.id === b.id);
      return String(sa?.record.nextReview || '9999').localeCompare(String(sb?.record.nextReview || '9999'));
    }
    return String(b.createdAt || b.id).localeCompare(String(a.createdAt || a.id));
  });
  return list;
}
function vehicleCardHTML(vehicle) {
  const schedule = getSchedules().find(s => s.vehicle.id === vehicle.id);
  const latest = latestMaintenanceOf(vehicle.id);
  const nextDate = schedule?.record?.nextReview || '';
  const due = relativeDue(nextDate);
  const color = colorHex(vehicle.color);
  const reviewClass = schedule?.days < 0 ? 'late' : '';
  return `<article class="vehicle-card">
    <div class="vehicle-media" style="background:linear-gradient(135deg, ${lighten(color, .86)} 0%, #f8fbfd 100%)">
      <div class="vehicle-media-top">
        <span class="vehicle-plate"><i></i><span>${plate(vehicle)}</span></span>
        ${statusPill(vehicle)}
      </div>
      ${carArt(vehicle)}
    </div>
    <div class="vehicle-body">
      <div class="vehicle-body-top">
        <div style="min-width:0"><h3 class="vehicle-name">${escapeHTML(vehicle.name)}</h3><p class="vehicle-desc">${vehicleDisplay(vehicle)} · ${escapeHTML(vehicle.year)}</p></div>
        <span class="vehicle-color-label"><i style="background:${color}"></i>${escapeHTML(vehicle.color)}</span>
      </div>
      <div class="vehicle-facts">
        <div class="vehicle-fact">${icon('gauge')}<div><span>Quilometragem</span><strong>${number(vehicle.mileage)} km</strong></div></div>
        <div class="vehicle-fact">${icon('fuel')}<div><span>Combustível</span><strong>${escapeHTML(vehicle.fuel)}</strong></div></div>
        <div class="vehicle-fact">${icon('calendar')}<div><span>Último serviço</span><strong>${latest ? formatDate(latest.date, { year: undefined }) : 'Sem registro'}</strong></div></div>
        <div class="vehicle-fact">${icon('wrench')}<div><span>Manutenções</span><strong>${maintenancesOf(vehicle.id).length} realizadas</strong></div></div>
      </div>
      <div class="vehicle-review">
        <span class="vehicle-review-label">Próxima revisão</span>
        ${nextDate ? `<span class="vehicle-review-date ${reviewClass}">${escapeHTML(due.text)}</span>` : `<span class="vehicle-review-date">Não agendada</span>`}
      </div>
      <div class="vehicle-card-footer">
        <button class="btn btn-secondary btn-sm" data-action="view-vehicle" data-id="${escapeHTML(vehicle.id)}">Ver detalhes</button>
        <button class="vehicle-icon-btn" data-action="edit-vehicle" data-id="${escapeHTML(vehicle.id)}" aria-label="Editar ${escapeHTML(vehicle.name)}" title="Editar veículo">${icon('edit')}</button>
        <button class="vehicle-icon-btn danger" data-action="delete-vehicle" data-id="${escapeHTML(vehicle.id)}" aria-label="Excluir ${escapeHTML(vehicle.name)}" title="Excluir veículo">${icon('trash')}</button>
      </div>
    </div>
  </article>`;
}
function refreshVehicleGrid() {
  const grid = document.getElementById('vehicleGrid');
  if (!grid) return;
  const list = vehiclesFiltered();
  const count = document.getElementById('vehicleResultCount');
  if (count) count.textContent = `${list.length} ${list.length === 1 ? 'veículo encontrado' : 'veículos encontrados'}`;
  grid.innerHTML = list.length ? list.map(vehicleCardHTML).join('') : emptyStateHTML('car', 'Nenhum veículo encontrado', ui.vehicleQuery || ui.vehicleStatus !== 'all' ? 'Tente remover os filtros ou buscar por outro termo.' : 'Cadastre seu primeiro veículo para começar a controlar a frota.', 'Cadastrar veículo', 'new-vehicle');
}
function renderVehicles() {
  const health = fleetHealth();
  const schedules = getSchedules();
  const list = vehiclesFiltered();
  return `
    <div class="page-head vehicles-page">
      <div class="page-title-wrap"><h1>Meus veículos</h1><p>Conheça cada detalhe da sua frota e mantenha tudo em dia.</p></div>
      <div class="page-actions">
        <button class="btn btn-secondary" data-action="new-maintenance">${icon('wrench')}Registrar serviço</button>
        <button class="btn btn-primary" data-action="new-vehicle">${icon('plus')}Cadastrar veículo</button>
      </div>
    </div>

    <div class="fleet-banner">
      <div class="fleet-banner-copy"><span class="eyebrow">${icon('sparkles')} Visão da frota</span><h3>${state.vehicles.length ? 'Tudo o que importa, em um só lugar.' : 'Sua frota começa aqui.'}</h3><p>${state.vehicles.length ? 'Acompanhe quilometragem, revisões e documentos de cada veículo.' : 'Cadastre um veículo e assuma o controle das manutenções.'}</p></div>
      <div class="fleet-banner-metrics">
        <div class="fleet-metric"><strong>${state.vehicles.length}</strong><span>${state.vehicles.length === 1 ? 'veículo' : 'veículos'}</span></div>
        <div class="fleet-metric"><strong>${number(state.vehicles.reduce((sum, v) => sum + (Number(v.mileage) || 0), 0))}</strong><span>km no total</span></div>
        <div class="fleet-metric"><strong>${state.vehicles.length ? health + '%' : '—'}</strong><span>saúde da frota</span></div>
      </div>
      <button class="btn fleet-banner-btn" data-action="new-vehicle">${icon('plus')}Adicionar veículo</button>
    </div>

    <div class="toolbar">
      <div class="input-wrap">${icon('search')}<input id="vehicleSearch" class="text-control" type="search" placeholder="Buscar por nome, marca ou placa..." value="${escapeHTML(ui.vehicleQuery)}" aria-label="Buscar veículo"></div>
      <div class="filter-pills">
        <button class="filter-pill ${ui.vehicleStatus === 'all' ? 'active' : ''}" data-vehicle-filter="all">Todos <span class="count">${state.vehicles.length}</span></button>
        <button class="filter-pill ${ui.vehicleStatus === 'ok' ? 'active' : ''}" data-vehicle-filter="ok">Em dia <span class="count">${state.vehicles.filter(v => vehicleStatus(v).tone === 'ok').length}</span></button>
        <button class="filter-pill ${ui.vehicleStatus === 'soon' ? 'active' : ''}" data-vehicle-filter="soon">Atenção <span class="count">${state.vehicles.filter(v => vehicleStatus(v).tone === 'soon').length}</span></button>
        <button class="filter-pill ${ui.vehicleStatus === 'late' ? 'active' : ''}" data-vehicle-filter="late">Atrasado <span class="count">${state.vehicles.filter(v => vehicleStatus(v).tone === 'late').length}</span></button>
      </div>
      <select class="select-control" id="vehicleSort" aria-label="Ordenar veículos">
        <option value="recent" ${ui.vehicleSort === 'recent' ? 'selected' : ''}>Mais recentes</option>
        <option value="name" ${ui.vehicleSort === 'name' ? 'selected' : ''}>Nome A–Z</option>
        <option value="mileage" ${ui.vehicleSort === 'mileage' ? 'selected' : ''}>Maior quilometragem</option>
        <option value="next" ${ui.vehicleSort === 'next' ? 'selected' : ''}>Próxima revisão</option>
      </select>
      <span class="result-count" id="vehicleResultCount">${list.length} ${list.length === 1 ? 'veículo encontrado' : 'veículos encontrados'}</span>
    </div>

    <div class="vehicle-grid" id="vehicleGrid">
      ${list.length ? list.map(vehicleCardHTML).join('') : emptyStateHTML('car', 'Nenhum veículo encontrado', 'Tente remover os filtros ou buscar por outro termo.', 'Cadastrar veículo', 'new-vehicle')}
    </div>`;
}

/* ============================================================
   Central de manutenções
   ============================================================ */
function maintenanceTableHTML(query = '') {
  const needle = normalize(query);
  const records = [...state.maintenances]
    .filter(record => {
      const vehicle = getVehicle(record.vehicleId);
      return !needle || normalize(`${record.description} ${record.shop} ${typeMeta(record.type).label} ${vehicle?.name || ''} ${vehicle?.plate || ''}`).includes(needle);
    })
    .sort((a, b) => String(b.date).localeCompare(String(a.date)))
    .slice(0, 7);
  if (!records.length) return `<div class="empty-state">${`<div class="empty-state-icon">${icon('wrench')}</div>`}<h3>Nenhum serviço encontrado</h3><p>${query ? 'Tente outro termo de busca para localizar o serviço.' : 'Registre uma manutenção para começar seu histórico.'}</p><button class="btn btn-primary" data-action="new-maintenance">${icon('plus')}Registrar manutenção</button></div>`;
  return `<div class="data-table-wrap"><table class="data-table">
    <thead><tr><th>Serviço</th><th>Veículo</th><th>Data</th><th>Quilometragem</th><th>Oficina</th><th style="text-align:right">Valor</th><th aria-label="Ações"></th></tr></thead>
    <tbody>${records.map(record => {
      const vehicle = getVehicle(record.vehicleId);
      return `<tr class="clickable" data-action="open-maintenance" data-id="${escapeHTML(record.id)}">
        <td><div class="table-service">${typeIcon(record.type)}<div class="table-service-copy"><strong>${escapeHTML(record.description)}</strong><span>${escapeHTML(typeMeta(record.type).label)}</span></div></div></td>
        <td><div class="table-vehicle"><span class="table-car-dot">${icon('car')}</span><div><strong>${escapeHTML(vehicle?.name || 'Veículo removido')}</strong><span>${escapeHTML(vehicle ? vehicle.brand + ' ' + vehicle.model : '—')}</span></div></div></td>
        <td><span class="table-date">${formatDate(record.date)}</span></td>
        <td><span class="table-mileage">${number(record.mileage)} km</span></td>
        <td><span class="table-shop">${escapeHTML(record.shop || 'Não informada')}</span></td>
        <td><div class="table-money">${money(record.cost)}</div></td>
        <td><div class="table-actions">
          <button class="table-action-btn" data-action="edit-maintenance" data-id="${escapeHTML(record.id)}" aria-label="Editar manutenção" title="Editar">${icon('edit')}</button>
          <button class="table-action-btn danger" data-action="delete-maintenance" data-id="${escapeHTML(record.id)}" aria-label="Excluir manutenção" title="Excluir">${icon('trash')}</button>
        </div></td>
      </tr>`;
    }).join('')}</tbody>
  </table></div>`;
}
function renderMaintenance() {
  const schedules = getSchedules();
  const total = totalMaintenanceCost();
  const top = topWorkshop();
  const types = typeBreakdown();
  const maxType = Math.max(...types.map(t => t.cost), 1);
  const next = schedules[0];
  const nextDate = next ? formatDate(next.record.nextReview) : 'Sem agendamento';
  return `
    <div class="page-head">
      <div class="page-title-wrap"><h1>Central de manutenções</h1><p>Planeje os próximos cuidados e consulte cada serviço da frota.</p></div>
      <div class="page-actions">
        <button class="btn btn-secondary" data-action="go-history">${icon('history')}Ver histórico</button>
        <button class="btn btn-primary" data-action="new-maintenance">${icon('plus')}Nova manutenção</button>
      </div>
    </div>

    <div class="mini-stats">
      <div class="mini-stat"><span class="mini-stat-icon" style="--tint:#3e71cb;--tint-bg:#edf4ff">${icon('coins')}</span><div class="mini-stat-copy"><span>Investimento total</span><strong>${money(total)}</strong><small>${state.maintenances.length} serviços registrados</small></div></div>
      <div class="mini-stat"><span class="mini-stat-icon" style="--tint:${next?.status === 'late' ? '#d24d43' : '#bf8516'};--tint-bg:${next?.status === 'late' ? '#fff0ee' : '#fff7e7'}">${icon('calendar')}</span><div class="mini-stat-copy"><span>Próxima revisão</span><strong>${next ? `${formatDayMonth(next.record.nextReview).day} ${formatDayMonth(next.record.nextReview).month}` : 'Livre'}</strong><small>${next ? `${escapeHTML(next.vehicle.name)} · ${escapeHTML(nextDate)}` : 'Nenhum compromisso agendado'}</small></div></div>
      <div class="mini-stat"><span class="mini-stat-icon" style="--tint:#16866a;--tint-bg:#eaf8f3">${icon('wrench')}</span><div class="mini-stat-copy"><span>Oficina mais frequente</span><strong>${escapeHTML(top[0])}</strong><small>${top[1]} atendimentos na frota</small></div></div>
    </div>

    <div class="maintenance-layout">
      <section class="panel">
        <div class="panel-head"><div><h2 class="panel-title">Próximas revisões</h2><p class="panel-subtitle">Compromissos programados em cada veículo.</p></div><button class="link-btn" data-action="new-maintenance">${icon('plus')}Agendar</button></div>
        <div class="agenda-timeline">
          ${schedules.length ? schedules.map(item => {
            const due = relativeDue(item.record.nextReview);
            return `<div class="timeline-item ${item.status === 'late' ? 'is-late' : item.status === 'soon' ? 'is-soon' : ''}">
              <div class="timeline-marker"><span class="timeline-dot"></span><span class="timeline-line"></span></div>
              <div class="agenda-date ${item.status === 'late' ? 'is-late' : item.status === 'soon' ? 'is-soon' : ''}"><strong>${formatDayMonth(item.record.nextReview).day}</strong><span>${formatDayMonth(item.record.nextReview).month}</span></div>
              <div class="timeline-copy"><div class="timeline-copy-top"><strong>${escapeHTML(typeMeta(item.record.type).label)}</strong><span class="pill ${item.status === 'late' ? 'pill--danger' : item.status === 'soon' ? 'pill--warning' : 'pill--success'}">${escapeHTML(due.text)}</span></div><p><b>${escapeHTML(item.vehicle.name)}</b> · ${escapeHTML(item.vehicle.brand)} ${escapeHTML(item.vehicle.model)} · ${number(item.vehicle.mileage)} km</p></div>
            </div>`;
          }).join('') : `<div class="empty-mini">${icon('check-circle')}<br>Tudo em dia. Nenhuma revisão agendada.</div>`}
        </div>
      </section>

      <section class="panel">
        <div class="panel-head"><div><h2 class="panel-title">Gastos por serviço</h2><p class="panel-subtitle">Onde seu investimento está concentrado.</p></div></div>
        <div class="category-list">
          ${types.length ? types.slice(0, 6).map((item, index) => `<div class="category-item"><div class="category-top"><span class="category-name"><i style="--cat-color:${item.tint}"></i>${escapeHTML(item.label)}</span><span class="category-val">${money0(item.cost)}</span></div><div class="category-bar"><span style="width:${Math.max((item.cost / maxType) * 100, 3)}%;--cat-color:${item.tint}"></span></div></div>`).join('') : `<div class="empty-mini">Nenhum gasto registrado ainda.</div>`}
        </div>
      </section>
    </div>

    <div class="section-heading">
      <div><h2>Serviços registrados</h2><p>Os registros mais recentes da sua frota.</p></div>
      <div style="display:flex;align-items:center;gap:7px">
        <div class="input-wrap">${icon('search')}<input class="text-control" id="maintenanceSearch" type="search" placeholder="Buscar serviço..." value="${escapeHTML(ui.maintenanceQuery)}" aria-label="Buscar manutenção"></div>
        <button class="btn btn-secondary btn-sm" data-action="go-history">Ver todos ${icon('arrow-right')}</button>
      </div>
    </div>
    <section class="panel">
      <div id="maintenanceTableWrap">${maintenanceTableHTML(ui.maintenanceQuery)}</div>
    </section>`;
}

/* ============================================================
   Histórico
   ============================================================ */
function historyFiltered() {
  const needle = normalize(ui.historyQuery);
  return [...state.maintenances]
    .filter(record => {
      const vehicle = getVehicle(record.vehicleId);
      const matchesQuery = !needle || normalize(`${record.description} ${record.shop} ${record.notes} ${typeMeta(record.type).label} ${vehicle?.name || ''} ${vehicle?.plate || ''}`).includes(needle);
      const matchesVehicle = ui.historyVehicle === 'all' || record.vehicleId === ui.historyVehicle;
      const matchesType = ui.historyType === 'all' || record.type === ui.historyType;
      return matchesQuery && matchesVehicle && matchesType && inPeriod(record, ui.historyPeriod);
    })
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));
}
function historyTableHTML() {
  const records = historyFiltered();
  const perPage = 8;
  const pages = Math.max(1, Math.ceil(records.length / perPage));
  const page = Math.min(Math.max(1, ui.historyPage), pages);
  ui.historyPage = page;
  const visible = records.slice((page - 1) * perPage, page * perPage);
  const total = totalMaintenanceCost(records);
  let pagination = '';
  if (records.length > perPage) {
    const pageButtons = Array.from({ length: pages }, (_, i) => i + 1).map(p => `<button class="page-btn ${p === page ? 'active' : ''}" data-history-page="${p}" aria-label="Página ${p}" ${p === page ? 'aria-current="page"' : ''}>${p}</button>`).join('');
    pagination = `<div class="pagination"><button class="page-btn" data-history-page="${page - 1}" ${page <= 1 ? 'disabled' : ''} aria-label="Página anterior">${icon('chevron-left')}</button>${pageButtons}<button class="page-btn" data-history-page="${page + 1}" ${page >= pages ? 'disabled' : ''} aria-label="Próxima página">${icon('chevron-right')}</button></div>`;
  }
  return `<section class="panel">
    <div class="panel-head">
      <div><h2 class="panel-title">Todos os registros</h2><p class="panel-subtitle">${records.length} ${records.length === 1 ? 'serviço encontrado' : 'serviços encontrados'} no período selecionado.</p></div>
      <div class="panel-head-actions"><span class="pill pill--neutral">${icon('coins')}${money(total)} no total</span></div>
    </div>
    ${visible.length ? `<div class="data-table-wrap"><table class="data-table">
      <thead><tr><th>Serviço</th><th>Veículo</th><th>Data</th><th>Quilometragem</th><th>Oficina</th><th style="text-align:right">Valor</th><th aria-label="Ações"></th></tr></thead>
      <tbody>${visible.map(record => {
        const vehicle = getVehicle(record.vehicleId);
        return `<tr class="clickable" data-action="open-maintenance" data-id="${escapeHTML(record.id)}">
          <td><div class="table-service">${typeIcon(record.type)}<div class="table-service-copy"><strong>${escapeHTML(record.description)}</strong><span>${escapeHTML(typeMeta(record.type).label)}</span></div></div></td>
          <td><div class="table-vehicle"><span class="table-car-dot">${icon('car')}</span><div><strong>${escapeHTML(vehicle?.name || 'Veículo removido')}</strong><span>${escapeHTML(vehicle ? vehicle.brand + ' ' + vehicle.model : '—')}</span></div></div></td>
          <td><span class="table-date">${formatDate(record.date)}</span></td>
          <td><span class="table-mileage">${number(record.mileage)} km</span></td>
          <td><span class="table-shop">${escapeHTML(record.shop || 'Não informada')}</span></td>
          <td><div class="table-money">${money(record.cost)}</div></td>
          <td><div class="table-actions"><button class="table-action-btn" data-action="edit-maintenance" data-id="${escapeHTML(record.id)}" aria-label="Editar manutenção" title="Editar">${icon('edit')}</button><button class="table-action-btn danger" data-action="delete-maintenance" data-id="${escapeHTML(record.id)}" aria-label="Excluir manutenção" title="Excluir">${icon('trash')}</button></div></td>
        </tr>`;
      }).join('')}</tbody>
    </table></div>` : `<div class="empty-state"><div class="empty-state-icon">${icon('search')}</div><h3>Nenhum serviço encontrado</h3><p>Não encontramos registros para esses filtros. Ajuste a busca ou limpe os filtros para ver todos.</p><button class="btn btn-secondary" id="emptyClearHistory" data-action="clear-history">${icon('refresh')}Limpar filtros</button></div>`}
    <div class="table-footer"><span class="table-footer-info">${visible.length ? `Exibindo ${(page - 1) * perPage + 1}–${(page - 1) * perPage + visible.length} de ${records.length}` : 'Nenhum resultado'} · ${money(total)} em serviços</span>${pagination}</div>
  </section>`;
}
function refreshHistoryTable() {
  const mount = document.getElementById('historyTableWrap');
  if (mount) mount.innerHTML = historyTableHTML();
  $all('[data-history-page]').forEach(button => {
    button.addEventListener('click', () => {
      const go = Number(button.dataset.historyPage);
      if (Number.isFinite(go) && go >= 1) { ui.historyPage = go; refreshHistoryTable(); }
    });
  });
}
function renderHistory() {
  const optionsVehicles = state.vehicles.map(v => `<option value="${escapeHTML(v.id)}" ${ui.historyVehicle === v.id ? 'selected' : ''}>${escapeHTML(v.name)}</option>`).join('');
  const optionsTypes = Object.entries(TYPES).map(([key, meta]) => `<option value="${key}" ${ui.historyType === key ? 'selected' : ''}>${escapeHTML(meta.label)}</option>`).join('');
  return `
    <div class="page-head">
      <div class="page-title-wrap"><h1>Histórico de manutenções</h1><p>Consulte cada serviço, valor e oficina em um único lugar.</p></div>
      <div class="page-actions">
        <button class="btn btn-secondary" data-action="export-csv">${icon('download')}Exportar CSV</button>
        <button class="btn btn-primary" data-action="new-maintenance">${icon('plus')}Nova manutenção</button>
      </div>
    </div>

    <div class="panel filter-panel">
      <div class="filter-grid">
        <div class="input-wrap" style="flex:1;max-width:310px">${icon('search')}<input class="text-control" id="historySearch" type="search" placeholder="Buscar serviço, veículo ou oficina..." value="${escapeHTML(ui.historyQuery)}" aria-label="Buscar no histórico"></div>
        <select class="select-control" id="historyVehicle" aria-label="Filtrar por veículo"><option value="all">Todos os veículos</option>${optionsVehicles}</select>
        <select class="select-control" id="historyType" aria-label="Filtrar por tipo"><option value="all">Todos os tipos</option>${optionsTypes}</select>
        <select class="select-control" id="historyPeriod" aria-label="Filtrar por período">
          <option value="all" ${ui.historyPeriod === 'all' ? 'selected' : ''}>Todo o período</option>
          <option value="30" ${ui.historyPeriod === '30' ? 'selected' : ''}>Últimos 30 dias</option>
          <option value="90" ${ui.historyPeriod === '90' ? 'selected' : ''}>Últimos 90 dias</option>
          <option value="year" ${ui.historyPeriod === 'year' ? 'selected' : ''}>Este ano</option>
        </select>
        <button class="btn btn-ghost btn-sm" data-action="clear-history" id="clearHistoryFilters">${icon('refresh')}Limpar</button>
      </div>
    </div>
    <div id="historyTableWrap">${historyTableHTML()}</div>`;
}

/* ============================================================
   Relatórios
   ============================================================ */
function renderReports() {
  const total = totalMaintenanceCost();
  const count = state.maintenances.length;
  const average = count ? total / count : 0;
  const monthly = getMonthlyTotals(ui.reportPeriod);
  const periodTotal = monthly.reduce((sum, item) => sum + item.total, 0);
  const biggest = count ? [...monthly].sort((a, b) => b.total - a.total)[0] : null;
  const vehicleData = vehicleBreakdown();
  const donutItems = vehicleData.filter(v => v.total > 0).map(v => ({ label: v.vehicle.name, value: v.total, color: v.color }));
  const donutTotal = donutItems.reduce((sum, item) => sum + item.value, 0);
  const types = typeBreakdown();
  const maxType = Math.max(...types.map(item => item.cost), 1);
  const topType = types[0];
  const maxVehicle = Math.max(...vehicleData.map(item => item.total), 1);
  const topPercent = total > 0 && topType ? Math.round((topType.cost / total) * 100) : 0;
  return `
    <div class="page-head">
      <div class="page-title-wrap"><h1>Relatórios</h1><p>Entenda onde você investe e compare o custo da sua frota.</p></div>
      <div class="page-actions">
        <span class="date-chip">${icon('calendar')}Atualizado hoje</span>
        <button class="btn btn-secondary" data-action="export-csv">${icon('download')}Exportar relatório</button>
        <button class="btn btn-primary" data-action="new-maintenance">${icon('plus')}Novo serviço</button>
      </div>
    </div>

    ${!state.maintenances.length ? `<div class="alert-strip">
      <span class="alert-icon">${icon('sparkles')}</span>
      <div class="alert-copy"><strong>Seus relatórios começam com o primeiro registro</strong><span>${state.vehicles.length ? 'Registre uma manutenção para gerar gráficos e comparativos da frota.' : 'Cadastre um veículo e registre uma manutenção para gerar seus relatórios.'}</span></div>
      <button class="alert-action" data-action="${state.vehicles.length ? 'new-maintenance' : 'new-vehicle'}">${state.vehicles.length ? 'Registrar serviço' : 'Cadastrar veículo'} <span>${icon('arrow-right')}</span></button>
    </div>` : ''}

    <div class="report-stats">
      <div class="report-stat"><div class="report-stat-label">${icon('coins')}Custo total da frota</div><div class="report-stat-value">${money0(total)}</div><div class="report-stat-foot">Em ${state.vehicles.length} veículos monitorados</div></div>
      <div class="report-stat"><div class="report-stat-label">${icon('wrench')}Custo médio por serviço</div><div class="report-stat-value">${money0(average)}</div><div class="report-stat-foot">${count} manutenções registradas</div></div>
      <div class="report-stat"><div class="report-stat-label">${icon('trend-up')}Mês de maior gasto</div><div class="report-stat-value">${escapeHTML(biggest?.label || '—')} <small>${money0(biggest?.total || 0)}</small></div><div class="report-stat-foot">Dentro dos últimos ${ui.reportPeriod} meses</div></div>
      <div class="report-stat"><div class="report-stat-label">${icon('chart')}Gasto no período</div><div class="report-stat-value">${money0(periodTotal)}</div><div class="report-stat-foot">Média de ${money0(periodTotal / ui.reportPeriod)} por mês</div></div>
    </div>

    <div class="report-grid">
      <section class="panel chart-panel">
        <div class="panel-head"><div><h2 class="panel-title">Evolução dos gastos</h2><p class="panel-subtitle">Investimento mensal na manutenção da frota.</p></div><div class="segmented" role="group" aria-label="Período do relatório"><button data-chart-period="6" class="${ui.reportPeriod === 6 ? 'active' : ''}">6 meses</button><button data-chart-period="12" class="${ui.reportPeriod === 12 ? 'active' : ''}">12 meses</button></div></div>
        <div class="chart-summary"><div><div class="chart-total">${money0(periodTotal)}</div><div class="chart-total-label">acumulado no período</div></div><span class="chart-trend">${icon('chart')}${ui.reportPeriod} meses analisados</span></div>
        <div class="chart-wrap" id="reportChartMount">${expenseChartSVG(ui.reportPeriod)}</div>
        <div class="chart-legend"><span class="chart-legend-item"><i></i>Manutenção</span><span class="chart-legend-total">Maior mês <strong>${escapeHTML(biggest?.label || '—')} · ${money0(biggest?.total || 0)}</strong></span></div>
      </section>

      <section class="panel">
        <div class="panel-head"><div><h2 class="panel-title">Custo por veículo</h2><p class="panel-subtitle">Distribuição do investimento.</p></div></div>
        <div class="donut-wrap"><div class="donut-chart" style="--donut:${donutBackground(donutItems, donutTotal)}"><div class="donut-center"><strong>${state.vehicles.length}</strong><span>veículos</span></div></div></div>
        <div class="report-vehicle-list">
          ${vehicleData.length ? vehicleData.map(item => `<div class="report-vehicle-row"><i class="report-vehicle-dot" style="--c:${item.color}"></i><span class="report-vehicle-name">${escapeHTML(item.vehicle.name)}</span><span class="report-vehicle-value">${money0(item.total)}</span><span class="report-vehicle-pct">${total > 0 ? Math.round((item.total / total) * 100) : 0}%</span></div>`).join('') : `<div class="empty-mini">Sem dados para exibir.</div>`}
        </div>
      </section>
    </div>

    <div class="report-grid">
      <section class="panel">
        <div class="panel-head"><div><h2 class="panel-title">Gastos por tipo de serviço</h2><p class="panel-subtitle">Os serviços que mais impactam seu orçamento.</p></div></div>
        <div class="category-list">
          ${types.length ? types.map((item, index) => `<div class="category-item"><div class="category-top"><span class="category-name"><i style="--cat-color:${CHART_COLORS[index % CHART_COLORS.length]}"></i>${escapeHTML(item.label)}</span><span class="category-val">${money0(item.cost)} · ${total ? Math.round((item.cost / total) * 100) : 0}%</span></div><div class="category-bar"><span style="width:${Math.max((item.cost / maxType) * 100, 3)}%;--cat-color:${CHART_COLORS[index % CHART_COLORS.length]}"></span></div></div>`).join('') : `<div class="empty-mini">Nenhum gasto registrado ainda.</div>`}
        </div>
      </section>
      <section class="panel">
        <div class="panel-head"><div><h2 class="panel-title">Desempenho por veículo</h2><p class="panel-subtitle">Quilometragem e custo acumulado.</p></div></div>
        <div class="report-table-stats">
          ${vehicleData.length ? vehicleData.map(item => `<div class="vehicle-performance-row"><span class="performance-car">${icon('car')}</span><span class="performance-name"><strong>${escapeHTML(item.vehicle.name)}</strong><span>${number(item.vehicle.mileage)} km · ${item.records.length} serviços</span></span><span class="performance-bar"><span style="width:${Math.max((item.total / maxVehicle) * 100, 4)}%"></span></span><span class="performance-value">${money0(item.total)}</span></div>`).join('') : `<div class="empty-mini">${icon('car')}<br>Nenhum veículo cadastrado ainda.<br><button class="link-btn" data-action="new-vehicle" style="margin-top:6px">${icon('plus')}Cadastrar veículo</button></div>`}
        </div>
      </section>
    </div>

    ${topType ? `<div class="insight-banner"><span class="insight-icon">${icon('sparkles')}</span><div><strong>Insight AutoControl</strong><p><b>${escapeHTML(topType.label)}</b> representa ${topPercent}% do seu investimento em manutenção. ${topPercent >= 40 ? 'Vale acompanhar de perto os próximos serviços desse tipo.' : 'Seus gastos estão bem distribuídos entre os tipos de serviço.'}</p></div><span class="pill">${icon('trend-up')}${money0(topType.cost)}</span></div>` : ''}`;
}

/* ============================================================
   Modais e formulários
   ============================================================ */
function modalHeader(iconName, title, subtitle, danger = false) {
  return `<div class="modal-head">
    <span class="modal-head-icon ${danger ? 'danger' : ''}">${icon(iconName)}</span>
    <div class="modal-head-copy"><h2>${escapeHTML(title)}</h2><p>${escapeHTML(subtitle)}</p></div>
    <button class="modal-close" type="button" data-close aria-label="Fechar">${icon('x')}</button>
  </div>`;
}
function mountModal(content, options = {}) {
  const root = document.getElementById('modalRoot');
  root.innerHTML = `<div class="modal-backdrop" data-close><section class="modal ${options.size === 'wide' ? 'modal--wide' : options.size === 'small' ? 'modal--small' : ''}" role="dialog" aria-modal="true" aria-labelledby="modalTitle">${content}</section></div>`;
  document.body.classList.add('modal-open');
  setTimeout(() => {
    const focusTarget = root.querySelector('input:not([type="hidden"]), select, textarea, button:not([data-close])');
    if (focusTarget) focusTarget.focus({ preventScroll: true });
  }, 60);
}
function closeModal() {
  const root = document.getElementById('modalRoot');
  if (root) root.innerHTML = '';
  document.body.classList.remove('modal-open');
  pendingConfirmation = null;
}
function optionsHTML(values, selected, escapeValues = true) {
  return values.map(value => `<option value="${escapeValues ? escapeHTML(value) : value}" ${String(value) === String(selected) ? 'selected' : ''}>${escapeHTML(value)}</option>`).join('');
}
function showFormError(form, message) {
  const box = form.querySelector('.form-error');
  if (!box) return;
  box.innerHTML = `${icon('alert')}<span>${escapeHTML(message)}</span>`;
  box.classList.add('is-visible');
  box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}
function clearFormError(form) {
  const box = form.querySelector('.form-error');
  if (box) { box.classList.remove('is-visible'); box.innerHTML = ''; }
}

function openVehicleForm(id = '') {
  const vehicle = id ? getVehicle(id) : null;
  const editing = Boolean(vehicle);
  const value = (key, fallback = '') => escapeHTML(vehicle?.[key] ?? fallback);
  const currentYear = new Date().getFullYear();
  const colors = Object.keys(VEHICLE_COLORS);
  if (vehicle?.color && !colors.includes(vehicle.color)) colors.push(vehicle.color);
  const fuelTypes = ['Gasolina', 'Etanol', 'Flex', 'Diesel', 'GNV', 'Híbrido', 'Elétrico'];
  const body = `<form id="vehicleForm" data-id="${editing ? escapeHTML(vehicle.id) : ''}" novalidate>
    <div class="form-error" role="alert"></div>
    <div class="form-section">
      <p class="form-section-title">${icon('car')}Identificação do veículo</p>
      <div class="form-grid">
        <div class="field field--full"><label for="vName">Nome do veículo <b>*</b></label><input id="vName" name="name" required maxlength="60" placeholder="Ex.: Meu carro do dia a dia" value="${value('name')}" autocomplete="off"><small>Um apelido ajuda a identificar o veículo rapidamente.</small></div>
        <div class="field"><label for="vBrand">Marca <b>*</b></label><input id="vBrand" name="brand" required maxlength="40" placeholder="Ex.: Volkswagen" value="${value('brand')}"></div>
        <div class="field"><label for="vModel">Modelo <b>*</b></label><input id="vModel" name="model" required maxlength="50" placeholder="Ex.: T-Cross" value="${value('model')}"></div>
        <div class="field"><label for="vYear">Ano <b>*</b></label><input id="vYear" name="year" required type="number" min="1950" max="${currentYear + 1}" step="1" placeholder="${currentYear}" value="${value('year')}"></div>
        <div class="field"><label for="vPlate">Placa <b>*</b></label><input id="vPlate" name="plate" required maxlength="10" placeholder="ABC1D23" value="${value('plate')}" style="text-transform:uppercase" autocomplete="off"></div>
        <div class="field"><label for="vColor">Cor <b>*</b></label><select id="vColor" name="color" required><option value="">Selecione...</option>${optionsHTML(colors, vehicle?.color || '')}</select></div>
        <div class="field"><label for="vMileage">Quilometragem atual <b>*</b></label><input id="vMileage" name="mileage" required type="number" min="0" step="1" placeholder="0" value="${value('mileage', '')}"></div>
        <div class="field"><label for="vFuel">Tipo de combustível <b>*</b></label><select id="vFuel" name="fuel" required><option value="">Selecione...</option>${optionsHTML(fuelTypes, vehicle?.fuel || '')}</select></div>
        <div class="field"><label for="vAcquisition">Data de aquisição <b>*</b></label><input id="vAcquisition" name="acquisition" required type="date" value="${value('acquisitionDate', todayISO())}"></div>
      </div>
    </div>
    <div class="form-section">
      <p class="form-section-title">${icon('shield')}Documentos e lembretes <span style="font-weight:500;text-transform:none;letter-spacing:0;color:#a2afbd">(opcional)</span></p>
      <div class="form-grid">
        <div class="field"><label for="vInsurance">Vencimento do seguro</label><input id="vInsurance" name="insuranceDue" type="date" value="${value('insuranceDue')}"><small>Aparecerá nos alertas 30 dias antes.</small></div>
        <div class="field"><label for="vLicensing">Vencimento do licenciamento</label><input id="vLicensing" name="licensingDue" type="date" value="${value('licensingDue')}"><small>Mantenha os documentos sempre em ordem.</small></div>
      </div>
      <div class="info-note">${icon('shield')}<span>Os dados ficam salvos somente neste navegador. Nenhuma informação é enviada para servidores.</span></div>
    </div>
  </form>`;
  const footer = `<div class="modal-footer"><span class="footer-hint">${editing ? 'Última atualização salva localmente' : 'Os campos com * são obrigatórios'}</span><button type="button" class="btn btn-secondary" data-close>Cancelar</button><button type="submit" form="vehicleForm" class="btn btn-primary">${icon('check')}${editing ? 'Salvar alterações' : 'Cadastrar veículo'}</button></div>`;
  mountModal(modalHeader('car', editing ? 'Editar veículo' : 'Cadastrar veículo', editing ? 'Atualize os dados e documentos deste veículo.' : 'Adicione um novo veículo à sua frota.') + `<div class="modal-body">${body}</div>` + footer);
}

function openMaintenanceForm(id = '', preselectVehicleId = '') {
  if (!state.vehicles.length) {
    showToast('Cadastre um veículo primeiro', 'Toda manutenção precisa estar vinculada a um veículo.', 'error');
    openVehicleForm();
    return;
  }
  const record = id ? getMaintenance(id) : null;
  const editing = Boolean(record);
  const selectedVehicle = getVehicle(record?.vehicleId || preselectVehicleId) || state.vehicles[0];
  const value = (key, fallback = '') => escapeHTML(record?.[key] ?? fallback);
  const vehicleOptions = state.vehicles.map(v => `<option value="${escapeHTML(v.id)}" ${v.id === selectedVehicle.id ? 'selected' : ''}>${escapeHTML(v.name)} · ${escapeHTML(v.plate)}</option>`).join('');
  const typeOptions = Object.entries(TYPES).map(([key, meta]) => `<option value="${key}" ${record?.type === key ? 'selected' : ''}>${escapeHTML(meta.label)}</option>`).join('');
  const body = `<form id="maintenanceForm" data-id="${editing ? escapeHTML(record.id) : ''}" novalidate>
    <div class="form-error" role="alert"></div>
    <div class="form-section">
      <p class="form-section-title">${icon('wrench')}Informações do serviço</p>
      <div class="form-grid">
        <div class="field"><label for="mVehicle">Veículo <b>*</b></label><select id="mVehicle" name="vehicleId" required>${vehicleOptions}</select><small id="mVehicleHint">${escapeHTML(`${selectedVehicle.brand} ${selectedVehicle.model} · ${selectedVehicle.plate} · ${number(selectedVehicle.mileage)} km`)}</small></div>
        <div class="field"><label for="mType">Tipo de manutenção <b>*</b></label><select id="mType" name="type" required>${typeOptions}</select></div>
        <div class="field field--full"><label for="mDescription">Descrição do serviço <b>*</b></label><input id="mDescription" name="description" required maxlength="100" placeholder="Ex.: Troca de óleo e filtros" value="${value('description')}" autocomplete="off"></div>
        <div class="field"><label for="mDate">Data da manutenção <b>*</b></label><input id="mDate" name="date" required type="date" value="${value('date', todayISO())}"></div>
        <div class="field"><label for="mMileage">Quilometragem <b>*</b></label><input id="mMileage" name="mileage" required type="number" min="0" step="1" placeholder="${selectedVehicle.mileage}" value="${value('mileage', editing ? '' : selectedVehicle.mileage)}"></div>
        <div class="field"><label for="mCost">Valor gasto <b>*</b></label><div class="input-money"><span>R$</span><input id="mCost" name="cost" required type="number" min="0" step="0.01" placeholder="0,00" value="${value('cost', '')}"></div></div>
        <div class="field"><label for="mShop">Oficina responsável <b>*</b></label><input id="mShop" name="shop" required maxlength="80" placeholder="Ex.: Oficina Central" value="${value('shop')}" autocomplete="off"></div>
        <div class="field"><label for="mNextReview">Próxima revisão</label><input id="mNextReview" name="nextReview" type="date" value="${value('nextReview')}"><small>Opcional. Gera um alerta automático.</small></div>
        <div class="field"><label for="mNextLabel">Lembrete</label><div class="vehicle-picker-preview" style="min-height:36px;background:#fafcfe;border:1px solid #eef3f8;border-radius:8px;padding:7px 9px">${icon('bell')}Aviso 30 dias antes do vencimento</div></div>
        <div class="field field--full"><label for="mNotes">Observações</label><textarea id="mNotes" name="notes" maxlength="400" placeholder="Detalhes do serviço, peças substituídas, garantia...">${value('notes')}</textarea></div>
      </div>
      <div class="info-note">${icon('clock')}<span>Registrar a quilometragem também atualiza o hodômetro do veículo, caso seja maior que o valor atual.</span></div>
    </div>
  </form>`;
  const footer = `<div class="modal-footer"><span class="footer-hint">${editing ? 'Edite as informações deste serviço' : 'O registro entra imediatamente no histórico'}</span><button type="button" class="btn btn-secondary" data-close>Cancelar</button><button type="submit" form="maintenanceForm" class="btn btn-primary">${icon('check')}${editing ? 'Salvar alterações' : 'Salvar manutenção'}</button></div>`;
  mountModal(modalHeader('wrench', editing ? 'Editar manutenção' : 'Nova manutenção', editing ? 'Ajuste os detalhes do serviço já registrado.' : 'Registre o serviço para manter o histórico em dia.') + `<div class="modal-body">${body}</div>` + footer);
}

function saveVehicle(form) {
  clearFormError(form);
  if (!form.reportValidity()) return;
  const data = new FormData(form);
  const id = form.dataset.id;
  const year = Number(data.get('year'));
  const mileage = Number(data.get('mileage'));
  const currentYear = new Date().getFullYear();
  if (!Number.isFinite(year) || year < 1950 || year > currentYear + 1) { showFormError(form, 'Informe um ano de fabricação válido.'); return; }
  if (!Number.isFinite(mileage) || mileage < 0) { showFormError(form, 'A quilometragem não pode ser negativa.'); return; }
  const plateValue = String(data.get('plate') || '').toUpperCase().replace(/\s+/g, '');
  if (plateValue.length < 6) { showFormError(form, 'Confira a placa informada. Ela parece incompleta.'); return; }
  const duplicate = state.vehicles.find(v => v.plate && v.plate.toUpperCase().replace(/\s+/g, '') === plateValue && v.id !== id);
  if (duplicate) { showFormError(form, `A placa ${plateValue} já está cadastrada em “${duplicate.name}”.`); return; }
  const vehicleData = {
    name: String(data.get('name') || '').trim(),
    brand: String(data.get('brand') || '').trim(),
    model: String(data.get('model') || '').trim(),
    year, plate: plateValue, color: String(data.get('color') || ''), mileage,
    fuel: String(data.get('fuel') || ''),
    acquisitionDate: String(data.get('acquisition') || ''),
    insuranceDue: String(data.get('insuranceDue') || ''),
    licensingDue: String(data.get('licensingDue') || '')
  };
  if (id) {
    const index = state.vehicles.findIndex(v => v.id === id);
    if (index === -1) { showFormError(form, 'Este veículo não foi encontrado. Feche e tente novamente.'); return; }
    state.vehicles[index] = { ...state.vehicles[index], ...vehicleData, updatedAt: new Date().toISOString() };
    persist(); closeModal(); renderCurrentView();
    showToast('Veículo atualizado', `${vehicleData.name} foi atualizado com sucesso.`);
  } else {
    state.vehicles.push({ id: uid('v'), ...vehicleData, createdAt: new Date().toISOString() });
    persist(); closeModal(); renderCurrentView();
    showToast('Veículo cadastrado', `${vehicleData.name} já faz parte da sua frota.`);
  }
  updateNotificationBadge();
}

function saveMaintenance(form) {
  clearFormError(form);
  if (!form.reportValidity()) return;
  const data = new FormData(form);
  const id = form.dataset.id;
  const vehicleId = String(data.get('vehicleId') || '');
  const vehicle = getVehicle(vehicleId);
  if (!vehicle) { showFormError(form, 'Selecione um veículo válido para esta manutenção.'); return; }
  const mileage = Number(data.get('mileage'));
  const cost = Number(data.get('cost'));
  if (!Number.isFinite(mileage) || mileage < 0) { showFormError(form, 'Informe uma quilometragem válida.'); return; }
  if (!Number.isFinite(cost) || cost < 0) { showFormError(form, 'Informe um valor válido para o serviço.'); return; }
  const recordData = {
    vehicleId, type: String(data.get('type') || 'outros'),
    description: String(data.get('description') || '').trim(),
    date: String(data.get('date') || ''), mileage, cost,
    shop: String(data.get('shop') || '').trim(),
    nextReview: String(data.get('nextReview') || ''),
    notes: String(data.get('notes') || '').trim()
  };
  if (id) {
    const index = state.maintenances.findIndex(m => m.id === id);
    if (index === -1) { showFormError(form, 'Esta manutenção não foi encontrada. Feche e tente novamente.'); return; }
    state.maintenances[index] = { ...state.maintenances[index], ...recordData, updatedAt: new Date().toISOString() };
    showToast('Manutenção atualizada', 'Os dados do serviço foram salvos.');
  } else {
    state.maintenances.push({ id: uid('m'), ...recordData, createdAt: new Date().toISOString() });
    showToast('Manutenção registrada', `${recordData.description} foi adicionada ao histórico.`);
  }
  if (mileage > Number(vehicle.mileage || 0)) vehicle.mileage = mileage;
  vehicle.updatedAt = new Date().toISOString();
  persist(); closeModal(); renderCurrentView(); updateNotificationBadge();
}

function openProfileForm() {
  const body = `<form id="profileForm" novalidate>
    <div class="form-error" role="alert"></div>
    <div class="form-grid">
      <div class="field field--full"><label for="profileName">Seu nome <b>*</b></label><input id="profileName" name="name" required maxlength="60" value="${escapeHTML(state.profile?.name || '')}"></div>
      <div class="field field--full"><label for="profileEmail">E-mail</label><input id="profileEmail" name="email" type="email" maxlength="100" value="${escapeHTML(state.profile?.email || '')}" placeholder="voce@email.com"></div>
    </div>
    <div class="info-note">${icon('user')}<span>Este perfil é usado apenas para personalizar a experiência no AutoControl. Nada é compartilhado.</span></div>
  </form>`;
  mountModal(modalHeader('user', 'Meu perfil', 'Personalize como seu nome aparece no AutoControl.') + `<div class="modal-body">${body}</div>
    <div class="modal-footer"><button type="button" class="btn btn-secondary" data-close>Cancelar</button><button type="submit" form="profileForm" class="btn btn-primary">${icon('check')}Salvar perfil</button></div>`, { size: 'small' });
}
function saveProfile(form) {
  clearFormError(form);
  if (!form.reportValidity()) return;
  const data = new FormData(form);
  const name = String(data.get('name') || '').trim();
  if (!name) { showFormError(form, 'Informe seu nome.'); return; }
  state.profile = { ...(state.profile || {}), name, email: String(data.get('email') || '').trim() };
  persist(); closeModal(); syncIdentity(); renderCurrentView();
  showToast('Perfil atualizado', 'Suas preferências foram salvas neste navegador.');
}

function askDeleteVehicle(id) {
  const vehicle = getVehicle(id);
  if (!vehicle) return;
  const count = maintenancesOf(id).length;
  const content = `<div class="modal-body"><div class="confirm-copy">
    <div class="confirm-icon">${icon('trash')}</div>
    <h3>Excluir “${escapeHTML(vehicle.name)}”?</h3>
    <p>Esta ação remove o veículo da sua frota e não pode ser desfeita.</p>
    ${count ? `<div class="confirm-detail">${icon('alert')}<span>${count} ${count === 1 ? 'manutenção vinculada também será excluída' : 'manutenções vinculadas também serão excluídas'} do histórico.</span></div>` : ''}
  </div></div>
  <div class="modal-footer"><button type="button" class="btn btn-secondary" data-close>Cancelar</button><button type="button" class="btn btn-danger" data-action="confirm-pending">${icon('trash')}Excluir veículo</button></div>`;
  pendingConfirmation = () => {
    state.vehicles = state.vehicles.filter(v => v.id !== id);
    state.maintenances = state.maintenances.filter(m => m.vehicleId !== id);
    if (ui.historyVehicle === id) ui.historyVehicle = 'all';
    if (ui.vehicleStatus !== 'all' && !state.vehicles.length) ui.vehicleStatus = 'all';
    persist(); closeModal(); renderCurrentView(); updateNotificationBadge();
    showToast('Veículo excluído', `${vehicle.name} foi removido da sua frota.`);
  };
  mountModal(modalHeader('trash', 'Confirmar exclusão', 'Revise antes de continuar.', true) + content, { size: 'small' });
}
function askDeleteMaintenance(id) {
  const record = getMaintenance(id);
  if (!record) return;
  const vehicle = getVehicle(record.vehicleId);
  const content = `<div class="modal-body"><div class="confirm-copy">
    <div class="confirm-icon">${icon('trash')}</div>
    <h3>Excluir esta manutenção?</h3>
    <p>O registro “${escapeHTML(record.description)}” será removido do histórico.</p>
    <div class="confirm-detail">${icon('car')}<span>${escapeHTML(vehicle?.name || 'Veículo removido')} · ${formatDate(record.date)} · ${money(record.cost)}</span></div>
  </div></div>
  <div class="modal-footer"><button type="button" class="btn btn-secondary" data-close>Cancelar</button><button type="button" class="btn btn-danger" data-action="confirm-pending">${icon('trash')}Excluir registro</button></div>`;
  pendingConfirmation = () => {
    state.maintenances = state.maintenances.filter(m => m.id !== id);
    persist(); closeModal(); renderCurrentView(); updateNotificationBadge();
    showToast('Manutenção excluída', 'O registro foi removido do histórico.');
  };
  mountModal(modalHeader('trash', 'Confirmar exclusão', 'Revise antes de continuar.', true) + content, { size: 'small' });
}

/* ============================================================
   Detalhes
   ============================================================ */
function docStatus(date) {
  const days = daysUntil(date);
  if (days === null) return { label: 'Sem data', cls: 'pill--neutral' };
  if (days < 0) return { label: 'Vencido', cls: 'pill--danger' };
  if (days <= 30) return { label: relativeDue(date).text, cls: 'pill--warning' };
  return { label: 'Em dia', cls: 'pill--success' };
}
function openVehicleDetails(id) {
  const vehicle = getVehicle(id);
  if (!vehicle) return;
  const schedule = getSchedules().find(s => s.vehicle.id === id);
  const records = maintenancesOf(id);
  const status = vehicleStatus(vehicle);
  const docs = getDocs(vehicle);
  const body = `<div class="details-vehicle-hero" style="--hero-bg:linear-gradient(115deg, ${lighten(colorHex(vehicle.color), .82)}, #f9fcff)">
    ${carArt(vehicle, 'details-car-art')}
    <div class="details-hero-copy">
      <span class="pill ${status.cls}" style="margin-bottom:7px"><i class="dot"></i>${escapeHTML(status.label)}</span>
      <h2>${escapeHTML(vehicle.name)}</h2>
      <p>${vehicleDisplay(vehicle)} · ${escapeHTML(vehicle.year)} · ${escapeHTML(vehicle.color)}</p>
      <span class="plate-tag"><i></i><span>${plate(vehicle)}</span></span>
    </div>
  </div>
  <div class="details-grid">
    <div class="detail-item">${icon('gauge')}<div><span>Quilometragem atual</span><strong>${number(vehicle.mileage)} km</strong></div></div>
    <div class="detail-item">${icon('fuel')}<div><span>Combustível</span><strong>${escapeHTML(vehicle.fuel)}</strong></div></div>
    <div class="detail-item">${icon('calendar')}<div><span>Data de aquisição</span><strong>${formatDate(vehicle.acquisitionDate)}</strong></div></div>
    <div class="detail-item">${icon('wrench')}<div><span>Serviços registrados</span><strong>${records.length} ${records.length === 1 ? 'manutenção' : 'manutenções'}</strong></div></div>
    <div class="detail-item">${icon('clock')}<div><span>Próxima revisão</span><strong>${schedule ? formatDate(schedule.record.nextReview) : 'Não agendada'}</strong></div></div>
    <div class="detail-item">${icon('coins')}<div><span>Investimento total</span><strong>${money(totalMaintenanceCost(records))}</strong></div></div>
  </div>
  <div class="details-section">
    <div class="details-section-title"><h3>Documentos</h3></div>
    ${docs.length ? docs.map(doc => {
      const stateDoc = docStatus(doc.date);
      return `<div class="doc-detail-row"><span class="doc-detail-name">${icon(doc.icon)}${escapeHTML(doc.label)}</span><span class="doc-detail-right">${formatDate(doc.date)}<span class="pill ${stateDoc.cls}">${escapeHTML(stateDoc.label)}</span></span></div>`;
    }).join('') : `<div class="info-note" style="margin-top:0">${icon('file')}<span>Nenhum documento cadastrado. Edite o veículo para adicionar as datas.</span></div>`}
  </div>
  <div class="details-section">
    <div class="details-section-title"><h3>Últimas manutenções</h3><button class="link-btn" data-action="go-history">Ver histórico ${icon('arrow-right')}</button></div>
    ${records.length ? `<div class="detail-services">${records.slice(0, 4).map(record => `<div class="detail-service" data-action="open-maintenance" data-id="${escapeHTML(record.id)}" style="cursor:pointer">${typeIcon(record.type)}<div class="detail-service-copy"><strong>${escapeHTML(record.description)}</strong><span>${formatDate(record.date)} · ${escapeHTML(record.shop || 'Oficina não informada')}</span></div><span class="detail-service-value">${money(record.cost)}</span></div>`).join('')}</div>` : `<div class="empty-mini">${icon('wrench')}<br>Nenhuma manutenção registrada.</div>`}
  </div>`;
  const footer = `<div class="modal-footer"><button type="button" class="btn btn-danger-soft" data-action="delete-vehicle" data-id="${escapeHTML(vehicle.id)}" style="margin-right:auto">${icon('trash')}Excluir</button><button type="button" class="btn btn-secondary" data-action="edit-vehicle" data-id="${escapeHTML(vehicle.id)}">${icon('edit')}Editar</button><button type="button" class="btn btn-primary" data-action="new-maintenance-vehicle" data-id="${escapeHTML(vehicle.id)}">${icon('wrench')}Registrar manutenção</button></div>`;
  mountModal(modalHeader('car', 'Detalhes do veículo', 'Informações completas, documentos e histórico recente.') + `<div class="modal-body">${body}</div>` + footer, { size: 'wide' });
}
function openMaintenanceDetails(id) {
  const record = getMaintenance(id);
  if (!record) return;
  const vehicle = getVehicle(record.vehicleId);
  const meta = typeMeta(record.type);
  const due = record.nextReview ? relativeDue(record.nextReview) : null;
  const body = `<div class="maintenance-detail-head">
    ${typeIcon(record.type)}
    <div class="maintenance-detail-copy"><h3>${escapeHTML(record.description)}</h3><p>${escapeHTML(meta.label)} · <b>${escapeHTML(vehicle?.name || 'Veículo removido')}</b>${vehicle ? ` · ${escapeHTML(vehicle.plate)}` : ''}</p></div>
    <span class="pill pill--neutral">${money(record.cost)}</span>
  </div>
  <div class="details-grid">
    <div class="detail-item">${icon('car')}<div><span>Veículo</span><strong>${escapeHTML(vehicle?.name || 'Veículo removido')}</strong></div></div>
    <div class="detail-item">${icon('calendar')}<div><span>Data do serviço</span><strong>${formatDate(record.date)}</strong></div></div>
    <div class="detail-item">${icon('gauge')}<div><span>Quilometragem</span><strong>${number(record.mileage)} km</strong></div></div>
    <div class="detail-item">${icon('coins')}<div><span>Valor gasto</span><strong>${money(record.cost)}</strong></div></div>
    <div class="detail-item">${icon('pin')}<div><span>Oficina responsável</span><strong>${escapeHTML(record.shop || 'Não informada')}</strong></div></div>
    <div class="detail-item">${icon('clock')}<div><span>Próxima revisão</span><strong>${record.nextReview ? formatDate(record.nextReview) : 'Não agendada'}</strong></div></div>
  </div>
  ${due ? `<div class="doc-detail-row" style="margin-top:12px"><span class="doc-detail-name">${icon(due.cls === 'due' ? 'alert' : 'bell')}Lembrete de próxima revisão</span><span class="doc-detail-right"><span class="pill ${due.cls === 'due' ? 'pill--danger' : due.cls === 'soon' ? 'pill--warning' : 'pill--success'}">${escapeHTML(due.text)}</span></span></div>` : ''}
  <div class="detail-note-box"><strong>Observações</strong>${record.notes ? escapeHTML(record.notes) : 'Nenhuma observação registrada para este serviço.'}</div>`;
  const footer = `<div class="modal-footer"><button type="button" class="btn btn-danger-soft" data-action="delete-maintenance" data-id="${escapeHTML(record.id)}" style="margin-right:auto">${icon('trash')}Excluir</button><button type="button" class="btn btn-secondary" data-close>Fechar</button><button type="button" class="btn btn-primary" data-action="edit-maintenance" data-id="${escapeHTML(record.id)}">${icon('edit')}Editar serviço</button></div>`;
  mountModal(modalHeader('wrench', 'Detalhes da manutenção', 'Confira as informações registradas para este serviço.') + `<div class="modal-body">${body}</div>` + footer);
}

function openHelpModal() {
  const body = `<div class="modal-body">
    <div class="help-modal-section"><span class="help-modal-num">1</span><div><strong>Cadastre seus veículos</strong><p>Adicione nome, placa, quilometragem e os vencimentos de seguro e licenciamento.</p></div></div>
    <div class="help-modal-section"><span class="help-modal-num">2</span><div><strong>Registre cada manutenção</strong><p>Informe o serviço, valor, oficina e quando a próxima revisão deve acontecer.</p></div></div>
    <div class="help-modal-section"><span class="help-modal-num">3</span><div><strong>Receba alertas</strong><p>Revisões e documentos próximos do vencimento aparecem no painel e no sino de notificações.</p></div></div>
    <div class="help-modal-section"><span class="help-modal-num">4</span><div><strong>Acompanhe seus gastos</strong><p>Use as telas de histórico e relatórios para entender o custo real da sua frota.</p></div></div>
    <div class="info-note">${icon('shield')}<span>Seus dados são armazenados apenas no LocalStorage deste navegador. Faça backup pelo botão “Exportar CSV”.</span></div>
  </div>
  <div class="modal-footer"><button type="button" class="btn btn-primary" data-close>Entendi</button></div>`;
  mountModal(modalHeader('help', 'Como funciona o AutoControl', 'Em quatro passos, sua frota fica sob controle.') + body, { size: 'small' });
}

/* ============================================================
   Notificações, busca e exportação
   ============================================================ */
function closeNotifications() {
  notificationOpen = false;
  const popover = document.getElementById('notifPopover');
  const button = document.getElementById('notificationBtn');
  if (popover) popover.classList.remove('is-open');
  if (button) button.setAttribute('aria-expanded', 'false');
}
function renderNotifications() {
  const popover = document.getElementById('notifPopover');
  if (!popover) return;
  const alerts = getAllAlerts();
  const overdue = overdueSchedules().length;
  popover.innerHTML = `<div class="notif-head"><h3>Notificações</h3><span>${alerts.length ? `${alerts.length} ${alerts.length === 1 ? 'alerta ativo' : 'alertas ativos'}` : 'Tudo em dia'}</span></div>
    <div class="notif-list">
      ${alerts.length ? alerts.map(alert => `<button class="notif-item" data-action="open-alert" data-kind="${alert.kind}" data-id="${escapeHTML(alert.kind === 'document' ? alert.vehicleId : alert.idRecord)}">
        <span class="notif-item-icon ${alert.severity === 'danger' ? 'danger' : ''}">${icon(alert.kind === 'document' ? 'file' : alert.severity === 'danger' ? 'alert' : 'clock')}</span>
        <span class="notif-item-copy"><strong>${escapeHTML(alert.title)}</strong><span>${escapeHTML(alert.detail)}</span></span>
        <span class="row-arrow">${icon('chevron-right')}</span>
      </button>`).join('') : `<div class="notif-empty">${icon('check-circle')}<br>Nenhum alerta por aqui.<br>Revisões e documentos estão em dia.</div>`}
    </div>
    <div class="notif-footer"><button class="link-btn" data-view="manutencoes">${overdue ? 'Ver pendências na central' : 'Abrir central de manutenções'} ${icon('arrow-right')}</button></div>`;
}
function toggleNotifications() {
  notificationOpen = !notificationOpen;
  const popover = document.getElementById('notifPopover');
  const button = document.getElementById('notificationBtn');
  if (!popover || !button) return;
  if (notificationOpen) {
    renderNotifications();
    closeSearch();
    popover.classList.add('is-open');
    button.setAttribute('aria-expanded', 'true');
  } else {
    popover.classList.remove('is-open');
    button.setAttribute('aria-expanded', 'false');
  }
}
function closeSearch() {
  const results = document.getElementById('searchResults');
  const input = document.getElementById('globalSearch');
  if (results) { results.classList.remove('is-open'); results.innerHTML = ''; }
  if (input) input.setAttribute('aria-expanded', 'false');
}
function updateGlobalSearch(query) {
  const results = document.getElementById('searchResults');
  if (!results) return;
  const needle = normalize(query);
  if (!needle) { closeSearch(); return; }
  const vehicles = state.vehicles.filter(v => normalize(`${v.name} ${v.brand} ${v.model} ${v.plate} ${v.year} ${v.color}`).includes(needle)).slice(0, 4);
  const records = [...state.maintenances]
    .filter(record => {
      const vehicle = getVehicle(record.vehicleId);
      return normalize(`${record.description} ${record.shop} ${typeMeta(record.type).label} ${vehicle?.name || ''} ${vehicle?.plate || ''}`).includes(needle);
    })
    .sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 4);
  let html = '';
  if (vehicles.length) {
    html += `<div class="search-result-label">Veículos</div>`;
    html += vehicles.map(v => `<button class="search-result" data-action="search-vehicle" data-id="${escapeHTML(v.id)}">
      <span class="search-result-icon">${icon('car')}</span>
      <span class="search-result-copy"><strong>${escapeHTML(v.name)}</strong><span>${escapeHTML(v.brand)} ${escapeHTML(v.model)} · ${plate(v)}</span></span>
      <span class="row-arrow">${icon('chevron-right')}</span>
    </button>`).join('');
  }
  if (records.length) {
    html += `<div class="search-result-label">Manutenções</div>`;
    html += records.map(record => {
      const vehicle = getVehicle(record.vehicleId);
      return `<button class="search-result" data-action="search-maintenance" data-id="${escapeHTML(record.id)}">
        <span class="search-result-icon" style="background:${typeMeta(record.type).bg};color:${typeMeta(record.type).tint}">${icon(typeMeta(record.type).icon)}</span>
        <span class="search-result-copy"><strong>${escapeHTML(record.description)}</strong><span>${escapeHTML(vehicle?.name || 'Veículo')} · ${formatDate(record.date)}</span></span>
        <span class="row-arrow">${icon('chevron-right')}</span>
      </button>`;
    }).join('');
  }
  if (!vehicles.length && !records.length) {
    html = `<div class="search-empty">Nenhum resultado para “${escapeHTML(query)}”.<br>Tente buscar por placa, veículo ou serviço.</div>`;
  } else {
    html += `<div style="padding:4px 7px 3px;border-top:1px solid #f1f4f8;margin-top:4px"><button class="link-btn" data-action="search-all" style="width:100%;justify-content:center;padding:7px">Ver todos os resultados ${icon('arrow-right')}</button></div>`;
  }
  results.innerHTML = html;
  results.classList.add('is-open');
  const input = document.getElementById('globalSearch');
  if (input) input.setAttribute('aria-expanded', 'true');
}
function exportCurrentCSV() {
  let records = [...state.maintenances];
  let label = 'todas as manutenções';
  if (currentView === 'historico') {
    records = historyFiltered();
    label = 'histórico filtrado';
  }
  records.sort((a, b) => String(b.date).localeCompare(String(a.date)));
  if (!records.length) {
    showToast('Nada para exportar', 'Não há manutenções nos filtros atuais.', 'error');
    return;
  }
  const header = ['Veículo', 'Marca', 'Modelo', 'Placa', 'Tipo', 'Descrição', 'Data', 'Quilometragem', 'Valor (R$)', 'Oficina', 'Próxima revisão', 'Observações'];
  const rows = records.map(record => {
    const vehicle = getVehicle(record.vehicleId);
    return [
      vehicle?.name || 'Veículo removido', vehicle?.brand || '', vehicle?.model || '', vehicle?.plate || '',
      typeMeta(record.type).label, record.description, record.date, record.mileage,
      Number(record.cost || 0).toFixed(2).replace('.', ','), record.shop || '', record.nextReview || '', record.notes || ''
    ];
  });
  const csvCell = value => `"${String(value ?? '').replace(/"/g, '""').replace(/\r?\n/g, ' ')}"`;
  const csv = '\uFEFF' + [header, ...rows].map(row => row.map(csvCell).join(';')).join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `autocontrol-manutencoes-${todayISO()}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast('Relatório exportado', `O CSV com ${records.length} ${records.length === 1 ? 'registro' : 'registros'} (${label}) foi gerado.`);
}

/* ============================================================
   Eventos e inicialização
   ============================================================ */
function closeMobileSidebar() {
  document.body.classList.remove('sidebar-open');
  const button = document.getElementById('mobileMenuBtn');
  if (button) button.setAttribute('aria-expanded', 'false');
}
function openMobileSidebar() {
  document.body.classList.add('sidebar-open');
  const button = document.getElementById('mobileMenuBtn');
  if (button) button.setAttribute('aria-expanded', 'true');
  closeNotifications();
  closeSearch();
}
function handleDocumentClick(event) {
  const target = event.target;
  const closeTrigger = target.closest('[data-close]:not(.modal-backdrop)');
  if (closeTrigger || target.classList.contains('modal-backdrop')) {
    closeModal();
    return;
  }
  const navigation = target.closest('[data-view]');
  if (navigation) {
    event.preventDefault();
    setView(navigation.dataset.view);
    return;
  }
  const actionNode = target.closest('[data-action]');
  if (actionNode) {
    event.preventDefault();
    const action = actionNode.dataset.action;
    const id = actionNode.dataset.id;
    switch (action) {
      case 'new-vehicle': openVehicleForm(); break;
      case 'new-maintenance': openMaintenanceForm(); break;
      case 'new-maintenance-vehicle': openMaintenanceForm('', id); break;
      case 'view-vehicle': openVehicleDetails(id); break;
      case 'edit-vehicle': openVehicleForm(id); break;
      case 'delete-vehicle': askDeleteVehicle(id); break;
      case 'open-maintenance': openMaintenanceDetails(id); break;
      case 'edit-maintenance': openMaintenanceForm(id); break;
      case 'delete-maintenance': askDeleteMaintenance(id); break;
      case 'confirm-pending':
        if (typeof pendingConfirmation === 'function') {
          const fn = pendingConfirmation;
          pendingConfirmation = null;
          fn();
        }
        break;
      case 'go-history': closeModal(); setView('historico'); break;
      case 'clear-history':
        ui.historyQuery = ''; ui.historyVehicle = 'all'; ui.historyType = 'all'; ui.historyPeriod = 'all'; ui.historyPage = 1;
        renderCurrentView();
        break;
      case 'export-csv': exportCurrentCSV(); break;
      case 'open-help': openHelpModal(); break;
      case 'open-profile': openProfileForm(); break;
      case 'focus-alert': {
        const alerts = getAllAlerts();
        if (!alerts.length) { setView('manutencoes'); break; }
        const first = alerts[0];
        if (first.kind === 'document') openVehicleDetails(first.vehicleId);
        else openMaintenanceForm('', first.vehicleId);
        break;
      }
      case 'open-alert':
        if (actionNode.dataset.kind === 'document') openVehicleDetails(id);
        else openMaintenanceDetails(id);
        break;
      case 'search-vehicle': {
        const input = document.getElementById('globalSearch');
        if (input) input.value = '';
        closeSearch(); openVehicleDetails(id);
        break;
      }
      case 'search-maintenance': {
        const input = document.getElementById('globalSearch');
        if (input) input.value = '';
        closeSearch(); openMaintenanceDetails(id);
        break;
      }
      case 'search-all': {
        const input = document.getElementById('globalSearch');
        const query = input?.value || '';
        ui.historyQuery = query; ui.historyVehicle = 'all'; ui.historyType = 'all'; ui.historyPeriod = 'all'; ui.historyPage = 1;
        if (input) input.value = '';
        closeSearch(); setView('historico');
        break;
      }
    }
    closeNotifications();
  }
  if (!target.closest('.global-search')) closeSearch();
  if (!target.closest('#notificationBtn') && !target.closest('#notifPopover')) closeNotifications();
}
function handleDocumentKeydown(event) {
  const key = event.key;
  if ((event.metaKey || event.ctrlKey) && key.toLowerCase() === 'k') {
    event.preventDefault();
    const input = document.getElementById('globalSearch');
    if (input) { input.focus(); input.select(); }
    return;
  }
  if (key === 'Escape') {
    closeModal();
    closeNotifications();
    closeSearch();
    closeMobileSidebar();
    return;
  }
  if ((key === 'Enter' || key === ' ') && event.target instanceof Element) {
    const interactive = event.target.closest('.service-row[data-action], .agenda-item[data-action], .detail-service[data-action]');
    if (interactive && !event.target.closest('button, a, input, select, textarea')) {
      event.preventDefault();
      interactive.click();
    }
  }
}
function bindStaticEvents() {
  const menuButton = document.getElementById('mobileMenuBtn');
  const overlay = document.getElementById('mobileOverlay');
  if (menuButton) menuButton.addEventListener('click', () => {
    if (document.body.classList.contains('sidebar-open')) closeMobileSidebar(); else openMobileSidebar();
  });
  if (overlay) overlay.addEventListener('click', closeMobileSidebar);

  const notificationButton = document.getElementById('notificationBtn');
  if (notificationButton) notificationButton.addEventListener('click', event => {
    event.stopPropagation();
    toggleNotifications();
  });

  const searchInput = document.getElementById('globalSearch');
  if (searchInput) {
    searchInput.addEventListener('input', event => updateGlobalSearch(event.target.value));
    searchInput.addEventListener('focus', () => { if (searchInput.value.trim()) updateGlobalSearch(searchInput.value); });
  }

  const modalRoot = document.getElementById('modalRoot');
  modalRoot.addEventListener('submit', event => {
    event.preventDefault();
    const form = event.target;
    if (form.id === 'vehicleForm') saveVehicle(form);
    else if (form.id === 'maintenanceForm') saveMaintenance(form);
    else if (form.id === 'profileForm') saveProfile(form);
  });
  modalRoot.addEventListener('input', event => {
    if (event.target.id === 'vPlate') {
      const pos = event.target.selectionStart;
      event.target.value = event.target.value.toUpperCase();
      if (typeof pos === 'number') event.target.setSelectionRange(pos, pos);
    }
  });
  modalRoot.addEventListener('change', event => {
    if (event.target.id === 'mVehicle') {
      const vehicle = getVehicle(event.target.value);
      const hint = document.getElementById('mVehicleHint');
      const mileage = document.getElementById('mMileage');
      if (vehicle && hint) hint.textContent = `${vehicle.brand} ${vehicle.model} · ${vehicle.plate} · ${number(vehicle.mileage)} km`;
      if (vehicle && mileage) mileage.value = vehicle.mileage;
    }
  });

  document.addEventListener('click', handleDocumentClick);
  document.addEventListener('keydown', handleDocumentKeydown);
}
function initApp() {
  syncIdentity();
  renderCurrentView();
  bindStaticEvents();
  updateNotificationBadge();
}

initApp();
