/**
 * CarbonTrace — Frontend Application
 * Handles UI interactions, API calls, and state management.
 */

'use strict';

// ─── State ────────────────────────────────────────────────────────────────────
const state = {
  catalog: null,
  entries: [],           // Current session entries for calculator
  lastFootprint: null,   // Last calculated footprint result
  currentView: 'calculator'
};

// ─── Persistence ──────────────────────────────────────────────────────────────
const LS_USER_KEY    = 'carbontrace_userId';
const SS_ENTRIES_KEY = 'carbontrace_entries';

function saveSession() {
  try {
    sessionStorage.setItem(SS_ENTRIES_KEY, JSON.stringify(state.entries));
  } catch (_) { /* storage full — silently skip */ }
}

function loadSession() {
  try {
    const saved = sessionStorage.getItem(SS_ENTRIES_KEY);
    if (saved) state.entries = JSON.parse(saved);
  } catch (_) { state.entries = []; }
}

function saveUserId(id) {
  try { localStorage.setItem(LS_USER_KEY, id); } catch (_) {}
}

function loadUserId() {
  try { return localStorage.getItem(LS_USER_KEY) || ''; } catch (_) { return ''; }
}

// ─── DOM References ───────────────────────────────────────────────────────────
const $ = id => document.getElementById(id);

const els = {
  categorySelect: $('category-select'),
  typeSelect:     $('type-select'),
  quantityInput:  $('quantity-input'),
  periodSelect:   $('period-select'),
  unitLabel:      $('unit-label'),
  typeHint:       $('type-hint'),
  addEntryBtn:    $('add-entry-btn'),
  entriesList:    $('entries-list'),
  footprintSummary: $('footprint-summary'),
  totalKgDisplay: $('total-kg-display'),
  totalPeriodLabel: $('total-period-label'),
  categoryBreakdown: $('category-breakdown'),
  calculateBtn:   $('calculate-btn'),
  saveBtn:        $('save-btn'),
  clearBtn:       $('clear-btn'),
  insightsContent: $('insights-content'),
  trackerContent: $('tracker-content'),
  planContent:    $('plan-content'),
  ambitionSelect: $('ambition-select'),
  getPlanBtn:     $('get-plan-btn'),
  userId:         $('userId-input'),
  toast:          $('toast'),
  loading:        $('loading')
};

// ─── API Client ───────────────────────────────────────────────────────────────
const API_BASE = '/api';

async function apiFetch(path, options = {}) {
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      headers: { 'Content-Type': 'application/json' },
      ...options
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    return data;
  } catch (err) {
    throw new Error(err.message || 'Network error. Please try again.');
  }
}

// ─── Toast Notifications ──────────────────────────────────────────────────────
let toastTimer = null;

function showToast(message, type = 'info', duration = 3500) {
  els.toast.textContent = message;
  els.toast.className = `toast ${type}`;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    els.toast.classList.add('hidden');
  }, duration);
}

// ─── Loading Indicator ────────────────────────────────────────────────────────
function setLoading(active) {
  els.loading.classList.toggle('hidden', !active);
  els.loading.setAttribute('aria-hidden', String(!active));
}

// ─── Navigation ───────────────────────────────────────────────────────────────
function switchView(viewName) {
  state.currentView = viewName;

  document.querySelectorAll('.view').forEach(v => v.classList.add('hidden'));
  document.querySelectorAll('.nav-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.view === viewName);
    b.setAttribute('aria-current', b.dataset.view === viewName ? 'page' : 'false');
  });

  const target = document.getElementById(`view-${viewName}`);
  if (target) {
    target.classList.remove('hidden');
    target.focus?.();
  }

  // Lazy-load tracker data when switched to
  if (viewName === 'tracker') loadTracker();
}

// ─── Catalog Loading ──────────────────────────────────────────────────────────
async function loadCatalog() {
  try {
    const data = await apiFetch('/catalog');
    state.catalog = data.data;
    populateCategorySelect();
  } catch (err) {
    showToast('Failed to load activity catalog. Please refresh.', 'error', 8000);
  }
}

