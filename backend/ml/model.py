"""
Model definitions: Logistic Regression, Random Forest, XGBoost
"""
from typing import Any
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import RandomForestClassifier, GradientBoostingClassifier
from sklearn.pipeline import Pipeline
from sklearn.model_selection import cross_val_score
import numpy as np

try:
    from xgboost import XGBClassifier
    XGBOOST_AVAILABLE = True
except ImportError:
    XGBOOST_AVAILABLE = False
    print("⚠️  XGBoost not available, using GradientBoosting instead.")


def get_models():
    """Return dict of model name → sklearn estimator."""
    models: dict[str, Any] = {
        'Logistic Regression': LogisticRegression(
            C=1.0,
            max_iter=1000,
            solver='lbfgs',
            random_state=42
        ),
        'Random Forest': RandomForestClassifier(
            n_estimators=200,
            max_depth=10,
            min_samples_leaf=5,
            n_jobs=-1,
            random_state=42
        ),
    }

    if XGBOOST_AVAILABLE:
        models['XGBoost'] = XGBClassifier(
            n_estimators=200,
            max_depth=6,
            learning_rate=0.1,
            subsample=0.8,
            colsample_bytree=0.8,
            use_label_encoder=False,
            eval_metric='logloss',
            random_state=42,
            verbosity=0
        )
    else:
        models['XGBoost'] = GradientBoostingClassifier(
            n_estimators=200,
            max_depth=6,
            learning_rate=0.1,
            subsample=0.8,
            random_state=42
        )

    return models


def cross_validate_model(model, X, y, cv=5):
    """Run cross-validation and return mean scores."""
    scores = {
        'accuracy': cross_val_score(model, X, y, cv=cv, scoring='accuracy').mean(),
        'f1': cross_val_score(model, X, y, cv=cv, scoring='f1').mean(),
        'roc_auc': cross_val_score(model, X, y, cv=cv, scoring='roc_auc').mean(),
        'precision': cross_val_score(model, X, y, cv=cv, scoring='precision').mean(),
        'recall': cross_val_score(model, X, y, cv=cv, scoring='recall').mean(),
    }
    return {k: round(v * 100, 2) for k, v in scores.items()}
