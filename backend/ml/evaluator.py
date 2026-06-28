"""
Model Evaluation: Metrics, Confusion Matrix, Feature Importance
"""
import numpy as np
from sklearn.metrics import (
    accuracy_score, precision_score, recall_score,
    f1_score, roc_auc_score, confusion_matrix,
    classification_report
)


def evaluate_model(model, X_test, y_test):
    """Compute comprehensive evaluation metrics."""
    y_pred = model.predict(X_test)
    y_proba = model.predict_proba(X_test)[:, 1]

    cm = confusion_matrix(y_test, y_pred)
    tn, fp, fn, tp = cm.ravel()

    metrics = {
        'accuracy':  round(accuracy_score(y_test, y_pred) * 100, 2),
        'precision': round(precision_score(y_test, y_pred, zero_division=0) * 100, 2),
        'recall':    round(recall_score(y_test, y_pred, zero_division=0) * 100, 2),
        'f1_score':  round(f1_score(y_test, y_pred, zero_division=0) * 100, 2),
        'roc_auc':   round(roc_auc_score(y_test, y_proba) * 100, 2),
        'confusion_matrix': {
            'tn': int(tn), 'fp': int(fp),
            'fn': int(fn), 'tp': int(tp)
        }
    }
    return metrics


def get_feature_importance(model, feature_names, top_n=15):
    """Extract top-N feature importances from tree-based or linear models."""
    importances = None

    # Tree-based models
    if hasattr(model, 'feature_importances_'):
        importances = model.feature_importances_
    # Linear models (use abs coefficients)
    elif hasattr(model, 'coef_'):
        importances = np.abs(model.coef_[0])

    if importances is None:
        return []

    indices = np.argsort(importances)[::-1][:top_n]
    result = [
        {
            'feature': str(feature_names[i]),
            'importance': round(float(importances[i]), 4)
        }
        for i in indices
    ]
    return result


def get_roc_curve_data(model, X_test, y_test, n_points=50):
    """Return sampled ROC curve points for charting."""
    from sklearn.metrics import roc_curve
    y_proba = model.predict_proba(X_test)[:, 1]
    fpr, tpr, _ = roc_curve(y_test, y_proba)

    # Downsample for JSON response
    step = max(1, len(fpr) // n_points)
    return {
        'fpr': [round(float(x), 4) for x in fpr[::step]],
        'tpr': [round(float(x), 4) for x in tpr[::step]]
    }
