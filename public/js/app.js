/**
 * CarbonTrace — Frontend Application
 */

'use strict';

// ─── State ────────────────────────────────────────────────────────────────────
const state = {
  catalog:       null,
  entries:       [],
  lastFootprint: null,
  currentView:   'calculator',
  trackerFilter: { start: null, end: null }
};

// ─── Utilities ────────────────────────────────────────────────────────────────
function debounce(fn, ms) {
  let t;
  return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
}

// ─── Persistence ──────────────────────────────────────────────────────────────
const LS_USER_KEY      = 'carbontrace_userId';
const LS_ONBOARD_KEY   = 'carbontrace_onboarded';
const SS_ENTRIES_KEY   = 'carbontrace_entries';
const SS_FOOTPRINT_KEY = 'carbontrace_footprint';

function saveSession() {
  try {
    sessionStorage.setItem(SS_ENTRIES_KEY, JSON.stringify(state.entries));
    if (state.lastFootprint) {
      sessionStorage.setItem(SS_FOOTPRINT_KEY, JSON.stringify(state.lastFootprint));
    }
  } catch (_) {}
}

function loadSession() {
  try {
    const e = sessionStorage.getItem(SS_ENTRIES_KEY);
    if (e) state.entries = JSON.parse(e);
    const f = sessionStorage.getItem(SS_FOOTPRINT_KEY);
    if (f) state.lastFootprint = JSON.parse(f);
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
  categorySelect:    $('category-select'),
  typeSelect:        $('type-select'),
  quantityInput:     $('quantity-input'),
  periodSelect:      $('period-select'),
  unitLabel:         $('unit-label'),
  typeHint:          $('type-hint'),
  addEntryBtn:       $('add-entry-btn'),
  entriesList:       $('entries-list'),
  footprintSummary:  $('footprint-summary'),
  totalKgDisplay:    $('total-kg-display'),
  totalPeriodLabel:  $('total-period-label'),
  categoryBreakdown: $('category-breakdown'),
  calculateBtn:      $('calculate-btn'),
  saveBtn:           $('save-btn'),
  clearBtn:          $('clear-btn'),
  insightsContent:   $('insights-content'),
  trackerContent:    $('tracker-content'),
  trackerFilter:     $('tracker-filter'),
  filterStart:       $('filter-start'),
  filterEnd:         $('filter-end'),
  filterApplyBtn:    $('filter-apply-btn'),
  filterClearBtn:    $('filter-clear-btn'),
  monthlyChart:      $('monthly-chart'),
  planContent:       $('plan-content'),
  ambitionSelect:    $('ambition-select'),
  getPlanBtn:        $('get-plan-btn'),
  userId:            $('userId-input'),
  toast:             $('toast'),
  loading:           $('loading'),
  confirmModal:      $('confirm-modal'),
  confirmMsg:        $('confirm-msg'),
  confirmYes:        $('confirm-yes'),
  confirmNo:         $('confirm-no'),
  livePreview:       $('live-preview'),
  onboardModal:      $('onboard-modal'),
  onboardDismiss:    $('onboard-dismiss')
};

// ─── API Client ───────────────────────────────────────────────────────────────
const API_BASE = '/api';

async function apiFetch(path, options = {}) {
  try {
    const res  = await fetch(`${API_BASE}${path}`, {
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

// ─── Toast ────────────────────────────────────────────────────────────────────
let toastTimer = null;

function showToast(message, type = 'info', duration = 3500) {
  const prefix = type === 'error' ? 'Error: ' : type === 'success' ? 'Success: ' : '';
  els.toast.textContent = prefix + message;
  els.toast.className = `toast ${type}`;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => els.toast.classList.add('hidden'), duration);
}

// ─── Loading ──────────────────────────────────────────────────────────────────
function setLoading(active) {
  els.loading.classList.toggle('hidden', !active);
  els.loading.setAttribute('aria-hidden', String(!active));
}

// ─── Confirm Modal ────────────────────────────────────────────────────────────
function showConfirm(message, yesLabel = 'Delete') {
  return new Promise(resolve => {
    els.confirmMsg.textContent = message;
    els.confirmYes.textContent = yesLabel;
    els.confirmModal.classList.remove('hidden');
    els.confirmYes.focus();

    const cleanup = result => {
      els.confirmModal.classList.add('hidden');
      resolve(result);
    };

    els.confirmYes.onclick = () => cleanup(true);
    els.confirmNo.onclick  = () => cleanup(false);
    els.confirmModal.addEventListener('keydown', e => {
      if (e.key === 'Escape') cleanup(false);
    }, { once: true });
  });
}

// ─── Navigation ───────────────────────────────────────────────────────────────
function switchView(viewName) {
  state.currentView = viewName;
  document.querySelectorAll('.view').forEach(v => v.classList.add('hidden'));
  document.querySelectorAll('.nav-btn, .bnav-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.view === viewName);
    b.setAttribute('aria-current', b.dataset.view === viewName ? 'page' : 'false');
  });
  const target = document.getElementById(`view-${viewName}`);
  if (target) { target.classList.remove('hidden'); target.focus(); }
  if (viewName === 'tracker') loadTracker();
}

// Global event delegation — handles nav-btns AND dynamically rendered [data-view] buttons
document.addEventListener('click', e => {
  const btn = e.target.closest('[data-view]');
  if (btn) switchView(btn.dataset.view);
});

// ─── Catalog ──────────────────────────────────────────────────────────────────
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
  els.categorySelect.innerHTML = '<option value="">Select a category…</option>';
  const labels = {
    transport: '🚗 Transport', energy:   '⚡ Energy',
    food:      '🍽️ Food',     shopping: '🛍️ Shopping',
    waste:     '♻️ Waste',    water:    '🚿 Water',
    digital:   '📺 Digital',  pets:     '🐾 Pets'
  };
  for (const category of Object.keys(state.catalog)) {
    const opt = document.createElement('option');
    opt.value = category;
    opt.textContent = labels[category] || category;
    els.categorySelect.appendChild(opt);
  }
}

function populateTypeSelect(category) {
  els.typeSelect.innerHTML = '<option value="">Select a type…</option>';
  els.typeSelect.disabled = !category;
  els.quantityInput.disabled = true;
  els.addEntryBtn.disabled = true;
  els.unitLabel.textContent = '';
  els.typeHint.textContent = '';
  els.livePreview.classList.add('hidden');
  if (!category || !state.catalog?.[category]) return;
  for (const item of state.catalog[category]) {
    const opt = document.createElement('option');
    opt.value = item.type;
    opt.textContent = `${item.icon || ''} ${item.label}`.trim();
    opt.dataset.unit = item.unit;
    opt.dataset.factor = item.factor;
    opt.dataset.description = item.description || '';
    els.typeSelect.appendChild(opt);
  }
}

// ─── Form Interactions ────────────────────────────────────────────────────────
els.categorySelect.addEventListener('change', e => populateTypeSelect(e.target.value));

els.typeSelect.addEventListener('change', e => {
  const opt = e.target.selectedOptions[0];
  if (!opt?.value) {
    els.quantityInput.disabled = true;
    els.addEntryBtn.disabled = true;
    els.unitLabel.textContent = '';
    return;
  }
  els.unitLabel.textContent = opt.dataset.unit || '';
  els.typeHint.textContent  = opt.dataset.description || '';
  els.quantityInput.disabled = false;
  els.quantityInput.focus();
  updateAddButton();
});

els.quantityInput.addEventListener('input', () => { updateAddButton(); debouncedPreview(); });
els.quantityInput.addEventListener('keydown', e => {
  if (e.key === 'Enter' && !els.addEntryBtn.disabled) els.addEntryBtn.click();
});

function updateAddButton() {
  const qty = parseFloat(els.quantityInput.value);
  els.addEntryBtn.disabled = !els.typeSelect.value || isNaN(qty) || qty < 0;
}

// ─── Live Emission Preview ────────────────────────────────────────────────────
async function fetchLivePreview() {
  const category = els.categorySelect.value;
  const type     = els.typeSelect.value;
  const quantity = parseFloat(els.quantityInput.value);
  if (!category || !type || isNaN(quantity) || quantity < 0) {
    els.livePreview.classList.add('hidden');
    return;
  }
  try {
    const data = await apiFetch('/calculate/single', {
      method: 'POST',
      body: JSON.stringify({ category, type, quantity })
    });
    els.livePreview.textContent = `≈ ${data.data.kg_co2e.toFixed(3)} kg CO₂e`;
    els.livePreview.classList.remove('hidden');
  } catch (_) {
    els.livePreview.classList.add('hidden');
  }
}

const debouncedPreview = debounce(fetchLivePreview, 280);

// ─── userId persistence ───────────────────────────────────────────────────────
els.userId.addEventListener('blur',   () => saveUserId(els.userId.value.trim()));
els.userId.addEventListener('change', () => saveUserId(els.userId.value.trim()));

// ─── Adding Entries ───────────────────────────────────────────────────────────
els.addEntryBtn.addEventListener('click', () => {
  const category = els.categorySelect.value;
  const type     = els.typeSelect.value;
  const quantity = parseFloat(els.quantityInput.value);
  const opt      = els.typeSelect.selectedOptions[0];
  if (!category || !type || isNaN(quantity) || quantity < 0) return;

  const factor  = parseFloat(opt.dataset.factor);
  const unit    = opt.dataset.unit;
  const label   = opt.textContent.trim();
  const icon    = label.match(/^[\p{Emoji}]/u)?.[0] || '📊';
  const kg_co2e = parseFloat((factor * quantity).toFixed(4));

  state.entries.push({ category, type, quantity, kg_co2e, label, icon, unit });
  saveSession();
  renderEntriesList();
  renderQuickSummary();
  els.quantityInput.value = '';
  updateAddButton();
});

// ─── Render Entries List ──────────────────────────────────────────────────────
function renderEntriesList() {
  if (!state.entries.length) {
    els.entriesList.removeAttribute('role');
    els.entriesList.innerHTML = `
      <div class="empty-state">
        <span aria-hidden="true" class="empty-icon">🌍</span>
        <p>Add activities — transport, food, energy, water, digital, pets, shopping, or waste.</p>
      </div>`;
    els.footprintSummary.classList.add('hidden');
    return;
  }

  els.entriesList.setAttribute('role', 'list');
  els.entriesList.innerHTML = state.entries.map((e, i) => `
    <div class="entry-item" role="listitem">
      <span class="entry-icon" aria-hidden="true">${e.icon}</span>
      <div class="entry-info">
        <div class="entry-label">${escHtml(e.label)}</div>
        <div class="entry-detail">${e.quantity} ${e.unit} · ${e.category}</div>
      </div>
      <span class="entry-co2" aria-label="${e.kg_co2e} kg CO2e">${e.kg_co2e} kg</span>
      <button class="entry-remove" data-index="${i}" aria-label="Remove ${escHtml(e.label)}">✕</button>
    </div>`).join('');

  els.entriesList.querySelectorAll('.entry-remove').forEach(btn => {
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
  if (!state.entries.length) return;
  const total  = state.entries.reduce((s, e) => s + e.kg_co2e, 0);
  const period = els.periodSelect.value;
  els.totalKgDisplay.textContent   = total.toFixed(2);
  els.totalPeriodLabel.textContent = `per ${period}`;

  const byCat  = {};
  for (const e of state.entries) byCat[e.category] = (byCat[e.category] || 0) + e.kg_co2e;
  const maxVal = Math.max(...Object.values(byCat));

  els.categoryBreakdown.innerHTML = Object.entries(byCat).map(([cat, val]) => {
    const color = `var(--cat-${cat}, var(--leaf))`;
    return `
      <div class="category-row">
        <span class="category-label">${cat}</span>
        <div class="category-bar-bg" aria-hidden="true">
          <div class="category-bar" style="width:${maxVal > 0 ? (val / maxVal * 100).toFixed(0) : 0}%;background:${color}"></div>
        </div>
        <span class="category-value">${val.toFixed(1)} kg</span>
      </div>`;
  }).join('');
}

// ─── Calculate ────────────────────────────────────────────────────────────────
els.calculateBtn.addEventListener('click', async () => {
  if (!state.entries.length) return;
  setLoading(true);
  try {
    const period  = els.periodSelect.value;
    const entries = state.entries.map(({ category, type, quantity }) => ({ category, type, quantity }));
    const data    = await apiFetch('/calculate', { method: 'POST', body: JSON.stringify({ entries, period }) });
    state.lastFootprint = data.data;
    saveSession();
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
    showToast('Enter a User ID in the top-right to save entries.', 'error');
    els.userId.focus();
    return;
  }
  if (!state.entries.length) return;
  setLoading(true);
  try {
    const period  = els.periodSelect.value;
    const entries = state.entries.map(({ category, type, quantity }) => ({ category, type, quantity }));
    await apiFetch(`/track/${encodeURIComponent(userId)}`, { method: 'POST', body: JSON.stringify({ entries, period }) });
    showToast(`${entries.length} ${entries.length === 1 ? 'entry' : 'entries'} saved to tracker!`, 'success');
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    setLoading(false);
  }
});

// ─── Clear All ────────────────────────────────────────────────────────────────
els.clearBtn.addEventListener('click', async () => {
  if (!state.entries.length) return;
  const ok = await showConfirm(`Clear all ${state.entries.length} ${state.entries.length === 1 ? 'entry' : 'entries'}?`, 'Clear all');
  if (!ok) return;
  state.entries = [];
  saveSession();
  renderEntriesList();
});

// ─── SVG Donut Chart ──────────────────────────────────────────────────────────
const CHART_COLORS = {
  transport: '#2d6a4f', energy:   '#f4a261', food:    '#e76f51',
  shopping:  '#457b9d', waste:    '#52b788', water:   '#48cae4',
  digital:   '#7209b7', pets:     '#f72585'
};

function buildSvgDonut(by_category) {
  const entries = Object.entries(by_category).filter(([, v]) => v > 0);
  const total   = entries.reduce((s, [, v]) => s + v, 0);
  if (!total) return '';

  const r = 56, cx = 72, cy = 72, sw = 22;
  const C = 2 * Math.PI * r;
  let cumLen = 0;

  const a11yLabel = entries.map(([cat, val]) =>
    `${cat} ${((val / total) * 100).toFixed(0)}%`
  ).join(', ');

  const slices = entries.map(([cat, val], i) => {
    const len    = (val / total) * C;
    const offset = C * 0.25 - cumLen;
    cumLen += len;
    const color  = CHART_COLORS[cat] || `hsl(${i * 47},60%,45%)`;
    return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none"
      stroke="${color}" stroke-width="${sw}"
      stroke-dasharray="${len.toFixed(2)} ${(C - len).toFixed(2)}"
      stroke-dashoffset="${offset.toFixed(2)}" />`;
  }).join('');

  const legend = entries.map(([cat, val], i) => {
    const color = CHART_COLORS[cat] || `hsl(${i * 47},60%,45%)`;
    return `<div class="donut-legend-row">
      <span class="donut-swatch" style="background:${color}" aria-hidden="true"></span>
      <span class="donut-cat">${cat}</span>
      <span class="donut-val">${val.toFixed(1)} kg</span>
    </div>`;
  }).join('');

  return `<div class="insight-card donut-card">
    <div class="insight-label">Emissions Breakdown</div>
    <div class="donut-layout">
      <svg width="144" height="144" viewBox="0 0 144 144"
           role="img" aria-label="Donut chart: ${escHtml(a11yLabel)}" focusable="false">
        ${slices}
        <text x="${cx}" y="${cy - 6}" text-anchor="middle" class="donut-center-val">${total.toFixed(1)}</text>
        <text x="${cx}" y="${cy + 10}" text-anchor="middle" class="donut-center-unit">kg CO₂e</text>
      </svg>
      <div class="donut-legend">${legend}</div>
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

    <div class="insight-card">
      <div class="insight-label">Sustainability Rating</div>
      <div class="rating-badge rating-${insights.rating}" aria-label="Rating ${insights.rating}">${insights.rating}</div>
      <p class="insight-sub">${insights.rating_label}</p>
      <p class="insight-annual"><strong>${insights.annual_projected_kg.toLocaleString()} kg CO₂e</strong> projected annually</p>
    </div>

    <div class="insight-card">
      <div class="insight-label">How You Compare</div>
      ${[
        ['vs India average',   insights.comparison.vs_india_percent],
        ['vs global average',  insights.comparison.vs_global_percent],
        ['vs Paris target',    insights.comparison.vs_paris_target_percent]
      ].map(([label, pct]) => `
        <div class="comparison-item">
          <span>${label}</span>
          <div class="comparison-right">
            <div class="comparison-bar-bg" aria-hidden="true">
              <div class="comparison-bar" style="width:${Math.min(pct, 200) / 2}%;background:${pct > 100 ? 'var(--danger)' : 'var(--leaf)'}"></div>
            </div>
            <span class="comparison-pct ${pctClass(pct)}">${pct}%</span>
          </div>
        </div>`).join('')}
      <p class="comparison-note">Paris: ${insights.comparison.paris_target_kg.toLocaleString()} kg/yr · India avg: ${insights.comparison.india_average_kg.toLocaleString()} kg/yr</p>
    </div>

    <div class="insight-card">
      <div class="insight-label">What This Looks Like</div>
      ${insights.equivalences.map(eq => `
        <div class="equivalence-item">
          <span class="eq-icon" aria-hidden="true">${eq.icon}</span>
          <div>
            <div><span class="eq-value">${eq.value.toLocaleString()}</span> <span class="eq-unit">${eq.unit}</span></div>
            <div class="eq-label">${eq.label}</div>
          </div>
        </div>`).join('')}
    </div>

    <div class="insight-card">
      <div class="insight-label">Quick Wins for ${insights.top_category ? escHtml(insights.top_category) : 'You'}</div>
      ${insights.recommended_tips.length ? `
        <ul class="tips-list" aria-label="Recommended tips">
          ${insights.recommended_tips.map(t => `
            <li>
              <span class="tip-bullet" aria-hidden="true">✓</span>
              <span>${escHtml(t.tip)}</span>
              <span class="difficulty-badge diff-${t.difficulty}">${t.difficulty}</span>
            </li>`).join('')}
        </ul>
        <button class="btn btn-secondary btn-sm mt-4" data-view="plan">See full action plan →</button>
      ` : '<p class="insight-sub">Add more activities for personalised tips.</p>'}
    </div>`;
}

// ─── Tracker ──────────────────────────────────────────────────────────────────
async function loadTracker() {
  const userId = els.userId.value.trim();
  if (!userId) {
    els.trackerContent.innerHTML = `
      <div class="empty-state card">
        <span class="empty-icon">👤</span>
        <p>Enter a User ID in the top-right corner to view your saved entries.</p>
        <p class="insight-sub">Your ID is remembered between sessions automatically.</p>
      </div>`;
    els.trackerFilter.classList.add('hidden');
    els.monthlyChart.classList.add('hidden');
    return;
  }

  els.trackerFilter.classList.remove('hidden');
  setLoading(true);
  try {
    const qs = new URLSearchParams();
    if (state.trackerFilter.start) qs.set('start', state.trackerFilter.start);
    if (state.trackerFilter.end)   qs.set('end',   state.trackerFilter.end);
    const query = qs.toString() ? `?${qs}` : '';

    const [trackerRes, summaryRes] = await Promise.all([
      apiFetch(`/track/${encodeURIComponent(userId)}${query}`),
      apiFetch(`/track/${encodeURIComponent(userId)}/summary`)
    ]);

    renderTracker(trackerRes.data, userId);
    renderMonthlySummary(summaryRes.data.months);
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    setLoading(false);
  }
}

function renderTracker(data, userId) {
  const isFiltered = state.trackerFilter.start || state.trackerFilter.end;

  if (!data.entries?.length) {
    els.trackerContent.innerHTML = `
      <div class="empty-state card">
        <span class="empty-icon">📋</span>
        <p>${isFiltered ? 'No entries for the selected date range.' : 'No saved entries yet.'}</p>
        ${!isFiltered ? `<button class="btn btn-primary btn-sm" data-view="calculator">Go to Calculator</button>` : ''}
      </div>`;
    return;
  }

  const summary = data.total_kg ? `
    <div class="tracker-summary card mb-4">
      <div class="tracker-summary-total">
        <strong>${data.total_kg.toFixed(2)} kg CO₂e</strong>
        <small>Total tracked</small>
      </div>
      ${Object.entries(data.by_category || {}).map(([cat, val]) => `
        <div class="tracker-summary-cat">
          <span class="tracker-cat-swatch" style="background:${CHART_COLORS[cat] || 'var(--leaf)'}"></span>
          <strong>${val.toFixed(1)} kg</strong>
          <small>${cat}</small>
        </div>`).join('')}
    </div>` : '';

  const rows = data.entries.map(e => {
    const cat      = state.catalog?.[e.category];
    const typeData = cat?.find(t => t.type === e.type);
    const icon     = typeData?.icon || '📊';
    const label    = typeData?.label || e.type;
    const unit     = typeData?.unit  || '';
    const kg       = e.kg_co2e != null ? e.kg_co2e.toFixed(2) : '—';
    const date     = new Date(e.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
    return `
      <div class="tracker-entry-row" role="listitem" data-id="${e.id}">
        <span class="te-icon" aria-hidden="true">${icon}</span>
        <div class="te-info">
          <div class="te-label">${escHtml(label)}</div>
          <div class="te-meta">${e.quantity} ${unit} · ${e.category}</div>
        </div>
        <span class="te-co2">${kg} kg</span>
        <span class="te-date">${date}</span>
        <button class="te-edit" data-id="${e.id}" data-qty="${e.quantity}" data-unit="${escHtml(unit)}" aria-label="Edit quantity for ${escHtml(label)}">✏</button>
        <button class="te-del"  data-id="${e.id}" aria-label="Delete ${escHtml(label)}">🗑</button>
      </div>`;
  }).join('');

  els.trackerContent.innerHTML = `
    ${summary}
    <div class="card" style="padding:0;overflow:hidden">
      <div role="list" aria-label="Tracked activities">${rows}</div>
    </div>
    <div class="tracker-actions">
      <a href="/api/track/${encodeURIComponent(userId)}/export"
         download="carbontrace-${encodeURIComponent(userId)}.csv"
         class="btn btn-secondary btn-sm">⬇ Export CSV</a>
    </div>`;

  els.trackerContent.querySelectorAll('.te-del').forEach(btn => {
    btn.addEventListener('click', async () => {
      const uid     = els.userId.value.trim();
      const entryId = btn.dataset.id;
      if (!uid || !entryId) return;
      const lbl = btn.closest('[data-id]')?.querySelector('.te-label')?.textContent || 'this entry';
      const ok  = await showConfirm(`Delete "${lbl}"?`);
      if (!ok) return;
      try {
        await apiFetch(`/track/${encodeURIComponent(uid)}/${entryId}`, { method: 'DELETE' });
        showToast('Entry deleted.', 'success');
        loadTracker();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });

  els.trackerContent.querySelectorAll('.te-edit').forEach(btn => {
    btn.addEventListener('click', () => {
      const row = btn.closest('.tracker-entry-row');
      if (row.classList.contains('editing')) return;
      row.classList.add('editing');

      const entryId    = btn.dataset.id;
      const currentQty = btn.dataset.qty;
      const unit       = btn.dataset.unit;

      const editForm = document.createElement('div');
      editForm.className = 'te-edit-form';
      editForm.innerHTML = `
        <input type="number" class="te-qty-input" value="${currentQty}" min="0" step="any"
               aria-label="New quantity" />
        <span class="te-edit-unit">${unit}</span>
        <button class="btn btn-primary btn-sm te-save-btn">Save</button>
        <button class="btn btn-ghost   btn-sm te-cancel-btn">Cancel</button>`;
      row.appendChild(editForm);

      const qtyInput = editForm.querySelector('.te-qty-input');
      qtyInput.focus();
      qtyInput.select();

      const cancel = () => { row.classList.remove('editing'); editForm.remove(); };
      editForm.querySelector('.te-cancel-btn').addEventListener('click', cancel);
      qtyInput.addEventListener('keydown', e => { if (e.key === 'Escape') cancel(); });

      const save = async () => {
        const newQty = parseFloat(qtyInput.value);
        if (isNaN(newQty) || newQty < 0) { showToast('Enter a valid quantity.', 'error'); return; }
        const uid = els.userId.value.trim();
        try {
          await apiFetch(`/track/${encodeURIComponent(uid)}/${entryId}`, {
            method: 'PUT',
            body:   JSON.stringify({ quantity: newQty })
          });
          showToast('Entry updated.', 'success');
          loadTracker();
        } catch (err) {
          showToast(err.message, 'error');
        }
      };

      editForm.querySelector('.te-save-btn').addEventListener('click', save);
      qtyInput.addEventListener('keydown', e => { if (e.key === 'Enter') save(); });
    });
  });
}

// ─── Monthly Summary Chart ────────────────────────────────────────────────────
function renderMonthlySummary(months) {
  if (!months?.length) { els.monthlyChart.classList.add('hidden'); return; }

  const maxKg = Math.max(...months.map(m => m.total_kg));
  const bars  = months.map(m => {
    const pct  = maxKg > 0 ? (m.total_kg / maxKg * 100).toFixed(0) : 0;
    const [yr, mo] = m.month.split('-');
    const label    = new Date(parseInt(yr), parseInt(mo) - 1).toLocaleString('default', { month: 'short', year: '2-digit' });
    return `
      <div class="month-bar-row">
        <span class="month-label">${label}</span>
        <div class="month-bar-bg" aria-hidden="true">
          <div class="month-bar" style="width:${pct}%"></div>
        </div>
        <span class="month-value">${m.total_kg.toFixed(1)} kg</span>
        <span class="month-count">${m.entry_count} entries</span>
      </div>`;
  }).join('');

  els.monthlyChart.innerHTML = `
    <div class="card monthly-chart-card">
      <div class="insight-label">Monthly Trend</div>
      <div class="month-bars">${bars}</div>
    </div>`;
  els.monthlyChart.classList.remove('hidden');
}

// ─── Tracker Date Filter ──────────────────────────────────────────────────────
els.filterApplyBtn.addEventListener('click', () => {
  state.trackerFilter.start = els.filterStart.value || null;
  state.trackerFilter.end   = els.filterEnd.value   || null;
  loadTracker();
});

els.filterClearBtn.addEventListener('click', () => {
  state.trackerFilter = { start: null, end: null };
  els.filterStart.value = '';
  els.filterEnd.value   = '';
  loadTracker();
});

document.querySelectorAll('.preset-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const now   = new Date();
    const today = now.toISOString().slice(0, 10);
    let start   = null;
    switch (btn.dataset.preset) {
      case 'month':
        start = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
        break;
      case '3months': {
        const d = new Date(now); d.setMonth(d.getMonth() - 3);
        start = d.toISOString().slice(0, 10);
        break;
      }
      case 'year':
        start = `${now.getFullYear()}-01-01`;
        break;
    }
    state.trackerFilter = { start, end: btn.dataset.preset !== 'all' ? today : null };
    els.filterStart.value = state.trackerFilter.start || '';
    els.filterEnd.value   = state.trackerFilter.end   || '';
    loadTracker();
  });
});

// ─── Action Plan ──────────────────────────────────────────────────────────────
els.getPlanBtn.addEventListener('click', generatePlan);
els.ambitionSelect.addEventListener('change', () => { if (state.lastFootprint) generatePlan(); });

async function generatePlan() {
  if (!state.lastFootprint) {
    showToast('Calculate your footprint first to get a personalised plan.', 'error');
    return;
  }
  setLoading(true);
  try {
    const ambition = els.ambitionSelect.value;
    const data     = await apiFetch('/plan', {
      method: 'POST',
      body:   JSON.stringify({ by_category: state.lastFootprint.by_category, ambition })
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

  const totalSaving = planData.actions.reduce((s, a) =>
    s + (a.saving_kg_per_month || (a.saving_kg_per_week ? a.saving_kg_per_week * 4.33 : 0) || (a.saving_kg_per_year ? a.saving_kg_per_year / 12 : 0)), 0
  );

  els.planContent.innerHTML = `
    ${totalSaving > 0 ? `
      <div class="plan-savings-banner card mb-4">
        <span aria-hidden="true" style="font-size:1.5rem">🌱</span>
        <div>
          <strong>Potential saving: ~${totalSaving.toFixed(1)} kg CO₂e / month</strong>
          <p class="insight-sub">if you adopt all ${planData.actions.length} actions below</p>
        </div>
      </div>` : ''}
    <div class="plan-actions" role="list" aria-label="Recommended actions">
      ${planData.actions.map((action, i) => {
        const color = CHART_COLORS[action.category] || 'var(--leaf)';
        return `
          <div class="plan-action-card" role="listitem" style="border-left-color:${color}">
            <span class="action-number" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span>
            <div class="action-body">
              <p class="action-tip">${escHtml(action.tip)}</p>
              <div class="action-meta">
                <span class="action-cat" style="background:${color}22;color:${color}">${action.category}</span>
                <span class="difficulty-badge diff-${action.difficulty}">${action.difficulty}</span>
                ${action.saving_kg_per_week  ? `<span>~${action.saving_kg_per_week} kg/week</span>`  : ''}
                ${action.saving_kg_per_month ? `<span>~${action.saving_kg_per_month} kg/month</span>` : ''}
                ${action.saving_kg_per_year  ? `<span>~${action.saving_kg_per_year} kg/year</span>`  : ''}
              </div>
            </div>
          </div>`;
      }).join('')}
    </div>`;
}

// ─── XSS prevention ───────────────────────────────────────────────────────────
function escHtml(str) {
  const d = document.createElement('div');
  d.textContent = String(str);
  return d.innerHTML;
}

// ─── Onboarding ───────────────────────────────────────────────────────────────
function checkOnboarding() {
  try {
    if (localStorage.getItem(LS_ONBOARD_KEY)) return;
    els.onboardModal.classList.remove('hidden');
    els.onboardDismiss.addEventListener('click', () => {
      els.onboardModal.classList.add('hidden');
      try { localStorage.setItem(LS_ONBOARD_KEY, '1'); } catch (_) {}
    }, { once: true });
    els.onboardModal.addEventListener('keydown', e => {
      if (e.key === 'Escape') els.onboardDismiss.click();
    }, { once: true });
  } catch (_) {}
}

// ─── Init ─────────────────────────────────────────────────────────────────────
async function init() {
  els.userId.value = loadUserId();
  loadSession();
  await loadCatalog();
  if (state.entries.length > 0) {
    renderEntriesList();
    renderQuickSummary();
  }
  if (state.lastFootprint?.insights && state.lastFootprint?.by_category) {
    renderInsights(state.lastFootprint.insights, state.lastFootprint.by_category);
  }
  checkOnboarding();
}

init();
