/**
 * forecasting.js — Revenue Forecasting & Cohort Analysis Charts
 */

// ── Forecast KPIs ─────────────────────────────────────────────────────────────
function renderForecastKPIs(forecast) {
  if (!forecast) return;
  const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };

  const fmt = v => v >= 1000000 ? '$' + (v/1000000).toFixed(1) + 'M' :
                   v >= 1000    ? '$' + (v/1000).toFixed(1) + 'K' :
                   '$' + v.toFixed(0);

  set('fkpiCurrentMRR',    fmt(forecast.current_mrr || 0));
  set('fkpiProjectedMRR',  fmt(forecast.projected_mrr_12m || 0));
  set('fkpiChurnCost',     fmt(forecast.total_churn_cost_12m || 0));
  set('fkpiRevenueSaved',  fmt((forecast.cumulative_revenue_saved || []).slice(-1)[0] || 0));
}

// ── MRR Forecast Area Chart ───────────────────────────────────────────────────
function renderMRRForecastChart(forecast) {
  if (!forecast || !forecast.labels) return;
  mkChart('mrrForecastChart', {
    type: 'line',
    data: {
      labels: forecast.labels,
      datasets: [
        {
          label: 'Optimistic',
          data: forecast.mrr_optimistic,
          borderColor: '#10b981',
          backgroundColor: 'rgba(16,185,129,0.08)',
          fill: true, tension: 0.4,
          pointRadius: 3, borderWidth: 2,
          borderDash: [5, 3],
        },
        {
          label: 'Baseline',
          data: forecast.mrr_baseline,
          borderColor: '#3b82f6',
          backgroundColor: 'rgba(59,130,246,0.1)',
          fill: true, tension: 0.4,
          pointRadius: 4, pointHoverRadius: 7,
          borderWidth: 3,
        },
        {
          label: 'Pessimistic',
          data: forecast.mrr_pessimistic,
          borderColor: '#f43f5e',
          backgroundColor: 'rgba(244,63,94,0.05)',
          fill: true, tension: 0.4,
          pointRadius: 3, borderWidth: 2,
          borderDash: [4, 4],
        }
      ]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { position: 'top', labels: { padding: 16 } },
        tooltip: {
          callbacks: {
            label: ctx => ` ${ctx.dataset.label}: $${ctx.parsed.y.toLocaleString(undefined, {maximumFractionDigits: 0})}`
          }
        }
      },
      scales: {
        x: { grid: { color: 'rgba(255,255,255,0.05)' } },
        y: {
          grid: { color: 'rgba(255,255,255,0.05)' },
          ticks: {
            callback: v => v >= 1000000 ? '$' + (v/1000000).toFixed(1)+'M' :
                           v >= 1000    ? '$' + (v/1000).toFixed(0)+'K' : '$'+v
          }
        }
      }
    }
  });
}

// ── LTV Distribution ──────────────────────────────────────────────────────────
function renderLTVDistChart(ltv) {
  if (!ltv || !ltv.labels) return;
  mkChart('ltvDistChart', {
    type: 'bar',
    data: {
      labels: ltv.labels,
      datasets: [
        {
          label: 'Churned',
          data: ltv.churned,
          backgroundColor: 'rgba(244,63,94,0.65)',
          borderColor: '#f43f5e', borderWidth: 1, borderRadius: 4,
        },
        {
          label: 'Retained',
          data: ltv.retained,
          backgroundColor: 'rgba(16,185,129,0.65)',
          borderColor: '#10b981', borderWidth: 1, borderRadius: 4,
        }
      ]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { position: 'top' } },
      scales: {
        x: { grid: { color: 'rgba(255,255,255,0.05)' } },
        y: { grid: { color: 'rgba(255,255,255,0.05)' }, beginAtZero: true }
      }
    }
  });
}

// ── Monthly Churn Loss Chart ──────────────────────────────────────────────────
function renderChurnLossChart(forecast) {
  if (!forecast || !forecast.labels) return;
  mkChart('churnLossChart', {
    type: 'bar',
    data: {
      labels: forecast.labels,
      datasets: [{
        label: 'Monthly Revenue Lost ($)',
        data: forecast.churn_loss,
        backgroundColor: 'rgba(249,115,22,0.65)',
        borderColor: '#f97316', borderWidth: 1, borderRadius: 4,
      }]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { grid: { color: 'rgba(255,255,255,0.05)' } },
        y: {
          grid: { color: 'rgba(255,255,255,0.05)' },
          beginAtZero: true,
          ticks: { callback: v => '$' + (v >= 1000 ? (v/1000).toFixed(0)+'K' : v) }
        }
      }
    }
  });
}

// ── Regional Charts ───────────────────────────────────────────────────────────
function renderRegionalCharts(regional) {
  if (!regional || !regional.regions) return;
  const regions = regional.regions;
  const colors = ['#3b82f6','#10b981','#8b5cf6','#f59e0b','#06b6d4'];

  mkChart('regionalRevenueChart', {
    type: 'bar',
    data: {
      labels: regions.map(r => r.region),
      datasets: [{
        label: 'Monthly Revenue ($)',
        data: regions.map(r => r.total_revenue),
        backgroundColor: colors.map(c => c + 'bb'),
        borderColor: colors, borderWidth: 2, borderRadius: 8, borderSkipped: false,
      }]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { grid: { color: 'rgba(255,255,255,0.05)' } },
        y: {
          grid: { color: 'rgba(255,255,255,0.05)' },
          beginAtZero: true,
          ticks: { callback: v => '$' + (v >= 1000 ? (v/1000).toFixed(0)+'K' : v) }
        }
      }
    }
  });

  mkChart('regionalChurnChart', {
    type: 'bar',
    data: {
      labels: regions.map(r => r.region),
      datasets: [{
        label: 'Churn Rate (%)',
        data: regions.map(r => r.churn_rate),
        backgroundColor: regions.map((_, i) => colors[i % colors.length] + 'bb'),
        borderColor: colors.slice(0, regions.length),
        borderWidth: 2, borderRadius: 8, borderSkipped: false,
      }]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { grid: { color: 'rgba(255,255,255,0.05)' } },
        y: {
          grid: { color: 'rgba(255,255,255,0.05)' },
          beginAtZero: true,
          ticks: { callback: v => v + '%' }
        }
      }
    }
  });
}

