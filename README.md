# ChurnGuard AI — Industry-Grade Customer Churn Prediction

> A production-quality, end-to-end Machine Learning system for telecom customer churn prediction with a premium real-time web dashboard.

![Dashboard](https://img.shields.io/badge/Dashboard-Glassmorphism%20Dark%20Mode-blue)
![ML](https://img.shields.io/badge/ML-scikit--learn%20%7C%20XGBoost-orange)
![Backend](https://img.shields.io/badge/Backend-Flask%20REST%20API-green)

---

## 🚀 Quick Start

```bash
# From the project root:
python run.py
```

The script will automatically:
1. Install all Python dependencies
2. Generate 5,000-row synthetic Telco dataset
3. Train 3 ML models (Logistic Regression, Random Forest, XGBoost)
4. Start Flask server on `http://localhost:5000`
5. Open the dashboard in your browser

---

## 📊 Features

### ML Pipeline
| Model | AUC | Notes |
|-------|-----|-------|
| Logistic Regression | ~78% | Interpretable baseline |
| Random Forest | ~84% | Ensemble, handles non-linearity |
| XGBoost | ~86% | Best overall performance |

### Dashboard Sections
- **KPI Cards** — Total customers, churn rate, best model AUC, revenue at risk
- **Churn Analytics** — By contract type, tenure, internet service, and overall split
- **Model Comparison** — Side-by-side accuracy/AUC/F1 bars, ROC curves, confusion matrix
- **Feature Importance** — Top-15 features per model
- **Real-time Predictor** — Enter customer details, get instant churn probability + risk level
- **Customer Table** — Paginated, filterable dataset browser

---

## 🏗️ Architecture

```
Rise/
├── backend/
│   ├── app.py              # Flask REST API (8 endpoints)
│   ├── ml/
│   │   ├── pipeline.py     # End-to-end training orchestrator
│   │   ├── model.py        # Model definitions
│   │   ├── preprocessor.py # Feature engineering
│   │   └── evaluator.py    # Metrics & evaluation
│   ├── data/
│   │   └── generate_data.py# Synthetic dataset generator
│   └── models/             # Saved model .pkl files
├── frontend/
│   ├── index.html          # Single-page dashboard
│   ├── css/style.css       # Premium dark glassmorphism UI
│   └── js/
│       ├── app.js          # Main app + API integration
│       ├── charts.js       # Chart.js visualizations
│       └── predictor.js    # Real-time prediction form
├── requirements.txt
├── run.py                  # One-click startup
└── README.md
```

---

## 🔌 API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/health` | Server + model status |
| POST | `/api/train` | Trigger model training |
| GET | `/api/stats` | Dataset statistics |
| GET | `/api/metrics` | All model metrics |
| GET | `/api/feature-importance?model=` | Feature importances |
| GET | `/api/churn-distribution` | Analytical breakdowns |
| GET | `/api/customers` | Paginated customer list |
| POST | `/api/predict` | Single-customer prediction |
| GET | `/api/roc-curve?model=` | ROC curve data |

---

## 📦 Tech Stack

- **ML**: scikit-learn, XGBoost, pandas, numpy, imbalanced-learn
- **Backend**: Flask, Flask-CORS, joblib
- **Frontend**: Vanilla HTML/CSS/JS, Chart.js 4
- **Design**: Dark mode glassmorphism, Inter + JetBrains Mono fonts

---

## 💡 Dataset Features

The synthetic Telco dataset includes 21 features:
- **Demographics**: Gender, SeniorCitizen, Partner, Dependents
- **Services**: PhoneService, MultipleLines, InternetService, OnlineSecurity, TechSupport, StreamingTV, etc.
- **Account**: Contract type, PaperlessBilling, PaymentMethod, Tenure
- **Charges**: MonthlyCharges, TotalCharges
- **Target**: `Churn` (0 = Retained, 1 = Churned)

Churn rate: ~28% (industry-realistic)

---

## 🔧 Manual Training

To retrain models from scratch:
```bash
# Delete existing models
rm backend/models/*.pkl backend/models/results.json

# Run pipeline directly
python backend/ml/pipeline.py

# Or click "Train Models" in the dashboard
```
