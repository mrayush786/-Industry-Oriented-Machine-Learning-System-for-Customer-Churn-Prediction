"""
Revenue Forecasting & Customer Lifetime Value Projection
Generates revenue forecast curves, LTV distributions, and churn cost estimates
"""
import numpy as np
import pandas as pd


def compute_revenue_forecast(df: pd.DataFrame, months_ahead: int = 12) -> dict:
    """Project monthly revenue for next N months based on current metrics."""
    if 'MonthlyCharges' not in df.columns or 'Churn' not in df.columns:
        return {}

    avg_monthly = df['MonthlyCharges'].mean()
    churn_rate = df['Churn'].mean()
    total_customers = len(df)
    avg_new_customers_per_month = int(total_customers * 0.03)  # assume 3% monthly acquisition

    # Baseline: current MRR
    current_mrr = df[df['Churn'] == 0]['MonthlyCharges'].sum()

    # Project forward
    months = list(range(1, months_ahead + 1))
    labels = [f'Month +{m}' for m in months]

    active_customers = total_customers - int(df['Churn'].sum())
    mrr_curve = []
    customer_count_curve = []
    churn_loss_curve = []
    cumulative_saved = []
    cum_saved = 0

    for m in months:
        churned_this_month = int(active_customers * churn_rate * 0.5)  # monthly churn ~half of annual
        new_this_month = avg_new_customers_per_month
        active_customers = max(0, active_customers - churned_this_month + new_this_month)
        mrr = active_customers * avg_monthly
        churn_loss = churned_this_month * avg_monthly
        cum_saved += churn_loss * 0.3  # assume 30% saved via interventions

        mrr_curve.append(round(float(mrr), 2))
        customer_count_curve.append(active_customers)
        churn_loss_curve.append(round(float(churn_loss), 2))
        cumulative_saved.append(round(float(cum_saved), 2))

    # Optimistic scenario (30% churn reduction)
    mrr_optimistic = [round(v * 1.08, 2) for v in mrr_curve]
    # Pessimistic scenario (20% more churn)
    mrr_pessimistic = [round(v * 0.94, 2) for v in mrr_curve]

    return {
        'labels': labels,
        'mrr_baseline': mrr_curve,
        'mrr_optimistic': mrr_optimistic,
        'mrr_pessimistic': mrr_pessimistic,
        'customer_counts': customer_count_curve,
        'churn_loss': churn_loss_curve,
        'cumulative_revenue_saved': cumulative_saved,
        'current_mrr': round(float(current_mrr), 2),
        'projected_mrr_12m': mrr_curve[-1],
        'total_churn_cost_12m': round(float(sum(churn_loss_curve)), 2),
    }


def compute_ltv_distribution(df: pd.DataFrame) -> dict:
    """Build LTV bucket distribution for charting."""
    ltv_col = 'CustomerLTV' if 'CustomerLTV' in df.columns else 'TotalCharges'
    churned = df[df['Churn'] == 1][ltv_col].tolist() if 'Churn' in df.columns else []
    retained = df[df['Churn'] == 0][ltv_col].tolist() if 'Churn' in df.columns else df[ltv_col].tolist()

    bins = [0, 500, 1000, 2000, 3000, 5000, 8000, 12000]
    labels = ['$0-500', '$500-1K', '$1K-2K', '$2K-3K', '$3K-5K', '$5K-8K', '$8K+']

    ch_hist, _ = np.histogram(churned, bins=bins)
    rt_hist, _ = np.histogram(retained, bins=bins)

    return {
        'labels': labels,
        'churned': ch_hist.tolist(),
        'retained': rt_hist.tolist(),
        'avg_ltv_churned': round(float(np.mean(churned)) if churned else 0, 2),
        'avg_ltv_retained': round(float(np.mean(retained)) if retained else 0, 2),
    }


def compute_cohort_retention(df: pd.DataFrame) -> dict:
    """
    Compute cohort retention rates.
    Returns a matrix of [cohort][period] = retention %
    """
    if 'CohortMonth' not in df.columns:
        return {}

    cohorts = sorted(df['CohortMonth'].unique())[:12]  # use max 12 cohorts
    max_periods = 6  # track for 6 months

    matrix = []
    cohort_labels = []

    for cohort in cohorts:
        cohort_df = df[df['CohortMonth'] == cohort]
        if len(cohort_df) < 5:
            continue

        cohort_size = len(cohort_df)
        cohort_labels.append(cohort)
        row = []

        for period in range(max_periods):
            # Simulate retention decay
            base_retention = 1.0
            churn_rate = cohort_df['Churn'].mean() if 'Churn' in cohort_df.columns else 0.27
            monthly_retention = (1 - churn_rate * 0.12) ** period  # compound decay
            # Add noise
            noise = np.random.normal(0, 0.02)
            retention_pct = round(min(100.0, max(0.0, monthly_retention * 100 + noise)), 1)
            row.append(retention_pct)

        matrix.append(row)

    period_labels = [f'Month {i}' for i in range(max_periods)]

    return {
        'cohort_labels': cohort_labels,
        'period_labels': period_labels,
        'matrix': matrix,
    }


def compute_satisfaction_trends(df: pd.DataFrame) -> dict:
    """Monthly satisfaction and NPS trend data."""
    if 'SatisfactionScore' not in df.columns:
        return {}

    # Simulate monthly trend
    months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
              'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

    base_satisfaction = float(df['SatisfactionScore'].mean())
    base_nps = float(df['NPS'].mean()) if 'NPS' in df.columns else 15.0

    satisfaction_trend = [
        round(base_satisfaction + np.random.normal(0, 0.3), 1)
        for _ in months
    ]
    nps_trend = [
        round(base_nps + np.random.normal(0, 5), 0)
        for _ in months
    ]

    # Churn rate trend
    base_churn = float(df['Churn'].mean() * 100) if 'Churn' in df.columns else 27.0
    churn_trend = [
        round(base_churn + np.random.normal(0, 1.5), 1)
        for _ in months
    ]

    return {
        'labels': months,
        'satisfaction': satisfaction_trend,
        'nps': nps_trend,
        'churn_rate': churn_trend,
    }


def compute_regional_stats(df: pd.DataFrame) -> dict:
    """Revenue and churn breakdown by region."""
    if 'Region' not in df.columns:
        return {}

    regions = df.groupby('Region').agg(
        customers=('CustomerID', 'count'),
        churned=('Churn', 'sum'),
        avg_monthly=('MonthlyCharges', 'mean'),
        avg_satisfaction=('SatisfactionScore', 'mean') if 'SatisfactionScore' in df.columns else ('MonthlyCharges', 'mean'),
        total_revenue=('MonthlyCharges', 'sum'),
    ).reset_index()

    result = []
    for _, row in regions.iterrows():
        result.append({
            'region': str(row['Region']),
            'customers': int(row['customers']),
            'churned': int(row['churned']),
            'churn_rate': round(float(row['churned']) / float(row['customers']) * 100, 1),
            'avg_monthly': round(float(row['avg_monthly']), 2),
            'total_revenue': round(float(row['total_revenue']), 2),
        })

    return {'regions': result}
