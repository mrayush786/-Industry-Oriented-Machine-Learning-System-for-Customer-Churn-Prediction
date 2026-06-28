"""
Feature Engineering & Preprocessing Pipeline
"""
import numpy as np
import pandas as pd
from sklearn.preprocessing import StandardScaler, LabelEncoder
from sklearn.pipeline import Pipeline
from sklearn.compose import ColumnTransformer
from sklearn.preprocessing import OneHotEncoder
import joblib
import os

# Feature definitions
BINARY_MAP = {'Yes': 1, 'No': 0}

CATEGORICAL_COLS = [
    'gender', 'Partner', 'Dependents', 'PhoneService',
    'MultipleLines', 'InternetService', 'OnlineSecurity',
    'OnlineBackup', 'DeviceProtection', 'TechSupport',
    'StreamingTV', 'StreamingMovies', 'Contract',
    'PaperlessBilling', 'PaymentMethod'
]

NUMERICAL_COLS = ['SeniorCitizen', 'tenure', 'MonthlyCharges', 'TotalCharges']

DROP_COLS = ['CustomerID']
TARGET_COL = 'Churn'

# Extra columns from enhanced dataset — drop before ML training
EXTRA_DROP_COLS = [
    'Age', 'Region', 'CohortMonth', 'SatisfactionScore', 'NPS',
    'PurchaseFrequency', 'SupportTickets', 'CustomerLTV', 'LastInteractionDays'
]


def engineer_features(df: pd.DataFrame) -> pd.DataFrame:
    """Add derived features to the dataframe."""
    df = df.copy()

    # Tenure buckets
    df['TenureGroup'] = pd.cut(
        df['tenure'],
        bins=[0, 12, 24, 48, 72],
        labels=['0-1yr', '1-2yr', '2-4yr', '4+yr']
    ).astype(str)

    # Charges per month ratio (total / tenure)
    df['AvgMonthlySpend'] = (df['TotalCharges'] / df['tenure'].clip(1)).round(2)

    # Number of services subscribed
    service_cols = ['PhoneService', 'OnlineSecurity', 'OnlineBackup',
                    'DeviceProtection', 'TechSupport', 'StreamingTV', 'StreamingMovies']
    df['NumServices'] = sum(
        (df[col] == 'Yes').astype(int) for col in service_cols
    )

    # High value flag
    df['HighValueCustomer'] = (df['MonthlyCharges'] > 70).astype(int)

    return df


def build_preprocessor():
    """Build sklearn ColumnTransformer preprocessor."""
    all_cat_cols = CATEGORICAL_COLS + ['TenureGroup']
    num_cols = NUMERICAL_COLS + ['AvgMonthlySpend', 'NumServices', 'HighValueCustomer']

    preprocessor = ColumnTransformer(transformers=[
        ('num', StandardScaler(), num_cols),
        ('cat', OneHotEncoder(handle_unknown='ignore', sparse_output=False), all_cat_cols)
    ])
    return preprocessor


def get_feature_names(preprocessor, cat_cols):
    """Extract feature names after one-hot encoding."""
    num_names = NUMERICAL_COLS + ['AvgMonthlySpend', 'NumServices', 'HighValueCustomer']
    cat_names = preprocessor.named_transformers_['cat'].get_feature_names_out(cat_cols)
    return list(num_names) + list(cat_names)


def load_and_preprocess(data_path: str):
    """Load CSV and return features/labels ready for ML."""
    df = pd.read_csv(data_path)
    df = engineer_features(df)

    # Drop non-ML columns (extra behavioral features used only for analytics)
    extra_to_drop = [c for c in EXTRA_DROP_COLS if c in df.columns]

    X = df.drop(columns=[TARGET_COL] + DROP_COLS + extra_to_drop)
    y = df[TARGET_COL].values

    return X, y, df
