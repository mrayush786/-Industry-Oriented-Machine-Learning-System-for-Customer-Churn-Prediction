"""
Flask REST API — Industry-Oriented Customer Behavior Analysis System
"""
import os
import sys
import json
import math
import numpy as np
import pandas as pd
from flask import Flask, jsonify, request, Response

from flask_cors import CORS  # type: ignore[import-untyped]

# Make sure backend package is importable
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from ml.pipeline import load_results, load_model, run_pipeline, DATA_PATH  # type: ignore[import]
from ml.preprocessor import engineer_features  # type: ignore[import]
from ml.segmentor import segment_customers  # type: ignore[import]
from ml.forecaster import (  # type: ignore[import]
    compute_revenue_forecast, compute_ltv_distribution,
    compute_cohort_retention, compute_satisfaction_trends, compute_regional_stats
)
from ml.recommender import generate_recommendations  # type: ignore[import]

app = Flask(__name__)
CORS(app)

# ** Cached state ************************************************************
_results = None
_df = None
_segments = None
_forecast = None
_recommendations = None


def get_results():
    global _results
    if _results is None:
        _results = load_results()
    return _results


def get_df():
    global _df
    if _df is None and os.path.exists(DATA_PATH):
        _df = pd.read_csv(DATA_PATH)
    return _df


def invalidate_cache():
    global _results, _df, _segments, _forecast, _recommendations
    _results = None
    _df = None
    _segments = None
    _forecast = None
    _recommendations = None


# ** Helpers ******************************************************************
def safe_float(v):
    if isinstance(v, float) and (math.isnan(v) or math.isinf(v)):
        return 0.0
    return v


def sanitize(obj):
    """Recursively replace NaN/Inf in nested structures."""
    if isinstance(obj, dict):
        return {k: sanitize(v) for k, v in obj.items()}
    if isinstance(obj, list):
        return [sanitize(i) for i in obj]
    if isinstance(obj, float):
        return safe_float(obj)
    if isinstance(obj, (np.integer,)):
        return int(obj)
    if isinstance(obj, (np.floating,)):
        return safe_float(float(obj))
    return obj


# ** Core Routes **************************************************************

@app.route('/api/health', methods=['GET'])
def health():
    return jsonify({'status': 'ok', 'trained': get_results() is not None})


@app.route('/api/train', methods=['POST'])
def train():
    """Trigger (re)training pipeline."""
    try:
        results = run_pipeline()
        invalidate_cache()
        global _results
        _results = results
        return jsonify({'success': True, 'message': 'Training complete'})
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@app.route('/api/stats', methods=['GET'])
def stats():
    r = get_results()
    if not r:
        return jsonify({'error': 'Model not trained yet'}), 404
    return jsonify(sanitize(r['dataset_stats']))


@app.route('/api/metrics', methods=['GET'])
def metrics():
    r = get_results()
    if not r:
        return jsonify({'error': 'Model not trained yet'}), 404
    return jsonify(sanitize({
        'models': r['models'],
        'best_model': r['best_model']
    }))


@app.route('/api/feature-importance', methods=['GET'])
def feature_importance():
    model_name = request.args.get('model', get_results()['best_model'] if get_results() else None)
    r = get_results()
    if not r or model_name not in r['models']:
        return jsonify({'error': 'Model not found'}), 404
    return jsonify(sanitize(r['models'][model_name]['feature_importance']))


@app.route('/api/churn-distribution', methods=['GET'])
def churn_distribution():
    r = get_results()
    if not r:
        return jsonify({'error': 'Model not trained yet'}), 404
    return jsonify(sanitize({
        'by_contract': r['churn_by_contract'],
        'by_tenure': r['churn_by_tenure'],
        'by_internet': r['churn_by_internet'],
        'monthly_charges': r['monthly_charges']
    }))


