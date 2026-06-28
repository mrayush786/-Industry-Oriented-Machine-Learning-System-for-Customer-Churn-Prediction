"""
Customer Segmentation — RFM Analysis + K-Means Clustering
Segments customers into: Champions, Loyal Customers, At-Risk, Lost
"""
import numpy as np
import pandas as pd
from sklearn.preprocessing import StandardScaler
from sklearn.cluster import KMeans


SEGMENT_PROFILES = {
    0: {
        'name': 'Champions',
        'icon': '🏆',
        'color': '#10b981',
        'description': 'Best customers who buy often, recently, and spend most',
        'strategy': 'Reward them. Ask for reviews. Offer upsells.',
        'priority': 'Maintain & Grow',
        'risk': 'Low'
    },
    1: {
        'name': 'Loyal Customers',
        'icon': '💛',
        'color': '#f59e0b',
        'description': 'Regular buyers with above-average lifetime value',
        'strategy': 'Offer loyalty programs. Upsell premium products.',
        'priority': 'Nurture',
        'risk': 'Low-Medium'
    },
    2: {
        'name': 'At-Risk',
        'icon': '⚠️',
        'color': '#f97316',
        'description': 'Good customers who have not purchased recently',
        'strategy': 'Win back via personalized offers. Survey them.',
        'priority': 'Immediate Action',
        'risk': 'High'
    },
    3: {
        'name': 'Lost / Churned',
        'icon': '🚨',
        'color': '#ef4444',
        'description': 'Customers who haven\'t purchased in a long time',
        'strategy': 'Reactivation campaigns with strong discount offers.',
        'priority': 'Re-engagement',
        'risk': 'Very High'
    }
}


def compute_rfm(df: pd.DataFrame) -> pd.DataFrame:
    """Compute RFM scores for each customer."""
    rfm = pd.DataFrame({'CustomerID': df['CustomerID']})

    # Recency: days since last interaction (lower = better)
    rfm['Recency'] = df['LastInteractionDays'].values if 'LastInteractionDays' in df.columns else \
        (72 - df['tenure'].values).clip(1, 180)

    # Frequency: purchase frequency per month
    rfm['Frequency'] = df['PurchaseFrequency'].values if 'PurchaseFrequency' in df.columns else \
        (df['tenure'] / 12.0).clip(0.5, 10.0).values

    # Monetary: total charges or LTV
    rfm['Monetary'] = df['CustomerLTV'].values if 'CustomerLTV' in df.columns else df['TotalCharges'].values

    # Satisfaction
    rfm['Satisfaction'] = df['SatisfactionScore'].values if 'SatisfactionScore' in df.columns else \
        np.random.uniform(3, 9, len(df))

    return rfm


def segment_customers(df: pd.DataFrame, n_clusters: int = 4, random_state: int = 42):
    """Run K-Means segmentation and return enriched segment data."""
    rfm = compute_rfm(df)

    # Normalize features
    features = ['Recency', 'Frequency', 'Monetary', 'Satisfaction']
    scaler = StandardScaler()
    X = scaler.fit_transform(rfm[features])

    # K-Means
    kmeans = KMeans(n_clusters=n_clusters, random_state=random_state, n_init=10)
    labels = kmeans.fit_predict(X)
    rfm['Cluster'] = labels

    # Characterize clusters by recency (lower recency = more engaged)
    cluster_recency = rfm.groupby('Cluster')['Recency'].mean()
    cluster_monetary = rfm.groupby('Cluster')['Monetary'].mean()

    # Sort clusters: low recency + high monetary = Champions
    cluster_scores = cluster_monetary / (cluster_recency + 1)
    sorted_clusters = cluster_scores.sort_values(ascending=False).index.tolist()

    # Map cluster IDs to segment profiles
    cluster_map = {old: new for new, old in enumerate(sorted_clusters)}
    rfm['Segment'] = rfm['Cluster'].map(cluster_map)

    # Build summary stats per segment
    df_full = df.copy()
    df_full['Segment'] = rfm['Segment'].values
    df_full['RFM_Recency'] = rfm['Recency'].values
    df_full['RFM_Frequency'] = rfm['Frequency'].values
    df_full['RFM_Monetary'] = rfm['Monetary'].values

    segments = []
    for seg_id, profile in SEGMENT_PROFILES.items():
        seg_df = df_full[df_full['Segment'] == seg_id]
        if len(seg_df) == 0:
            continue

        churn_col = seg_df['Churn'] if 'Churn' in seg_df.columns else pd.Series(np.zeros(len(seg_df)))
        avg_monthly = seg_df['MonthlyCharges'].mean() if 'MonthlyCharges' in seg_df.columns else 0
        avg_ltv = seg_df['CustomerLTV'].mean() if 'CustomerLTV' in seg_df.columns else \
            seg_df['TotalCharges'].mean() if 'TotalCharges' in seg_df.columns else 0
        avg_satisfaction = seg_df['SatisfactionScore'].mean() if 'SatisfactionScore' in seg_df.columns else 0
        avg_tenure = seg_df['tenure'].mean() if 'tenure' in seg_df.columns else 0
        avg_recency = seg_df['RFM_Recency'].mean()

        segments.append({
            'id': seg_id,
            'name': profile['name'],
            'icon': profile['icon'],
            'color': profile['color'],
            'description': profile['description'],
            'strategy': profile['strategy'],
            'priority': profile['priority'],
            'risk': profile['risk'],
            'count': int(len(seg_df)),
            'percentage': round(len(seg_df) / len(df_full) * 100, 1),
            'churn_rate': round(churn_col.mean() * 100, 1),
            'avg_monthly_charges': round(float(avg_monthly), 2),
            'avg_ltv': round(float(avg_ltv), 2),
            'avg_satisfaction': round(float(avg_satisfaction), 2),
            'avg_tenure': round(float(avg_tenure), 1),
            'avg_recency_days': round(float(avg_recency), 1),
            'revenue_contribution': round(float(avg_monthly * len(seg_df)), 2),
        })

    # RFM scatter data (sample for charting)
    sample_size = min(500, len(df_full))
    sample = df_full.sample(sample_size, random_state=42)
    rfm_scatter = []
    for _, row in sample.iterrows():
        rfm_scatter.append({
            'x': round(float(row['RFM_Recency']), 1),
            'y': round(float(row['RFM_Monetary']), 2),
            'z': round(float(row['RFM_Frequency']), 2),
            'segment': int(row['Segment']),
            'label': SEGMENT_PROFILES[int(row['Segment'])]['name']
        })

    return {
        'segments': segments,
        'rfm_scatter': rfm_scatter,
        'total_customers': int(len(df_full))
    }
