/**
 * segments.js — Customer Segmentation Visualization
 * RFM Cards, Bubble Chart, Pie, Bar
 */

const SEGMENT_COLORS = ['#10b981', '#f59e0b', '#f97316', '#ef4444'];
const SEGMENT_BG     = ['rgba(16,185,129,0.12)', 'rgba(245,158,11,0.12)', 'rgba(249,115,22,0.12)', 'rgba(239,68,68,0.12)'];

// ── Segment Cards ─────────────────────────────────────────────────────────────
function renderSegmentCards(segments) {
  const container = document.getElementById('segmentCards');
  if (!container || !segments) return;

  // Remove skeleton
  const skel = document.getElementById('segSkeleton');
  if (skel) skel.remove();

  container.innerHTML = segments.map(seg => `
    <div class="segment-card fade-in" style="border-color: ${seg.color}22; border-top-color: ${seg.color};">
      <div class="seg-header">
        <span class="seg-icon">${seg.icon}</span>
        <span class="seg-name" style="color:${seg.color}">${seg.name}</span>
      </div>
      <div class="seg-desc">${seg.description}</div>
      <div class="seg-stats">
        <div class="seg-stat">
          <span class="seg-stat-label">Customers</span>
          <span class="seg-stat-value" style="color:${seg.color}">${seg.count.toLocaleString()} (${seg.percentage}%)</span>
        </div>
        <div class="seg-stat">
          <span class="seg-stat-label">Churn Rate</span>
          <span class="seg-stat-value" style="color:${seg.churn_rate > 40 ? '#ef4444' : seg.churn_rate > 20 ? '#f59e0b' : '#10b981'}">${seg.churn_rate}%</span>
        </div>
        <div class="seg-stat">
          <span class="seg-stat-label">Avg Monthly</span>
          <span class="seg-stat-value">$${seg.avg_monthly_charges.toFixed(0)}</span>
        </div>
        <div class="seg-stat">
          <span class="seg-stat-label">Avg LTV</span>
          <span class="seg-stat-value">$${seg.avg_ltv.toFixed(0)}</span>
        </div>
        <div class="seg-stat">
          <span class="seg-stat-label">Avg Satisfaction</span>
          <span class="seg-stat-value">${seg.avg_satisfaction ? seg.avg_satisfaction.toFixed(1) : '—'}/10</span>
        </div>
        <div class="seg-stat">
          <span class="seg-stat-label">Avg Tenure</span>
          <span class="seg-stat-value">${seg.avg_tenure}m</span>
        </div>
      </div>
      <span class="seg-pill">🎯 ${seg.priority}</span>
    </div>
  `).join('');
}

// ── RFM Bubble / Scatter Chart ────────────────────────────────────────────────
function renderRFMScatter(scatter, segments) {
  if (!scatter || !scatter.length) return;

  // Build legend
  const legendContainer = document.getElementById('scatterLegend');
  if (legendContainer && segments) {
    legendContainer.innerHTML = segments.map(seg => `
      <span class="legend-pill">
        <span class="legend-dot" style="background:${seg.color}"></span>
        ${seg.name}
      </span>
    `).join('');
  }

  // Group by segment
  const grouped = {};
  scatter.forEach(pt => {
    if (!grouped[pt.segment]) grouped[pt.segment] = [];
    grouped[pt.segment].push(pt);
  });

  const segColors = segments ? segments.reduce((acc, s) => { acc[s.id] = s.color; return acc; }, {}) : {};
  const segNames  = segments ? segments.reduce((acc, s) => { acc[s.id] = s.name; return acc; }, {}) : {};

  const datasets = Object.entries(grouped).map(([segId, pts]) => ({
    label: segNames[segId] || `Segment ${segId}`,
    data: pts.map(p => ({
      x: p.x,
      y: p.y,
      r: Math.min(Math.max(p.z * 2.5, 3), 14),
    })),
    backgroundColor: (segColors[segId] || '#3b82f6') + '88',
    borderColor:     segColors[segId] || '#3b82f6',
    borderWidth: 1,
  }));

  mkChart('rfmScatterChart', {
    type: 'bubble',
    data: { datasets },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: {
        legend: { position: 'bottom', labels: { padding: 16, pointStyle: 'circle', usePointStyle: true } },
        tooltip: {
          callbacks: {
            label: ctx => [
              `${ctx.dataset.label}`,
              `Recency: ${ctx.raw.x.toFixed(0)}d`,
              `Monetary: $${ctx.raw.y.toFixed(0)}`,
              `Frequency: ${(ctx.raw.r / 2.5).toFixed(1)}/mo`,
            ]
          }
        }
      },
      scales: {
        x: {
          title: { display: true, text: 'Recency (days since last interaction)', color: '#8ba4c4' },
          grid: { color: 'rgba(255,255,255,0.05)' }
        },
        y: {
          title: { display: true, text: 'Monetary Value ($)', color: '#8ba4c4' },
          grid: { color: 'rgba(255,255,255,0.05)' }
        }
      }
    }
  });
}

// ── Segment Pie ───────────────────────────────────────────────────────────────
function renderSegmentPie(segments) {
  if (!segments) return;
  mkChart('segmentPieChart', {
    type: 'doughnut',
    data: {
      labels: segments.map(s => s.name),
      datasets: [{
        data: segments.map(s => s.count),
        backgroundColor: segments.map(s => s.color + 'bb'),
        borderColor: segments.map(s => s.color),
        borderWidth: 2,
        hoverOffset: 6,
      }]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      cutout: '65%',
      plugins: {
        legend: { position: 'bottom', labels: { padding: 14, font: { size: 12 } } },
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

// ── Segment Churn Bar ─────────────────────────────────────────────────────────
function renderSegmentChurnBar(segments) {
  if (!segments) return;
  mkChart('segmentChurnChart', {
    type: 'bar',
    data: {
      labels: segments.map(s => s.name),
      datasets: [{
        label: 'Churn Rate (%)',
        data: segments.map(s => s.churn_rate),
        backgroundColor: segments.map(s => s.color + 'bb'),
        borderColor: segments.map(s => s.color),
        borderWidth: 2,
        borderRadius: 8,
        borderSkipped: false,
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
          beginAtZero: true
        }
      }
    }
  });
}
