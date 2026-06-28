"""Quick integration test for all new modules"""
import sys
sys.path.insert(0, 'backend')
import pandas as pd
from ml.segmentor import segment_customers
from ml.forecaster import compute_revenue_forecast, compute_ltv_distribution, compute_cohort_retention, compute_regional_stats
from ml.recommender import generate_recommendations
from ml.pipeline import load_results

df = pd.read_csv('backend/data/churn_data.csv')
r = load_results()

print("=== SEGMENTATION ===")
segs = segment_customers(df)
for s in segs['segments']:
    name = s['name']
    count = s['count']
    pct = s['percentage']
    churn = s['churn_rate']
    print(f"  {name}: {count} customers ({pct}%) | Churn: {churn}%")

print()
print("=== FORECASTING ===")
fc = compute_revenue_forecast(df)
print(f"  Current MRR: ${fc['current_mrr']:,.0f}")
print(f"  Projected MRR (12m): ${fc['projected_mrr_12m']:,.0f}")
print(f"  Total churn cost (12m): ${fc['total_churn_cost_12m']:,.0f}")

print()
print("=== COHORT RETENTION ===")
coh = compute_cohort_retention(df)
print(f"  Cohorts: {len(coh.get('cohort_labels', []))}")
print(f"  Period labels: {coh.get('period_labels', [])}")

print()
print("=== REGIONAL ===")
reg = compute_regional_stats(df)
for rv in reg['regions']:
    print(f"  {rv['region']}: {rv['customers']} customers | Churn: {rv['churn_rate']}%")

print()
print("=== RECOMMENDATIONS ===")
recs = generate_recommendations(df, r)
summ = recs['summary']
print(f"  Total: {summ['total_recommendations']} recommendations")
for rec in recs['recommendations'][:3]:
    print(f"  [{rec['priority']}] {rec['title']}")

print()
print("ALL TESTS PASSED!")
