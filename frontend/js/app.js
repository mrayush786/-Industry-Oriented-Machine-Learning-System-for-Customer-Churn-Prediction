/**
 * app.js — BehaviorIQ Main Application Logic
 * Industry-Oriented Customer Behavior Analysis Platform
 */

const BASE_URL = 'http://localhost:5000/api';

// ── Global State ──────────────────────────────────────────────────────────────
let currentPage   = 1;
let metricsData   = null;
let activeModel   = 'Random Forest';
let searchTimeout = null;
let tabsLoaded    = {};

// ── Init ──────────────────────────────────────────────────────────────────────
window.addEventListener('DOMContentLoaded', init);

async function init() {
  updateStatus('loading', 'Connecting…');
  setStep(1, 'active');

  try {
    const health = await fetchJSON(`${BASE_URL}/health`);
    setStep(1, 'done', '✅ Backend connected');

    if (!health.trained) {
      setStep(2, 'active');
      document.getElementById('loadingText').textContent = 'Training ML models (first run)…';
      document.getElementById('loadingStatus').textContent = 'This may take 30–60 seconds…';
      await triggerTraining(true);
      return;
    }

    setStep(2, 'active');
    await loadCoreData();
    setStep(2, 'done', '✅ ML models loaded');

    setStep(3, 'active');
    await loadOverviewData();
    setStep(3, 'done', '✅ Analytics ready');

    hideOverlay();
    updateStatus('ok', 'System ready');

  } catch (err) {
    updateStatus('error', 'Backend offline');
    document.getElementById('loadingText').textContent = '⚠️ Cannot connect to backend';
    document.getElementById('loadingStatus').textContent = 'Is run.py running? Try: python run.py';
    setTimeout(hideOverlay, 4000);
    console.error(err);
  }
}

async function loadCoreData() {
  const [stats, metrics] = await Promise.allSettled([
    loadStats(),
    loadMetrics(),
  ]);
}

async function loadOverviewData() {
  await Promise.allSettled([
    loadChurnDistribution(),
    loadCustomers(1),
    loadFeatureImportance(),
    loadDonut(),
  ]);
}

