"""
End-to-End ML Training Pipeline
"""
import os
import sys
import json
import joblib
import numpy as np
import pandas as pd
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline

# Add parent dir to path
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from ml.preprocessor import (
    build_preprocessor, engineer_features, load_and_preprocess,
    CATEGORICAL_COLS, NUMERICAL_COLS, DROP_COLS, TARGET_COL, EXTRA_DROP_COLS
)
from ml.model import get_models, cross_validate_model
from ml.evaluator import evaluate_model, get_feature_importance, get_roc_curve_data

# Paths
BASE_DIR    = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_PATH   = os.path.join(BASE_DIR, 'data', 'churn_data.csv')
MODELS_DIR  = os.path.join(BASE_DIR, 'models')
RESULTS_PATH = os.path.join(MODELS_DIR, 'results.json')


def ensure_dirs():
    os.makedirs(MODELS_DIR, exist_ok=True)
    os.makedirs(os.path.join(BASE_DIR, 'data'), exist_ok=True)


def generate_data_if_missing():
    if not os.path.exists(DATA_PATH):
        print("* Generating dataset...")
        data_gen = os.path.join(BASE_DIR, 'data', 'generate_data.py')
        import runpy
        runpy.run_path(data_gen)


def get_all_cat_cols():
    return CATEGORICAL_COLS + ['TenureGroup']


def run_pipeline():
    """Train all models, save artifacts and return results dict."""
    ensure_dirs()
    generate_data_if_missing()

    print("* Loading and preprocessing data...")
    X, y, df_full = load_and_preprocess(DATA_PATH)

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )

    preprocessor = build_preprocessor()
    models = get_models()

    results = {
        'models': {},
        'best_model': None,
        'dataset_stats': compute_dataset_stats(df_full),
        'churn_by_contract': churn_by_group(df_full, 'Contract'),
        'churn_by_tenure': churn_by_tenure(df_full),
        'churn_by_internet': churn_by_group(df_full, 'InternetService'),
        'monthly_charges': monthly_dist(df_full),
        'churn_by_region': churn_by_group(df_full, 'Region') if 'Region' in df_full.columns else [],
    }

    best_auc = 0
    best_name = None

    for name, estimator in models.items():
        print(f"* Training {name}...")
        pipeline = Pipeline([
            ('preprocessor', preprocessor),
            ('classifier', estimator)
        ])
        pipeline.fit(X_train, y_train)

        # Metrics
        metrics = evaluate_model(pipeline, X_test, y_test)

        # Feature names
        pipeline['preprocessor'].fit(X_train)
        try:
            all_cat = get_all_cat_cols()
            feature_names = (
                NUMERICAL_COLS + ['AvgMonthlySpend', 'NumServices', 'HighValueCustomer'] +
                list(pipeline['preprocessor'].named_transformers_['cat']
                     .get_feature_names_out(all_cat))
            )
        except Exception:
            feature_names = [f'f{i}' for i in range(100)]

        importances = get_feature_importance(pipeline['classifier'], feature_names)
        roc = get_roc_curve_data(pipeline, X_test, y_test)

        results['models'][name] = {
            'metrics': metrics,
            'feature_importance': importances,
            'roc_curve': roc
        }

        if metrics['roc_auc'] > best_auc:
            best_auc = metrics['roc_auc']
            best_name = name

        # Save model
        safe_name = name.lower().replace(' ', '_')
        joblib.dump(pipeline, os.path.join(MODELS_DIR, f'{safe_name}.pkl'))
        print(f"   * {name}: Accuracy={metrics['accuracy']}% | AUC={metrics['roc_auc']}%")

    results['best_model'] = best_name
    print(f"\n* Best model: {best_name} (AUC={best_auc}%)")

    # Save results
    with open(RESULTS_PATH, 'w') as f:
        json.dump(results, f, indent=2)

    print(f"* Results saved to {RESULTS_PATH}")
    return results


# ** Analytics helpers ********************************************************

def compute_dataset_stats(df):
    churn_counts = df['Churn'].value_counts()
    stats = {
        'total_customers': int(len(df)),
        'churned': int(churn_counts.get(1, 0)),
        'retained': int(churn_counts.get(0, 0)),
        'churn_rate': round(df['Churn'].mean() * 100, 2),
        'avg_monthly_charges': round(df['MonthlyCharges'].mean(), 2),
        'avg_tenure': round(df['tenure'].mean(), 1),
        'revenue_at_risk': round(
            df[df['Churn'] == 1]['MonthlyCharges'].sum(), 2
        )
    }
    # Optional columns from enhanced dataset
    if 'SatisfactionScore' in df.columns:
        stats['avg_satisfaction'] = round(float(df['SatisfactionScore'].mean()), 2)
    if 'NPS' in df.columns:
        stats['avg_nps'] = round(float(df['NPS'].mean()), 1)
    if 'CustomerLTV' in df.columns:
        stats['avg_ltv'] = round(float(df['CustomerLTV'].mean()), 2)
        stats['total_ltv'] = round(float(df['CustomerLTV'].sum()), 2)
    if 'SupportTickets' in df.columns:
        stats['avg_support_tickets'] = round(float(df['SupportTickets'].mean()), 2)
    return stats


def churn_by_group(df, col):
    grp = df.groupby(col)['Churn'].agg(['sum', 'count']).reset_index()
    grp.columns = [col, 'churned', 'total']
    grp['rate'] = (grp['churned'] / grp['total'] * 100).round(2)
    return grp.to_dict(orient='records')


def churn_by_tenure(df):
    bins = [0, 12, 24, 36, 48, 60, 72]
    labels = ['0-12m', '13-24m', '25-36m', '37-48m', '49-60m', '61-72m']
    df = df.copy()
    df['TenureBucket'] = pd.cut(df['tenure'], bins=bins, labels=labels)
    return churn_by_group(df, 'TenureBucket')


def monthly_dist(df):
    churned = df[df['Churn'] == 1]['MonthlyCharges'].tolist()
    retained = df[df['Churn'] == 0]['MonthlyCharges'].tolist()
    # Bin them
    bins = list(range(18, 125, 10))
    ch_hist, _ = np.histogram(churned, bins=bins)
    rt_hist, _ = np.histogram(retained, bins=bins)
    labels = [f'${b}-{b+10}' for b in bins[:-1]]
    return {
        'labels': labels,
        'churned': ch_hist.tolist(),
        'retained': rt_hist.tolist()
    }


def load_results():
    """Load pre-computed results from disk."""
    if os.path.exists(RESULTS_PATH):
        with open(RESULTS_PATH) as f:
            return json.load(f)
    return None


def load_model(model_name: str):
    """Load a saved pipeline by model name."""
    safe = model_name.lower().replace(' ', '_')
    path = os.path.join(MODELS_DIR, f'{safe}.pkl')
    if os.path.exists(path):
        return joblib.load(path)
    return None


if __name__ == '__main__':
    run_pipeline()
