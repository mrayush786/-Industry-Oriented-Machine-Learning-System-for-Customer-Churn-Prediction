/**
 * charts.js — Chart.js rendering for BehaviorIQ
 * All chart instances managed here
 */

const CHART_DEFAULTS = {
  color: 'rgba(240, 246, 255, 0.85)',
  gridColor: 'rgba(255,255,255,0.05)',
  fontFamily: "'Inter', system-ui, sans-serif",
};

// Shared plugin config
Chart.defaults.color = CHART_DEFAULTS.color;
Chart.defaults.font.family = CHART_DEFAULTS.fontFamily;

// Registry of chart instances
const CHARTS = {};

function destroyChart(id) {
  if (CHARTS[id]) { CHARTS[id].destroy(); delete CHARTS[id]; }
}

function mkChart(id, config) {
  destroyChart(id);
  const canvas = document.getElementById(id);
  if (!canvas) return null;
  CHARTS[id] = new Chart(canvas, config);
  return CHARTS[id];
}

// ── Color Palettes ────────────────────────────────────────────────────────────
const PALETTE = {
  blue:    '#3b82f6',
  cyan:    '#06b6d4',
  violet:  '#8b5cf6',
  emerald: '#10b981',
  rose:    '#f43f5e',
  amber:   '#f59e0b',
  indigo:  '#6366f1',
  teal:    '#14b8a6',
  orange:  '#f97316',
};

const BG = (hex, alpha = 0.15) => hex + Math.round(alpha * 255).toString(16).padStart(2, '0');

// ── Donut Chart ───────────────────────────────────────────────────────────────
function renderDonutChart(churned, retained) {
  mkChart('donutChart', {
    type: 'doughnut',
    data: {
      labels: ['Churned', 'Retained'],
      datasets: [{
        data: [churned, retained],
        backgroundColor: ['rgba(244,63,94,0.8)', 'rgba(16,185,129,0.8)'],
        borderColor:     ['#f43f5e', '#10b981'],
        borderWidth: 2,
        hoverOffset: 8,
      }]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      cutout: '70%',
      plugins: {
        legend: { position: 'bottom', labels: { padding: 16, font: { size: 12 } } },
        tooltip: {
          callbacks: {
            label: ctx => {
              const total = ctx.dataset.data.reduce((a, b) => a + b, 0);
              const pct = ((ctx.parsed / total) * 100).toFixed(1);
              return ` ${ctx.label}: ${ctx.parsed.toLocaleString()} (${pct}%)`;
            }
          }
        }
      }
    }
  });
}

// ── Contract Bar Chart ────────────────────────────────────────────────────────
function renderContractChart(data) {
  if (!data || !data.length) return;
  mkChart('contractChart', {
    type: 'bar',
    data: {
      labels: data.map(d => d.Contract),
      datasets: [{
        label: 'Churn Rate (%)',
        data:  data.map(d => d.rate),
        backgroundColor: ['rgba(244,63,94,0.7)', 'rgba(245,158,11,0.7)', 'rgba(16,185,129,0.7)'],
        borderColor:     ['#f43f5e', '#f59e0b', '#10b981'],
        borderWidth: 2,
        borderRadius: 8,
        borderSkipped: false,
      }]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { grid: { color: CHART_DEFAULTS.gridColor } },
        y: {
          grid: { color: CHART_DEFAULTS.gridColor },
          ticks: { callback: v => v + '%' },
          beginAtZero: true
        }
      }
    }
  });
}

// ── Tenure Chart ──────────────────────────────────────────────────────────────
function renderTenureChart(data) {
  if (!data || !data.length) return;
  const col = data[0].TenureBucket !== undefined ? 'TenureBucket' : 'TenureBucket';
  const labelKey = Object.keys(data[0])[0];
  mkChart('tenureChart', {
    type: 'line',
    data: {
      labels: data.map(d => d[labelKey] || d.TenureBucket),
      datasets: [{
        label: 'Churn Rate (%)',
        data: data.map(d => d.rate),
        borderColor: PALETTE.rose,
        backgroundColor: 'rgba(244,63,94,0.1)',
        pointBackgroundColor: PALETTE.rose,
        pointRadius: 5, pointHoverRadius: 8,
        fill: true, tension: 0.4,
        borderWidth: 2,
      }]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { grid: { color: CHART_DEFAULTS.gridColor } },
        y: { grid: { color: CHART_DEFAULTS.gridColor }, ticks: { callback: v => v + '%' }, beginAtZero: true }
      }
    }
  });
}