function populateCategorySelect() {
  const cat = els.categorySelect;
  cat.innerHTML = '<option value="">Select a category…</option>';

  const labels = {
    transport: '🚗 Transport',
    energy:    '⚡ Energy',
    food:      '🍽️ Food',
    shopping:  '🛍️ Shopping',
    waste:     '♻️ Waste',
    water:     '🚿 Water',
    digital:   '📺 Digital',
    pets:      '🐾 Pets'
  };

  for (const category of Object.keys(state.catalog)) {
    const opt = document.createElement('option');
    opt.value = category;
    opt.textContent = labels[category] || category;
    cat.appendChild(opt);
  }
}

function populateTypeSelect(category) {
  const sel = els.typeSelect;
  sel.innerHTML = '<option value="">Select a type…</option>';
  sel.disabled = !category;
  els.quantityInput.disabled = true;
  els.addEntryBtn.disabled = true;
  els.unitLabel.textContent = '';
  els.typeHint.textContent = '';

  if (!category || !state.catalog?.[category]) return;

  for (const item of state.catalog[category]) {
    const opt = document.createElement('option');
    opt.value = item.type;
    opt.textContent = `${item.icon || ''} ${item.label}`.trim();
    opt.dataset.unit = item.unit;
    opt.dataset.factor = item.factor;
    opt.dataset.description = item.description || '';
    sel.appendChild(opt);
  }
}

// ─── Form Interactions ────────────────────────────────────────────────────────
els.categorySelect.addEventListener('change', e => {
  populateTypeSelect(e.target.value);
});

els.typeSelect.addEventListener('change', e => {
  const opt = e.target.selectedOptions[0];
  if (!opt || !opt.value) {
    els.quantityInput.disabled = true;
    els.addEntryBtn.disabled = true;
    els.unitLabel.textContent = '';
    return;
  }

  els.unitLabel.textContent = opt.dataset.unit || '';
  els.typeHint.textContent = opt.dataset.description || '';
  els.quantityInput.disabled = false;
  els.quantityInput.focus();
  updateAddButton();
});

els.quantityInput.addEventListener('input', updateAddButton);

function updateAddButton() {
  const hasType = !!els.typeSelect.value;
  const qty = parseFloat(els.quantityInput.value);
  els.addEntryBtn.disabled = !hasType || isNaN(qty) || qty < 0;
}

// ─── userId input — persist to localStorage ───────────────────────────────────
els.userId.addEventListener('change', () => saveUserId(els.userId.value.trim()));

// ─── Adding Entries ───────────────────────────────────────────────────────────
els.addEntryBtn.addEventListener('click', () => {
  const category = els.categorySelect.value;
  const type = els.typeSelect.value;
  const quantity = parseFloat(els.quantityInput.value);
  const opt = els.typeSelect.selectedOptions[0];
  const factor = parseFloat(opt.dataset.factor);
  const unit = opt.dataset.unit;
  const label = opt.textContent.trim();
  const icon = label.match(/^[\p{Emoji}]/u)?.[0] || '📊';

  if (!category || !type || isNaN(quantity) || quantity < 0) return;

  const kg_co2e = parseFloat((factor * quantity).toFixed(4));

  state.entries.push({ category, type, quantity, kg_co2e, label, icon, unit });
  saveSession();
  renderEntriesList();
  renderQuickSummary();

  // Reset quantity
  els.quantityInput.value = '';
  updateAddButton();
});