// ── Satisfaction Trend Chart ──────────────────────────────────────────────────
function renderSatisfactionTrendChart(trends) {
  if (!trends || !trends.labels) return;
  mkChart('satisfactionTrendChart', {
    type: 'line',
    data: {
      labels: trends.labels,
      datasets: [
        {
          label: 'Satisfaction Score',
          data: trends.satisfaction,
          borderColor: '#8b5cf6', backgroundColor: 'rgba(139,92,246,0.1)',
          fill: true, tension: 0.4, borderWidth: 2,
          pointRadius: 4, yAxisID: 'yLeft',
        },
        {
          label: 'Churn Rate (%)',
          data: trends.churn_rate,
          borderColor: '#f43f5e', backgroundColor: 'rgba(244,63,94,0.05)',
          fill: false, tension: 0.4, borderWidth: 2, borderDash: [5,3],
          pointRadius: 4, yAxisID: 'yRight',
        }
      ]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: { legend: { position: 'top' } },
      scales: {
        x: { grid: { color: 'rgba(255,255,255,0.05)' } },
        yLeft: {
          position: 'left', grid: { color: 'rgba(255,255,255,0.05)' },
          title: { display: true, text: 'Satisfaction Score', color: '#8b5cf6' },
          min: 0, max: 10
        },
        yRight: {
          position: 'right', grid: { display: false },
          title: { display: true, text: 'Churn Rate (%)', color: '#f43f5e' },
          ticks: { callback: v => v + '%' }, min: 0
        }
      }
    }
  });
}

// ── Cohort Heatmap ────────────────────────────────────────────────────────────
function renderCohortHeatmap(data) {
  const container = document.getElementById('cohortHeatmap');
  if (!container || !data || !data.cohort_labels || !data.matrix) return;

  const { cohort_labels, period_labels, matrix } = data;

  let html = '<table class="cohort-table"><thead><tr><th>Cohort</th>';
  period_labels.forEach(p => { html += `<th>${p}</th>`; });
  html += '</tr></thead><tbody>';

  matrix.forEach((row, i) => {
    html += `<tr><td class="cohort-label">${cohort_labels[i]}</td>`;
    row.forEach(val => {
      const pct = parseFloat(val);
      const intensity = pct / 100;
      const r = Math.round(16  + (59-16)*intensity);
      const g = Math.round(24  + (130-24)*intensity);
      const b = Math.round(42  + (246-42)*intensity);
      const textColor = intensity > 0.5 ? '#fff' : 'rgba(240,246,255,0.7)';
      html += `<td style="background:rgba(${r},${g},${b},${0.2 + intensity*0.7});color:${textColor}">${pct.toFixed(0)}%</td>`;
    });
    html += '</tr>';
  });

  html += '</tbody></table>';
  container.innerHTML = html;
}

// ── Retention Curve ───────────────────────────────────────────────────────────
function renderRetentionCurve(data) {
  if (!data || !data.matrix || !data.matrix.length) return;
  const periods = data.period_labels || [];
  const numPeriods = periods.length;

  // Average across cohorts
  const avgRetention = Array(numPeriods).fill(0);
  data.matrix.forEach(row => {
    row.forEach((v, i) => { avgRetention[i] += v; });
  });
  const n = data.matrix.length;
  const avg = avgRetention.map(v => parseFloat((v / n).toFixed(1)));

  mkChart('retentionCurveChart', {
    type: 'line',
    data: {
      labels: periods,
      datasets: [{
        label: 'Avg Retention (%)',
        data: avg,
        borderColor: '#06b6d4',
        backgroundColor: 'rgba(6,182,212,0.12)',
        fill: true, tension: 0.3,
        pointRadius: 5, pointHoverRadius: 8,
        borderWidth: 2,
      }]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { grid: { color: 'rgba(255,255,255,0.05)' } },
        y: {
          grid: { color: 'rgba(255,255,255,0.05)' },
          ticks: { callback: v => v + '%' },
          min: 0, max: 100
        }
      }
    }
  });
}

// ── Cohort Bar (Month 1 retention by cohort) ──────────────────────────────────
function renderCohortBar(data) {
  if (!data || !data.matrix || !data.cohort_labels) return;
  // Month 1 retention (period index 1)
  const month1 = data.matrix.map(row => row[1] || row[0] || 0);
  const colors = month1.map(v => {
    if (v >= 80) return 'rgba(16,185,129,0.75)';
    if (v >= 60) return 'rgba(59,130,246,0.75)';
    if (v >= 40) return 'rgba(245,158,11,0.75)';
    return 'rgba(244,63,94,0.75)';
  });

  mkChart('cohortBarChart', {
    type: 'bar',
    data: {
      labels: data.cohort_labels,
      datasets: [{
        label: 'Month 1 Retention (%)',
        data: month1,
        backgroundColor: colors,
        borderRadius: 6, borderSkipped: false,
        borderWidth: 0,
      }]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { maxRotation: 45 } },
        y: {
          grid: { color: 'rgba(255,255,255,0.05)' },
          ticks: { callback: v => v + '%' },
          min: 0, max: 100
        }
      }
    }
  });
}