// ── Internet Service Chart ────────────────────────────────────────────────────
function renderInternetChart(data) {
  if (!data || !data.length) return;
  const labelKey = Object.keys(data[0])[0];
  mkChart('internetChart', {
    type: 'bar',
    data: {
      labels: data.map(d => d[labelKey] || d.InternetService),
      datasets: [{
        label: 'Churn Rate (%)',
        data: data.map(d => d.rate),
        backgroundColor: [PALETTE.blue, PALETTE.rose, PALETTE.emerald].map(c => c + 'bb'),
        borderColor: [PALETTE.blue, PALETTE.rose, PALETTE.emerald],
        borderWidth: 2,
        borderRadius: 8,
        borderSkipped: false,
      }]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { grid: { color: CHART_DEFAULTS.gridColor } },
        y: { grid: { color: CHART_DEFAULTS.gridColor }, ticks: { callback: v => v + '%' }, beginAtZero: true }
      }
    }
  });
}

// ── Monthly Charges Chart ─────────────────────────────────────────────────────
function renderMonthlyChargesChart(data) {
  if (!data || !data.labels) return;
  mkChart('monthlyChargesChart', {
    type: 'bar',
    data: {
      labels: data.labels,
      datasets: [
        {
          label: 'Churned',
          data: data.churned,
          backgroundColor: 'rgba(244,63,94,0.65)',
          borderColor: '#f43f5e',
          borderWidth: 1,
          borderRadius: 4,
        },
        {
          label: 'Retained',
          data: data.retained,
          backgroundColor: 'rgba(16,185,129,0.65)',
          borderColor: '#10b981',
          borderWidth: 1,
          borderRadius: 4,
        }
      ]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { position: 'top' } },
      scales: {
        x: { grid: { color: CHART_DEFAULTS.gridColor }, stacked: false },
        y: { grid: { color: CHART_DEFAULTS.gridColor }, beginAtZero: true }
      }
    }
  });
}

// ── Model Compare Chart ───────────────────────────────────────────────────────
function renderModelCompareChart(modelsData) {
  const names   = Object.keys(modelsData);
  const metrics = ['accuracy', 'precision', 'recall', 'f1_score', 'roc_auc'];
  const colors  = [PALETTE.blue, PALETTE.emerald, PALETTE.violet];
  const bgColors = [
    'rgba(59,130,246,0.7)',
    'rgba(16,185,129,0.7)',
    'rgba(139,92,246,0.7)',
  ];

  mkChart('modelCompareChart', {
    type: 'bar',
    data: {
      labels: names,
      datasets: [{
        label: 'AUC Score (%)',
        data: names.map(n => modelsData[n].metrics.roc_auc),
        backgroundColor: bgColors,
        borderColor: colors,
        borderWidth: 2, borderRadius: 8, borderSkipped: false,
      }]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        y: { min: 50, max: 100, grid: { color: CHART_DEFAULTS.gridColor }, ticks: { callback: v => v + '%' } },
        x: { grid: { color: CHART_DEFAULTS.gridColor } }
      }
    }
  });
}

// ── ROC Curve ─────────────────────────────────────────────────────────────────
function renderRocChart(data) {
  if (!data || !data.fpr) return;
  const points = data.fpr.map((x, i) => ({ x, y: data.tpr[i] }));
  mkChart('rocChart', {
    type: 'line',
    data: {
      datasets: [
        {
          label: 'ROC Curve',
          data: points,
          borderColor: PALETTE.cyan,
          backgroundColor: 'rgba(6,182,212,0.08)',
          fill: true, tension: 0.3,
          pointRadius: 0, borderWidth: 2,
        },
        {
          label: 'Random',
          data: [{x:0,y:0},{x:1,y:1}],
          borderColor: 'rgba(255,255,255,0.15)',
          borderDash: [5,5], pointRadius: 0, borderWidth: 1,
        }
      ]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      parsing: false,
      plugins: { legend: { display: false } },
      scales: {
        x: {
          type: 'linear', min: 0, max: 1,
          title: { display: true, text: 'False Positive Rate', color: '#8ba4c4' },
          grid: { color: CHART_DEFAULTS.gridColor }
        },
        y: {
          type: 'linear', min: 0, max: 1,
          title: { display: true, text: 'True Positive Rate', color: '#8ba4c4' },
          grid: { color: CHART_DEFAULTS.gridColor }
        }
      }
    }
  });
}

// ── Feature Importance Chart ──────────────────────────────────────────────────
function renderFeatureChart(data) {
  if (!data || !data.length) return;
  const top = data.slice(0, 15).reverse();
  const gradient = top.map((_, i) => {
    const alpha = 0.5 + (i / top.length) * 0.4;
    return `rgba(59,130,246,${alpha})`;
  });

  mkChart('featureChart', {
    type: 'bar',
    data: {
      labels: top.map(d => d.feature),
      datasets: [{
        label: 'Importance',
        data: top.map(d => d.importance),
        backgroundColor: gradient,
        borderColor: 'rgba(96,165,250,0.6)',
        borderWidth: 1,
        borderRadius: 4,
      }]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      indexAxis: 'y',
      plugins: { legend: { display: false } },
      scales: {
        x: { grid: { color: CHART_DEFAULTS.gridColor }, beginAtZero: true },
        y: { grid: { color: CHART_DEFAULTS.gridColor }, ticks: { font: { size: 11 } } }
      }
    }
  });
}