// ── API Helpers ───────────────────────────────────────────────────────────────
async function fetchJSON(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${url}`);
  return res.json();
}

async function postJSON(url, body) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  return res.json();
}

// ── Tab Navigation ────────────────────────────────────────────────────────────
function switchTab(tabName, el) {
  // Update panels
  document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
  document.getElementById(`tab-${tabName}`).classList.add('active');

  // Update sidebar
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  if (el) el.classList.add('active');

  // Update breadcrumb
  const labels = {
    overview: 'Overview', analytics: 'Analytics',
    segmentation: 'Segmentation', forecasting: 'Forecasting',
    cohort: 'Cohort Analysis', predictions: 'Real-Time Predictions',
    customers: 'Customer Dataset', recommendations: 'AI Recommendations'
  };
  const el2 = document.getElementById('currentTabName');
  if (el2) el2.textContent = labels[tabName] || tabName;

  // Lazy load tab data
  if (!tabsLoaded[tabName]) {
    tabsLoaded[tabName] = true;
    lazyLoadTab(tabName);
  }
}

async function lazyLoadTab(tabName) {
  switch (tabName) {
    case 'segmentation':
      await loadSegments();
      break;
    case 'forecasting':
      await loadForecasting();
      break;
    case 'cohort':
      await loadCohort();
      break;
    case 'recommendations':
      await loadRecommendations();
      break;
    case 'analytics':
      if (metricsData) updateMetricsPanel(activeModel);
      break;
  }
}

function toggleSidebar() {
  const sidebar = document.getElementById('sidebar');
  const main = document.querySelector('.main-content');
  sidebar.classList.toggle('collapsed');
  main.classList.toggle('expanded');
}

// ── Stats / KPIs ──────────────────────────────────────────────────────────────
async function loadStats() {
  try {
    const s = await fetchJSON(`${BASE_URL}/stats`);

    animateCount('kpiTotal',      s.total_customers,      '', '');
    animateCount('kpiChurnRate',  s.churn_rate,           '', '%');
    animateCount('kpiAvgTenure',  s.avg_tenure,           '', 'm');
    animateCount('kpiAvgCharges', s.avg_monthly_charges,  '$', '');
    animateCount('kpiRevRisk',    s.revenue_at_risk,      '$', '', true);

    if (s.avg_satisfaction) animateCount('kpiSatisfaction', s.avg_satisfaction, '', '/10');
    if (s.avg_nps)          document.getElementById('kpiNPS').textContent = Math.round(s.avg_nps);

    // Topbar
    document.getElementById('headerChurnRate').textContent = s.churn_rate.toFixed(1) + '%';

    // Quick insights
    const month2month = document.getElementById('insightChurnText');
    const retention = document.getElementById('insightRetainText');
    if (month2month) month2month.textContent = `${s.churn_rate.toFixed(1)}% of customers are at risk of leaving. Revenue at risk: $${formatMoney(s.revenue_at_risk)}/month.`;
    if (retention) retention.textContent = `${(100 - s.churn_rate).toFixed(1)}% retention rate. Avg customer tenure: ${s.avg_tenure} months.`;

    return s;
  } catch (e) { console.warn('Stats load failed', e); }
}

// ── Metrics ───────────────────────────────────────────────────────────────────
async function loadMetrics() {
  try {
    const data = await fetchJSON(`${BASE_URL}/metrics`);
    metricsData = data;

    const bestName = data.best_model;
    document.getElementById('kpiBestName').textContent = bestName + ' (best)';

    if (data.models[bestName]) {
      const auc = data.models[bestName].metrics.roc_auc;
      animateCount('kpiBestAuc', auc, '', '%');
      document.getElementById('headerAuc').textContent = auc.toFixed(1) + '%';
    }

    // Sync global model to best
    const gSel = document.getElementById('globalModelSelect');
    if (gSel) { gSel.value = bestName; activeModel = bestName; }

    // Mark best tab
    document.querySelectorAll('.model-tab').forEach(tab => {
      if (tab.dataset.model === bestName) {
        const old = tab.innerHTML;
        if (!old.includes('best-badge')) {
          tab.innerHTML = old + ' <span class="best-badge">⭐ Best</span>';
        }
      }
    });

    renderModelCompareChart(data.models);
    updateMetricsPanel(activeModel);
    loadRocCurve(activeModel);

    // Model insight
    const insightModelText = document.getElementById('insightModelText');
    if (insightModelText && data.models[bestName]) {
      const m = data.models[bestName].metrics;
      insightModelText.textContent = `${bestName} achieves ${m.roc_auc.toFixed(1)}% AUC with ${m.accuracy.toFixed(1)}% accuracy. Ready for production deployment.`;
    }

    return data;
  } catch (e) { console.warn('Metrics load failed', e); }
}

function updateMetricsPanel(modelName) {
  if (!metricsData || !metricsData.models[modelName]) return;
  const m = metricsData.models[modelName].metrics;

  setMetric('mAccuracy',  m.accuracy);
  setMetric('mPrecision', m.precision);
  setMetric('mRecall',    m.recall);
  setMetric('mF1',        m.f1_score);
  setMetric('mAuc',       m.roc_auc);

  const cm = m.confusion_matrix;
  if (cm) {
    document.getElementById('cmTN').textContent = cm.tn.toLocaleString();
    document.getElementById('cmFP').textContent = cm.fp.toLocaleString();
    document.getElementById('cmFN').textContent = cm.fn.toLocaleString();
    document.getElementById('cmTP').textContent = cm.tp.toLocaleString();
    document.getElementById('cmSubtitle').textContent = `Model: ${modelName}`;
  }
}

function setMetric(id, val) {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = val + '%';
  el.className = 'metric-chip-value ' + (val >= 80 ? 'good' : val >= 65 ? 'mid' : 'bad');
}

async function loadRocCurve(modelName) {
  try {
    const roc = await fetchJSON(`${BASE_URL}/roc-curve?model=${encodeURIComponent(modelName)}`);
    renderRocChart(roc);
    const el = document.getElementById('rocSubtitle');
    if (el) el.textContent = `Model: ${modelName}`;
  } catch (e) { console.warn('ROC load failed', e); }
}

// ── Churn Distribution ────────────────────────────────────────────────────────
async function loadChurnDistribution() {
  try {
    const d = await fetchJSON(`${BASE_URL}/churn-distribution`);
    renderContractChart(d.by_contract);
    renderTenureChart(d.by_tenure);
    renderInternetChart(d.by_internet);
    if (d.monthly_charges) renderMonthlyChargesChart(d.monthly_charges);
  } catch (e) { console.warn('Distribution load failed', e); }
}

// ── Feature Importance ────────────────────────────────────────────────────────
async function loadFeatureImportance() {
  const model = document.getElementById('featureModelSelect')?.value || activeModel;
  try {
    const data = await fetchJSON(`${BASE_URL}/feature-importance?model=${encodeURIComponent(model)}`);
    renderFeatureChart(data);
  } catch (e) { console.warn('Feature importance load failed', e); }
}

// ── Donut ─────────────────────────────────────────────────────────────────────
async function loadDonut() {
  try {
    const s = await fetchJSON(`${BASE_URL}/stats`);
    renderDonutChart(s.churned, s.retained);
  } catch (e) { /* silent */ }
}

// ── Customers Table ───────────────────────────────────────────────────────────
async function loadCustomers(page) {
  currentPage = page;
  const search = document.getElementById('searchInput')?.value.trim() || '';
  const filter = document.getElementById('churnFilter')?.value || '';

  const params = new URLSearchParams({ page, per_page: 20 });
  if (search) params.set('search', search);
  if (filter !== '') params.set('churn', filter);

  try {
    const data = await fetchJSON(`${BASE_URL}/customers?${params}`);
    renderCustomerTable(data);
  } catch (e) {
    const body = document.getElementById('customerTableBody');
    if (body) body.innerHTML = `<tr><td colspan="11" class="table-loading">Failed to load customers</td></tr>`;
  }
}

function renderCustomerTable(data) {
  const tbody = document.getElementById('customerTableBody');
  if (!data.customers || data.customers.length === 0) {
    tbody.innerHTML = `<tr><td colspan="11" class="table-loading">No customers found</td></tr>`;
    return;
  }

  tbody.innerHTML = data.customers.map(c => {
    const sat = c.SatisfactionScore ? parseFloat(c.SatisfactionScore).toFixed(1) : '—';
    const nps = c.NPS !== undefined ? c.NPS : '—';
    const region = c.Region || '—';
    return `
    <tr>
      <td>${c.CustomerID}</td>
      <td>${c.gender}</td>
      <td>${c.tenure}m</td>
      <td>${c.Contract}</td>
      <td>${c.InternetService}</td>
      <td>$${parseFloat(c.MonthlyCharges).toFixed(2)}</td>
      <td>$${parseFloat(c.TotalCharges).toFixed(2)}</td>
      <td>${sat}</td>
      <td>${nps}</td>
      <td>${region}</td>
      <td><span class="churn-pill ${c.Churn === 1 ? 'yes' : 'no'}">${c.Churn === 1 ? 'Churned' : 'Active'}</span></td>
    </tr>`;
  }).join('');

  const info    = document.getElementById('paginationInfo');
  const total   = document.getElementById('tableTotal');
  const pageInd = document.getElementById('pageIndicator');

  if (info)    info.textContent    = `${data.total.toLocaleString()} records`;
  if (total)   total.textContent   = `${data.total.toLocaleString()} customers`;
  if (pageInd) pageInd.textContent = `Page ${data.page} / ${data.pages}`;

  document.getElementById('prevBtn').disabled = (data.page <= 1);
  document.getElementById('nextBtn').disabled = (data.page >= data.pages);
}

function debounceSearch() {
  clearTimeout(searchTimeout);
  searchTimeout = setTimeout(() => loadCustomers(1), 350);
}

// ── Segmentation ──────────────────────────────────────────────────────────────
async function loadSegments() {
  try {
    const data = await fetchJSON(`${BASE_URL}/segments`);
    renderSegmentCards(data.segments);
    renderRFMScatter(data.rfm_scatter, data.segments);
    renderSegmentPie(data.segments);
    renderSegmentChurnBar(data.segments);
  } catch (e) {
    const el = document.getElementById('segmentCards');
    if (el) el.innerHTML = '<div style="color:var(--rose);padding:20px;">Failed to load segments: ' + e.message + '</div>';
    console.error('Segments load failed', e);
  }
}

// ── Forecasting ───────────────────────────────────────────────────────────────
async function loadForecasting() {
  try {
    const data = await fetchJSON(`${BASE_URL}/revenue-forecast`);
    renderForecastKPIs(data.forecast);
    renderMRRForecastChart(data.forecast);
    renderLTVDistChart(data.ltv);
    renderChurnLossChart(data.forecast);
    renderRegionalCharts(data.regional);
    renderSatisfactionTrendChart(data.satisfaction_trends);
  } catch (e) {
    console.error('Forecasting load failed', e);
  }
}

// ── Cohort ────────────────────────────────────────────────────────────────────
async function loadCohort() {
  try {
    const data = await fetchJSON(`${BASE_URL}/cohort`);
    renderCohortHeatmap(data);
    renderRetentionCurve(data);
    renderCohortBar(data);
  } catch (e) {
    const el = document.getElementById('cohortHeatmap');
    if (el) el.innerHTML = '<div style="color:var(--rose);padding:20px;">Failed to load cohort data: ' + e.message + '</div>';
    console.error('Cohort load failed', e);
  }
}

// ── Recommendations ───────────────────────────────────────────────────────────
async function loadRecommendations() {
  try {
    const data = await fetchJSON(`${BASE_URL}/recommendations`);
    renderRecommendationSummary(data.summary);
    renderRecommendationCards(data.recommendations);
  } catch (e) {
    const el = document.getElementById('recCards');
    if (el) el.innerHTML = '<div style="color:var(--rose);padding:20px;">Failed to load recommendations: ' + e.message + '</div>';
    console.error('Recommendations load failed', e);
  }
}

function renderRecommendationSummary(summary) {
  if (!summary) return;
  const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
  set('recCritical', summary.critical_count || 0);
  set('recHigh', summary.high_count || 0);
  set('recMedium', summary.medium_count || 0);
  set('recStrategic', summary.strategic_count || 0);
  set('recRevenue', summary.total_potential_revenue || '—');
}

function renderRecommendationCards(recs) {
  const container = document.getElementById('recCards');
  if (!container) return;
  if (!recs || recs.length === 0) {
    container.innerHTML = '<div class="rec-loading">No recommendations available yet. Train models first.</div>';
    return;
  }

  const priorityColors = {
    'Critical': { bg:'rgba(244,63,94,0.1)', border:'rgba(244,63,94,0.25)', text:'var(--rose)' },
    'High':     { bg:'rgba(249,115,22,0.1)', border:'rgba(249,115,22,0.25)', text:'var(--orange)' },
    'Medium':   { bg:'rgba(234,179,8,0.1)', border:'rgba(234,179,8,0.25)', text:'var(--amber)' },
    'Strategic':{ bg:'rgba(139,92,246,0.1)', border:'rgba(139,92,246,0.25)', text:'var(--violet)' },
  };

  container.innerHTML = recs.map(rec => {
    const pc = priorityColors[rec.priority] || priorityColors['Medium'];
    const actions = (rec.actions || []).map(a => `<li>${a}</li>`).join('');
    return `
    <div class="rec-card" style="border-left: 3px solid ${rec.priority_color || pc.border}">
      <div class="rec-card-header">
        <div class="rec-icon">${rec.icon}</div>
        <div class="rec-meta">
          <div class="rec-title">${rec.title}</div>
          <div class="rec-badges">
            <span class="rec-badge" style="background:${pc.bg};border-color:${pc.border};color:${pc.text}">${rec.priority}</span>
            <span class="rec-badge" style="background:rgba(99,102,241,0.1);border-color:rgba(99,102,241,0.2);color:var(--indigo)">${rec.category}</span>
            <span class="rec-badge" style="background:rgba(16,185,129,0.1);border-color:rgba(16,185,129,0.2);color:var(--emerald)">ROI: ${rec.expected_roi}</span>
          </div>
        </div>
      </div>
      <div class="rec-card-body">
        <div class="rec-insight">
          <div class="rec-section-label">💡 Insight</div>
          <div class="rec-insight-text">${rec.insight}</div>
        </div>
        <div>
          <div class="rec-section-label">💰 Expected Impact</div>
          <div class="rec-impact-text">${rec.impact}</div>
        </div>
        <div>
          <div class="rec-section-label">✅ Action Items</div>
          <ul class="rec-actions">${actions}</ul>
        </div>
      </div>
      <div class="rec-footer">
        <div class="rec-footer-item"><strong>Timeline:</strong> ${rec.timeline}</div>
        <div class="rec-footer-item"><strong>Effort:</strong> ${rec.effort}</div>
        <div class="rec-footer-item"><strong>Risk Level:</strong> N/A → addressed</div>
      </div>
    </div>`;
  }).join('');
}

// ── Model Switching ───────────────────────────────────────────────────────────
function switchModel(tabEl) {
  document.querySelectorAll('.model-tab').forEach(t => t.classList.remove('active'));
  tabEl.classList.add('active');
  activeModel = tabEl.dataset.model;
  updateMetricsPanel(activeModel);
  loadRocCurve(activeModel);
}

// ── Training ──────────────────────────────────────────────────────────────────
async function triggerTraining(silent = false) {
  const btn = document.getElementById('trainBtn');
  if (btn) { btn.disabled = true; btn.textContent = '⏳ Training…'; }
  updateStatus('loading', 'Training…');

  if (!silent) {
    showToast('🧠 Training all ML models — this may take ~60s…', 'info');
    document.getElementById('loadingOverlay').classList.remove('hidden');
    document.getElementById('loadingText').textContent = 'Training ML Models…';
    document.getElementById('loadingStatus').textContent = 'Running full scikit-learn pipeline…';
  }

  try {
    const data = await postJSON(`${BASE_URL}/train`, {});
    if (!data.success) throw new Error(data.error || 'Training failed');

    showToast('✅ All models trained successfully!', 'success');
    metricsData = null;
    tabsLoaded = {};

    await loadCoreData();
    await loadOverviewData();
    updateStatus('ok', 'Models ready');
    hideOverlay();

  } catch (err) {
    showToast('❌ Training failed: ' + err.message, 'error');
    updateStatus('error', 'Training failed');
    hideOverlay();
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = '⚡ Retrain Models'; }
  }
}

// ── Export ────────────────────────────────────────────────────────────────────
async function exportAnalysis() {
  try {
    showToast('📤 Generating export…', 'info');
    const data = await fetchJSON(`${BASE_URL}/export`);
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href = url;
    a.download = `behavioriq_report_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    showToast('✅ Report exported successfully!', 'success');
  } catch (e) {
    showToast('❌ Export failed: ' + e.message, 'error');
  }
}