@app.route('/api/customers', methods=['GET'])
def customers():
    df = get_df()
    if df is None:
        return jsonify({'error': 'Data not available'}), 404

    page = int(request.args.get('page', 1))
    per_page = int(request.args.get('per_page', 20))
    churn_filter = request.args.get('churn', None)
    search = request.args.get('search', '').strip()
    segment_filter = request.args.get('segment', '').strip()

    filtered = df.copy()
    if churn_filter in ('0', '1'):
        filtered = filtered[filtered['Churn'] == int(churn_filter)]
    if search:
        filtered = filtered[filtered['CustomerID'].str.contains(search, case=False)]

    total = len(filtered)
    start = (page - 1) * per_page
    end = start + per_page
    page_df = filtered.iloc[start:end]

    # Select display columns (include new ones if available)
    display_cols = ['CustomerID', 'gender', 'tenure', 'Contract', 'InternetService',
                    'MonthlyCharges', 'TotalCharges', 'Churn']
    optional_cols = ['SatisfactionScore', 'NPS', 'Region', 'CustomerLTV', 'SupportTickets']
    for col in optional_cols:
        if col in page_df.columns:
            display_cols.append(col)

    page_df = page_df[[c for c in display_cols if c in page_df.columns]]

    return jsonify({
        'total': total,
        'page': page,
        'per_page': per_page,
        'pages': math.ceil(total / per_page),
        'customers': sanitize(page_df.to_dict(orient='records'))
    })


@app.route('/api/predict', methods=['POST'])
def predict():
    """Real-time single-customer churn prediction."""
    data = request.get_json(silent=True) or {}
    r = get_results()
    if not r:
        return jsonify({'error': 'Model not trained yet'}), 404

    model_name = data.get('model', r['best_model'])
    pipeline = load_model(model_name)
    if pipeline is None:
        return jsonify({'error': f'Model {model_name} not found'}), 404

    try:
        customer = {
            'CustomerID': ['CUST-LIVE'],
            'gender': [data.get('gender', 'Male')],
            'SeniorCitizen': [int(data.get('senior_citizen', 0))],
            'Partner': [data.get('partner', 'No')],
            'Dependents': [data.get('dependents', 'No')],
            'tenure': [int(data.get('tenure', 12))],
            'PhoneService': [data.get('phone_service', 'Yes')],
            'MultipleLines': [data.get('multiple_lines', 'No')],
            'InternetService': [data.get('internet_service', 'DSL')],
            'OnlineSecurity': [data.get('online_security', 'No')],
            'OnlineBackup': [data.get('online_backup', 'No')],
            'DeviceProtection': [data.get('device_protection', 'No')],
            'TechSupport': [data.get('tech_support', 'No')],
            'StreamingTV': [data.get('streaming_tv', 'No')],
            'StreamingMovies': [data.get('streaming_movies', 'No')],
            'Contract': [data.get('contract', 'Month-to-month')],
            'PaperlessBilling': [data.get('paperless_billing', 'Yes')],
            'PaymentMethod': [data.get('payment_method', 'Electronic check')],
            'MonthlyCharges': [float(data.get('monthly_charges', 65.0))],
            'TotalCharges': [float(data.get('total_charges', 780.0))],
        }
        df_input = pd.DataFrame(customer)
        df_input = engineer_features(df_input)
        df_input = df_input.drop(columns=['CustomerID'])

        proba = pipeline.predict_proba(df_input)[0][1]
        pred = int(proba >= 0.5)
        risk = 'High' if proba >= 0.7 else 'Medium' if proba >= 0.4 else 'Low'

        # Key risk factors
        risk_factors = []
        if data.get('contract', '') == 'Month-to-month':
            risk_factors.append({'factor': 'Month-to-month contract', 'impact': 'Very High'})
        if int(data.get('tenure', 12)) < 12:
            risk_factors.append({'factor': 'Low tenure (< 12 months)', 'impact': 'High'})
        if data.get('internet_service', '') == 'Fiber optic':
            risk_factors.append({'factor': 'Fiber optic service', 'impact': 'High'})
        if data.get('online_security', '') == 'No':
            risk_factors.append({'factor': 'No online security', 'impact': 'Medium'})
        if data.get('payment_method', '') == 'Electronic check':
            risk_factors.append({'factor': 'Electronic check payment', 'impact': 'Medium'})
        if float(data.get('monthly_charges', 0)) > 80:
            risk_factors.append({'factor': 'High monthly charges', 'impact': 'Medium'})

        return jsonify({
            'churn_probability': round(float(proba) * 100, 2),
            'prediction': pred,
            'risk_level': risk,
            'model_used': model_name,
            'risk_factors': risk_factors,
            'recommendation': _get_prediction_recommendation(risk, data)
        })
    except Exception as e:
        return jsonify({'error': str(e)}), 500