// ─── Render Entries List ──────────────────────────────────────────────────────
function renderEntriesList() {
  const list = els.entriesList;

  if (state.entries.length === 0) {
    list.innerHTML = `<div class="empty-state"><span aria-hidden="true" class="empty-icon">🌍</span><p>Add activities to see your footprint.</p></div>`;
    els.footprintSummary.classList.add('hidden');
    return;
  }

  list.innerHTML = state.entries.map((e, i) => `
    <div class="entry-item" role="listitem">
      <span class="entry-icon" aria-hidden="true">${e.icon}</span>
      <div class="entry-info">
        <div class="entry-label">${escHtml(e.label)}</div>
        <div class="entry-detail">${e.quantity} ${e.unit} · ${e.category}</div>
      </div>
      <span class="entry-co2" aria-label="${e.kg_co2e} kg CO2e">${e.kg_co2e} kg</span>
      <button class="entry-remove" data-index="${i}" aria-label="Remove ${escHtml(e.label)}">✕</button>
    </div>
  `).join('');

  // Attach remove handlers
  list.querySelectorAll('.entry-remove').forEach(btn => {
    btn.addEventListener('click', () => {
      state.entries.splice(parseInt(btn.dataset.index), 1);
      saveSession();
      renderEntriesList();
      renderQuickSummary();
    });
  });

  els.footprintSummary.classList.remove('hidden');
}

function renderQuickSummary() {
  if (state.entries.length === 0) return;

  const total = state.entries.reduce((s, e) => s + e.kg_co2e, 0);
  const period = els.periodSelect.value;

  els.totalKgDisplay.textContent = total.toFixed(2);
  els.totalPeriodLabel.textContent = `per ${period}`;

  // Category breakdown
  const byCat = {};
  for (const e of state.entries) {
    byCat[e.category] = (byCat[e.category] || 0) + e.kg_co2e;
  }
  const maxVal = Math.max(...Object.values(byCat));

  els.categoryBreakdown.innerHTML = Object.entries(byCat).map(([cat, val]) => `
    <div class="category-row">
      <span class="category-label">${cat}</span>
      <div class="category-bar-bg" aria-hidden="true">
        <div class="category-bar" style="width:${maxVal > 0 ? (val/maxVal*100).toFixed(0) : 0}%"></div>
      </div>
      <span class="category-value">${val.toFixed(1)} kg</span>
    </div>
  `).join('');
}

// ─── Calculate & Get Insights ──────────────────────────────────────────────────
els.calculateBtn.addEventListener('click', async () => {
  if (state.entries.length === 0) return;

  setLoading(true);
  try {
    const period = els.periodSelect.value;
    const entries = state.entries.map(({ category, type, quantity }) => ({ category, type, quantity }));
    const data = await apiFetch('/calculate', {
      method: 'POST',
      body: JSON.stringify({ entries, period })
    });

    state.lastFootprint = data.data;
    renderInsights(data.data.insights, data.data.by_category);
    switchView('insights');
    showToast('Footprint calculated! See your insights below.', 'success');
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    setLoading(false);
  }
});

// ─── Save to Tracker ──────────────────────────────────────────────────────────
els.saveBtn.addEventListener('click', async () => {
  const userId = els.userId.value.trim();
  if (!userId) {
    showToast('Enter a User ID in the header to save entries.', 'error');
    els.userId.focus();
    return;
  }
  if (state.entries.length === 0) return;

  setLoading(true);
  try {
    const period = els.periodSelect.value;
    const entries = state.entries.map(({ category, type, quantity }) => ({ category, type, quantity }));
    await apiFetch(`/track/${encodeURIComponent(userId)}`, {
      method: 'POST',
      body: JSON.stringify({ entries, period })
    });
    showToast(`${entries.length} entries saved to tracker!`, 'success');
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    setLoading(false);
  }
});

// ─── Clear All ────────────────────────────────────────────────────────────────
els.clearBtn.addEventListener('click', () => {
  state.entries = [];
  saveSession();
  renderEntriesList();
});

// ─── SVG Donut Chart ──────────────────────────────────────────────────────────
const CHART_COLORS = {
  transport: '#2d6a4f', energy: '#f4a261', food:     '#e76f51',
  shopping:  '#457b9d', waste:  '#52b788', water:    '#48cae4',
  digital:   '#7209b7', pets:   '#f72585'
};