// ── UI Helpers ────────────────────────────────────────────────────────────────
function updateStatus(type, text) {
  const dot  = document.getElementById('statusDot');
  const span = document.getElementById('statusText');
  if (!dot || !span) return;
  dot.className = 'status-dot' + (type === 'loading' ? ' loading' : type === 'error' ? ' error' : '');
  span.textContent = text;
}

function setStep(n, state, label) {
  const el = document.getElementById(`step${n}`);
  if (!el) return;
  el.className = 'step ' + state;
  if (label) el.textContent = label;
}

function hideOverlay() {
  const ol = document.getElementById('loadingOverlay');
  if (ol) ol.classList.add('hidden');
}

function formatMoney(val) {
  if (val >= 1000000) return (val / 1000000).toFixed(1) + 'M';
  if (val >= 1000)    return (val / 1000).toFixed(1) + 'K';
  return val.toFixed(0);
}

function animateCount(id, target, prefix = '', suffix = '', money = false) {
  const el = document.getElementById(id);
  if (!el) return;
  const dur = 1200;
  const start = performance.now();

  function step(ts) {
    const progress = Math.min((ts - start) / dur, 1);
    const ease = 1 - Math.pow(1 - progress, 3);
    const value = target * ease;
    let formatted;
    if (money && value >= 1000) {
      formatted = prefix + formatMoney(value) + suffix;
    } else {
      const dec = (target % 1 !== 0) ? 1 : 0;
      formatted = prefix + value.toFixed(dec) + suffix;
    }
    el.textContent = formatted;
    if (progress < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}

let toastId = 0;
function showToast(msg, type = 'info') {
  const container = document.getElementById('toastContainer');
  if (!container) return;
  const id = ++toastId;
  const icons = { success: '✅', error: '❌', info: 'ℹ️' };
  const div = document.createElement('div');
  div.className = `toast ${type}`;
  div.id = `toast-${id}`;
  div.innerHTML = `<span>${icons[type] || 'ℹ️'}</span><span>${msg}</span>`;
  container.appendChild(div);
  setTimeout(() => div.remove(), 5000);
}

// ── Global model selector sync ────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  const gSel = document.getElementById('globalModelSelect');
  if (gSel) {
    gSel.addEventListener('change', () => {
      activeModel = gSel.value;
      const pModel = document.getElementById('p_model');
      if (pModel) pModel.value = gSel.value;
      if (metricsData) updateMetricsPanel(activeModel);
      loadRocCurve(activeModel);
    });
  }
});