def _get_prediction_recommendation(risk, data):
    if risk == 'High':
        return 'Immediate action required: Personal outreach within 24 hours, offer retention discount, escalate to CSM.'
    elif risk == 'Medium':
        return 'Monitor closely: Schedule check-in call, offer loyalty reward, evaluate service satisfaction.'
    else:
        return 'Customer is stable: Continue current engagement, consider upsell opportunities.'


@app.route('/api/roc-curve', methods=['GET'])
def roc_curve():
    model_name = request.args.get('model', None)
    r = get_results()
    if not r:
        return jsonify({'error': 'Model not trained'}), 404
    if model_name is None:
        model_name = r['best_model']
    if model_name not in r['models']:
        return jsonify({'error': 'Model not found'}), 404
    return jsonify(sanitize(r['models'][model_name].get('roc_curve', {})))


# ** New Analytics Routes *****************************************************

@app.route('/api/segments', methods=['GET'])
def segments():
    """Customer segmentation (RFM + K-Means)."""
    global _segments
    if _segments is not None:
        return jsonify(sanitize(_segments))
    df = get_df()
    if df is None:
        return jsonify({'error': 'Data not available'}), 404
    try:
        _segments = segment_customers(df)
        return jsonify(sanitize(_segments))
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/api/revenue-forecast', methods=['GET'])
def revenue_forecast():
    """Revenue forecast, LTV distribution and satisfaction trends."""
    global _forecast
    if _forecast is not None:
        return jsonify(sanitize(_forecast))
    df = get_df()
    if df is None:
        return jsonify({'error': 'Data not available'}), 404
    try:
        _forecast = {
            'forecast': compute_revenue_forecast(df),
            'ltv': compute_ltv_distribution(df),
            'satisfaction_trends': compute_satisfaction_trends(df),
            'regional': compute_regional_stats(df),
        }
        return jsonify(sanitize(_forecast))
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/api/cohort', methods=['GET'])
def cohort():
    """Cohort retention analysis."""
    df = get_df()
    if df is None:
        return jsonify({'error': 'Data not available'}), 404
    try:
        result = compute_cohort_retention(df)
        return jsonify(sanitize(result))
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/api/recommendations', methods=['GET'])
def recommendations():
    """AI-powered business recommendations."""
    global _recommendations
    if _recommendations is not None:
        return jsonify(sanitize(_recommendations))
    df = get_df()
    r = get_results()
    try:
        _recommendations = generate_recommendations(df, r)
        return jsonify(sanitize(_recommendations))
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/api/export', methods=['GET'])
def export_analysis():
    """Export full analysis as JSON."""
    r = get_results()
    df = get_df()
    if not r or df is None:
        return jsonify({'error': 'Model not trained or data not available'}), 404
    try:
        export_data = {
            'dataset_stats': r.get('dataset_stats', {}),
            'best_model': r.get('best_model'),
            'models': {
                name: {'metrics': info.get('metrics', {})}
                for name, info in r.get('models', {}).items()
            },
            'segments': segment_customers(df) if df is not None else {},
            'forecast': compute_revenue_forecast(df) if df is not None else {},
            'recommendations_summary': generate_recommendations(df, r).get('summary', {}),
        }
        return jsonify(sanitize(export_data))
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/api/sentiment', methods=['GET'])
def sentiment():
    """Simulated sentiment analysis by segment / region."""
    df = get_df()
    if df is None:
        return jsonify({'error': 'Data not available'}), 404
    try:
        result = {}

        if 'SatisfactionScore' in df.columns:
            # By contract type
            by_contract = df.groupby('Contract').agg(
                avg_satisfaction=('SatisfactionScore', 'mean'),
                avg_nps=('NPS', 'mean') if 'NPS' in df.columns else ('SatisfactionScore', 'mean'),
                count=('CustomerID', 'count')
            ).reset_index()
            result['by_contract'] = sanitize(by_contract.to_dict(orient='records'))

            # By internet service
            by_internet = df.groupby('InternetService').agg(
                avg_satisfaction=('SatisfactionScore', 'mean'),
                count=('CustomerID', 'count')
            ).reset_index()
            result['by_internet'] = sanitize(by_internet.to_dict(orient='records'))

        return jsonify(result)
    except Exception as e:
        return jsonify({'error': str(e)}), 500


if __name__ == '__main__':
    print("* Starting Customer Behavior Analysis API...")
    app.run(debug=False, port=5000, host='0.0.0.0')