function buildSvgDonut(by_category) {
  const entries = Object.entries(by_category).filter(([, v]) => v > 0);
  const total   = entries.reduce((s, [, v]) => s + v, 0);
  if (!total) return '';

  const r = 56, cx = 72, cy = 72, sw = 22;
  const C = 2 * Math.PI * r;
  let cumLen = 0;

  const slices = entries.map(([cat, val], i) => {
    const len = (val / total) * C;
    const offset = C * 0.25 - cumLen;
    cumLen += len;
    const color = CHART_COLORS[cat] || `hsl(${i * 47},60%,45%)`;
    return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none"
      stroke="${color}" stroke-width="${sw}"
      stroke-dasharray="${len.toFixed(2)} ${(C - len).toFixed(2)}"
      stroke-dashoffset="${offset.toFixed(2)}" />`;
  }).join('');

  const legend = entries.map(([cat, val], i) => {
    const color = CHART_COLORS[cat] || `hsl(${i * 47},60%,45%)`;
    return `<div style="display:flex;align-items:center;gap:6px;font-size:0.78rem">
      <span style="width:10px;height:10px;border-radius:50%;background:${color};flex-shrink:0"></span>
      <span style="color:var(--stone);text-transform:capitalize">${cat}</span>
      <span style="margin-left:auto;font-weight:600">${val.toFixed(1)} kg</span>
    </div>`;
  }).join('');

  return `<div class="insight-card" style="grid-column:span 2">
    <div class="insight-label">Emissions Breakdown</div>
    <div style="display:flex;align-items:center;gap:28px;flex-wrap:wrap;margin-top:12px">
      <svg width="144" height="144" viewBox="0 0 144 144" aria-hidden="true" style="flex-shrink:0">
        ${slices}
        <text x="${cx}" y="${cy - 6}" text-anchor="middle" style="font-size:13px;font-weight:700;fill:var(--forest)">${total.toFixed(1)}</text>
        <text x="${cx}" y="${cy + 10}" text-anchor="middle" style="font-size:9px;fill:var(--stone)">kg CO₂e</text>
      </svg>
      <div style="display:flex;flex-direction:column;gap:8px;flex:1;min-width:140px">${legend}</div>
    </div>
  </div>`;
}

// ─── Render Insights ──────────────────────────────────────────────────────────
function renderInsights(insights, by_category) {
  if (!insights) {
    els.insightsContent.innerHTML = `<div class="empty-state card"><span class="empty-icon">📊</span><p>No data available.</p></div>`;
    return;
  }

  const pctClass = p => p > 150 ? 'pct-high' : p > 100 ? 'pct-mid' : 'pct-low';

  els.insightsContent.innerHTML = `
    ${buildSvgDonut(by_category)}

    <!-- Rating Card -->
    <div class="insight-card">
      <div class="insight-label">Sustainability Rating</div>
      <div class="rating-badge rating-${insights.rating}" aria-label="Rating ${insights.rating}">
        ${insights.rating}
      </div>
      <p style="font-size:0.875rem;color:var(--stone);margin-top:8px">${insights.rating_label}</p>
      <p style="margin-top:12px;font-size:0.875rem">
        <strong>${insights.annual_projected_kg.toLocaleString()} kg CO₂e</strong> projected annually
      </p>
    </div>

    <!-- Comparison Card -->
    <div class="insight-card">
      <div class="insight-label">How You Compare</div>
      <div class="comparison-item">
        <span>vs India average</span>
        <span class="comparison-pct ${pctClass(insights.comparison.vs_india_percent)}">${insights.comparison.vs_india_percent}%</span>
      </div>
      <div class="comparison-item">
        <span>vs global average</span>
        <span class="comparison-pct ${pctClass(insights.comparison.vs_global_percent)}">${insights.comparison.vs_global_percent}%</span>
      </div>
      <div class="comparison-item">
        <span>vs Paris Agreement target</span>
        <span class="comparison-pct ${pctClass(insights.comparison.vs_paris_target_percent)}">${insights.comparison.vs_paris_target_percent}%</span>
      </div>
      <p style="font-size:0.75rem;color:var(--stone);margin-top:12px">
        Paris target: ${insights.comparison.paris_target_kg.toLocaleString()} kg/year · India avg: ${insights.comparison.india_average_kg.toLocaleString()} kg/year
      </p>
    </div>

    <!-- Equivalences Card -->
    <div class="insight-card">
      <div class="insight-label">What This Looks Like</div>
      ${insights.equivalences.map(eq => `
        <div class="equivalence-item">
          <span class="eq-icon" aria-hidden="true">${eq.icon}</span>
          <div>
            <div><span class="eq-value">${eq.value.toLocaleString()}</span> <span class="eq-unit">${eq.unit}</span></div>
            <div class="eq-label">${eq.label}</div>
          </div>
        </div>
      `).join('')}
    </div>

    <!-- Top Tips Card -->
    <div class="insight-card">
      <div class="insight-label">Quick Wins for ${insights.top_category || 'You'}</div>
      ${insights.recommended_tips.length > 0 ? `
        <ul class="tips-list" aria-label="Recommended tips">
          ${insights.recommended_tips.map(t => `
            <li>
              <span class="tip-bullet" aria-hidden="true">✓</span>
              <span>${escHtml(t.tip)}</span>
              <span class="difficulty-badge diff-${t.difficulty}">${t.difficulty}</span>
            </li>
          `).join('')}
        </ul>
        <button class="btn btn-secondary btn-sm mt-4" onclick="switchView('plan')">
          See full action plan →
        </button>
      ` : '<p style="color:var(--stone);font-size:0.875rem">Add more activities for personalised tips.</p>'}
    </div>
  `;
}

// ─── Load Tracker ─────────────────────────────────────────────────────────────
async function loadTracker() {
  const userId = els.userId.value.trim();
  if (!userId) {
    els.trackerContent.innerHTML = `
      <div class="empty-state card">
        <span class="empty-icon">👤</span>
        <p>Enter a User ID in the header to load your saved entries.</p>
      </div>`;
    return;
  }

  setLoading(true);
  try {
    const data = await apiFetch(`/track/${encodeURIComponent(userId)}`);
    renderTracker(data.data);
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    setLoading(false);
  }
}

function renderTracker(data) {
  if (!data.entries || data.entries.length === 0) {
    els.trackerContent.innerHTML = `
      <div class="empty-state card">
        <span class="empty-icon">📋</span>
        <p>No saved entries found. Add activities in the calculator and save them.</p>
      </div>`;
    return;
  }

  const summary = data.total_kg
    ? `<div class="card mb-4" style="display:flex;gap:24px;align-items:center;flex-wrap:wrap">
        <div><strong style="font-size:1.5rem;color:var(--forest)">${data.total_kg.toFixed(2)} kg CO₂e</strong><br><small style="color:var(--stone)">Total tracked</small></div>
        ${Object.entries(data.by_category || {}).map(([cat, val]) =>
          `<div><strong>${val.toFixed(1)} kg</strong><br><small style="color:var(--stone);text-transform:capitalize">${cat}</small></div>`
        ).join('')}
      </div>` : '';

  const rows = data.entries.map(e => {
    const cat = state.catalog?.[e.category];
    const typeData = cat?.find(t => t.type === e.type);
    const icon = typeData?.icon || '📊';
    const label = typeData?.label || e.type;
    const date = new Date(e.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

    return `
      <div class="tracker-entry-row" data-id="${e.id}">
        <span class="te-icon" aria-hidden="true">${icon}</span>
        <div class="te-info">
          <div class="te-label">${escHtml(label)}</div>
          <div class="te-meta">${e.quantity} ${typeData?.unit || ''} · ${e.category}</div>
        </div>
        <span class="te-co2">${(e.kg_co2e || 0).toFixed(2)} kg</span>
        <span class="te-date">${date}</span>
        <button class="te-del" data-id="${e.id}" aria-label="Delete entry">🗑</button>
      </div>`;
  }).join('');

  const userId = els.userId.value.trim();
  els.trackerContent.innerHTML = `
    ${summary}
    <div class="card" style="padding:0;overflow:hidden">
      ${rows}
    </div>
    <div style="margin-top:12px;text-align:right">
      <a href="/api/track/${encodeURIComponent(userId)}/export"
         download="carbontrace-${encodeURIComponent(userId)}.csv"
         class="btn btn-secondary btn-sm">⬇ Export CSV</a>
    </div>`;

  // Attach delete handlers
  els.trackerContent.querySelectorAll('.te-del').forEach(btn => {
    btn.addEventListener('click', async () => {
      const userId = els.userId.value.trim();
      const entryId = btn.dataset.id;
      if (!userId || !entryId) return;

      try {
        await apiFetch(`/track/${encodeURIComponent(userId)}/${entryId}`, { method: 'DELETE' });
        showToast('Entry deleted.', 'success');
        loadTracker();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });
}

// ─── Action Plan ──────────────────────────────────────────────────────────────
els.getPlanBtn.addEventListener('click', generatePlan);

async function generatePlan() {
  if (!state.lastFootprint) {
    showToast('Calculate your footprint first to get a personalised plan.', 'error');
    return;
  }

  setLoading(true);
  try {
    const ambition = els.ambitionSelect.value;
    const data = await apiFetch('/plan', {
      method: 'POST',
      body: JSON.stringify({ by_category: state.lastFootprint.by_category, ambition })
    });

    renderPlan(data.data);
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    setLoading(false);
  }
}

function renderPlan(planData) {
  if (!planData?.actions?.length) {
    els.planContent.innerHTML = `<div class="empty-state card"><p>No actions available for current settings.</p></div>`;
    return;
  }

  els.planContent.innerHTML = `
    <div class="plan-actions" role="list" aria-label="Recommended actions">
      ${planData.actions.map((action, i) => `
        <div class="plan-action-card" role="listitem">
          <span class="action-number" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span>
          <div class="action-body">
            <p class="action-tip">${escHtml(action.tip)}</p>
            <div class="action-meta">
              <span class="action-cat">${action.category}</span>
              <span class="difficulty-badge diff-${action.difficulty}">${action.difficulty}</span>
              ${action.saving_kg_per_week ? `<span>~${action.saving_kg_per_week} kg CO₂e saved/week</span>` : ''}
              ${action.saving_kg_per_month ? `<span>~${action.saving_kg_per_month} kg CO₂e saved/month</span>` : ''}
              ${action.saving_kg_per_year ? `<span>~${action.saving_kg_per_year} kg CO₂e saved/year</span>` : ''}
            </div>
          </div>
        </div>
      `).join('')}
    </div>`;
}

// ─── Navigation Wiring ────────────────────────────────────────────────────────
document.querySelectorAll('[data-view]').forEach(el => {
  el.addEventListener('click', () => switchView(el.dataset.view));
});

// ─── Security: XSS prevention ─────────────────────────────────────────────────
function escHtml(str) {
  const d = document.createElement('div');
  d.textContent = String(str);
  return d.innerHTML;
}

// ─── Init ─────────────────────────────────────────────────────────────────────
async function init() {
  // Restore userId from localStorage
  const savedUserId = loadUserId();
  if (savedUserId) els.userId.value = savedUserId;

  // Restore session entries from sessionStorage
  loadSession();

  await loadCatalog();

  // Re-render restored entries after catalog loads (so labels/icons are available)
  if (state.entries.length > 0) {
    renderEntriesList();
    renderQuickSummary();
  }
}

init();
