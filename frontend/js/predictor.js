/**
 * predictor.js — Real-Time Churn Prediction
 */

async function runPrediction() {
  const btn = document.getElementById('predictBtn');
  if (btn) { btn.disabled = true; btn.textContent = '⏳ Predicting…'; }

  const payload = {
    gender:           document.getElementById('p_gender').value,
    senior_citizen:   document.getElementById('p_senior').value,
    partner:          document.getElementById('p_partner').value,
    dependents:       document.getElementById('p_dependents').value,
    tenure:           document.getElementById('p_tenure').value,
    contract:         document.getElementById('p_contract').value,
    payment_method:   document.getElementById('p_payment').value,
    paperless_billing:document.getElementById('p_paperless').value,
    internet_service: document.getElementById('p_internet').value,
    phone_service:    document.getElementById('p_phone').value,
    online_security:  document.getElementById('p_security').value,
    tech_support:     document.getElementById('p_techsupport').value,
    streaming_tv:     document.getElementById('p_streaming_tv').value,
    streaming_movies: document.getElementById('p_streaming_movies').value,
    monthly_charges:  document.getElementById('p_monthly').value,
    total_charges:    document.getElementById('p_total').value,
    model:            document.getElementById('p_model').value,
  };

  try {
    const res = await postJSON(`${BASE_URL}/predict`, payload);
    if (res.error) throw new Error(res.error);
    renderPredictionResult(res);
  } catch (e) {
    showToast('❌ Prediction failed: ' + e.message, 'error');
    document.getElementById('resultContent').innerHTML = `
      <div style="color:var(--rose);padding:20px;text-align:center;">
        ❌ Prediction failed<br/><small>${e.message}</small>
      </div>`;
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = '🔮 Predict Churn'; }
  }
}

function renderPredictionResult(res) {
  const pct   = res.churn_probability;
  const risk  = res.risk_level.toLowerCase();
  const pred  = res.prediction;
  const model = res.model_used;
  const factors = res.risk_factors || [];
  const rec = res.recommendation || '';

  // Color scheme by risk
  const colors = {
    low:    { border: '#10b981', bg: '#10b981', text: 'var(--emerald)' },
    medium: { border: '#f59e0b', bg: '#f59e0b', text: 'var(--amber)' },
    high:   { border: '#f43f5e', bg: '#f43f5e', text: 'var(--rose)' },
  };
  const c = colors[risk] || colors.medium;

  const impactClass = (impact) => {
    if (impact === 'Very High') return 'impact-very-high';
    if (impact === 'High')      return 'impact-high';
    return 'impact-medium';
  };

  const factorsHTML = factors.length > 0 ? `
    <div class="pred-factors">
      <div class="pred-factors-title">⚠️ Risk Factors</div>
      ${factors.map(f => `
        <div class="pred-factor-item">
          <span class="pred-factor-name">${f.factor}</span>
          <span class="pred-factor-impact ${impactClass(f.impact)}">${f.impact}</span>
        </div>
      `).join('')}
    </div>
  ` : '';

  document.getElementById('resultContent').innerHTML = `
    <div class="pred-gauge">
      <div class="gauge-circle" style="border-color:${c.border};box-shadow:0 0 28px ${c.bg}40;">
        <span class="gauge-pct" style="color:${c.text}">${pct.toFixed(1)}%</span>
        <span class="gauge-label">Churn Prob.</span>
      </div>
      <div class="pred-risk-badge ${risk}">
        ${{ low:'🟢', medium:'🟡', high:'🔴' }[risk]} ${res.risk_level} Risk
      </div>
      <div style="font-size:0.78rem;color:var(--text-muted);margin-bottom:8px;">
        Powered by <strong style="color:var(--primary-light)">${model}</strong>
      </div>
    </div>
    ${factorsHTML}
    ${rec ? `<div class="pred-recommendation">💡 ${rec}</div>` : ''}
  `;

  // Update result card border
  const card = document.getElementById('resultCard');
  if (card) {
    card.style.borderColor = c.border + '55';
  }
}

// ── Fill Examples ─────────────────────────────────────────────────────────────
function fillHighRisk() {
  setValue('p_gender',         'Female');
  setValue('p_senior',         '1');
  setValue('p_partner',        'No');
  setValue('p_dependents',     'No');
  setValue('p_tenure',         '3');
  setValue('p_contract',       'Month-to-month');
  setValue('p_payment',        'Electronic check');
  setValue('p_paperless',      'Yes');
  setValue('p_internet',       'Fiber optic');
  setValue('p_phone',          'Yes');
  setValue('p_security',       'No');
  setValue('p_techsupport',    'No');
  setValue('p_streaming_tv',   'Yes');
  setValue('p_streaming_movies','Yes');
  setValue('p_monthly',        '95.40');
  setValue('p_total',          '286.20');
  showToast('📋 High-risk customer example loaded', 'info');
}

function fillLowRisk() {
  setValue('p_gender',         'Male');
  setValue('p_senior',         '0');
  setValue('p_partner',        'Yes');
  setValue('p_dependents',     'Yes');
  setValue('p_tenure',         '58');
  setValue('p_contract',       'Two year');
  setValue('p_payment',        'Credit card (automatic)');
  setValue('p_paperless',      'No');
  setValue('p_internet',       'DSL');
  setValue('p_phone',          'Yes');
  setValue('p_security',       'Yes');
  setValue('p_techsupport',    'Yes');
  setValue('p_streaming_tv',   'No');
  setValue('p_streaming_movies','No');
  setValue('p_monthly',        '49.90');
  setValue('p_total',          '2894.20');
  showToast('📋 Low-risk customer example loaded', 'info');
}

function setValue(id, val) {
  const el = document.getElementById(id);
  if (el) el.value = val;
}
