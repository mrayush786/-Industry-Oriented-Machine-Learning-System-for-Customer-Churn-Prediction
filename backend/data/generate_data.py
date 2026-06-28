"""
Synthetic Customer Dataset Generator
Industry-Oriented Customer Behavior Analysis
Generates realistic 5000-row dataset with behavioral, financial, and engagement metrics
"""
import numpy as np
import pandas as pd
import os


def generate_churn_dataset(n_samples=5000, random_state=42):
    np.random.seed(random_state)
    n = n_samples

    # --- Demographics ---
    gender = np.random.choice(['Male', 'Female'], n)
    senior_citizen = np.random.choice([0, 1], n, p=[0.84, 0.16])
    partner = np.random.choice(['Yes', 'No'], n, p=[0.48, 0.52])
    dependents = np.random.choice(['Yes', 'No'], n, p=[0.30, 0.70])
    age = np.where(senior_citizen == 1,
                   np.random.randint(60, 85, n),
                   np.random.randint(18, 59, n))

    # --- Tenure (months) ---
    tenure = np.random.exponential(scale=30, size=n).astype(int)
    tenure = np.clip(tenure, 1, 72)

    # --- Cohort month (join date bucket) ---
    cohort_month = np.random.choice(
        ['2023-01', '2023-02', '2023-03', '2023-04', '2023-05', '2023-06',
         '2023-07', '2023-08', '2023-09', '2023-10', '2023-11', '2023-12',
         '2024-01', '2024-02', '2024-03', '2024-04', '2024-05', '2024-06'],
        n
    )

    # --- Region ---
    region = np.random.choice(['North', 'South', 'East', 'West', 'Central'], n,
                              p=[0.22, 0.18, 0.20, 0.25, 0.15])

    # --- Services ---
    phone_service = np.random.choice(['Yes', 'No'], n, p=[0.90, 0.10])
    multiple_lines = np.where(phone_service == 'Yes',
                              np.random.choice(['Yes', 'No', 'No phone service'], n, p=[0.42, 0.48, 0.10]),
                              'No phone service')
    internet_service = np.random.choice(['DSL', 'Fiber optic', 'No'], n, p=[0.34, 0.44, 0.22])

    online_security = np.where(internet_service != 'No',
                                np.random.choice(['Yes', 'No', 'No internet service'], n, p=[0.29, 0.51, 0.20]),
                                'No internet service')
    online_backup = np.where(internet_service != 'No',
                              np.random.choice(['Yes', 'No', 'No internet service'], n, p=[0.34, 0.46, 0.20]),
                              'No internet service')
    device_protection = np.where(internet_service != 'No',
                                  np.random.choice(['Yes', 'No', 'No internet service'], n, p=[0.34, 0.46, 0.20]),
                                  'No internet service')
    tech_support = np.where(internet_service != 'No',
                             np.random.choice(['Yes', 'No', 'No internet service'], n, p=[0.29, 0.51, 0.20]),
                             'No internet service')
    streaming_tv = np.where(internet_service != 'No',
                             np.random.choice(['Yes', 'No', 'No internet service'], n, p=[0.38, 0.42, 0.20]),
                             'No internet service')
    streaming_movies = np.where(internet_service != 'No',
                                 np.random.choice(['Yes', 'No', 'No internet service'], n, p=[0.39, 0.41, 0.20]),
                                 'No internet service')

    # --- Contract & Billing ---
    contract = np.random.choice(['Month-to-month', 'One year', 'Two year'], n, p=[0.55, 0.21, 0.24])
    paperless_billing = np.random.choice(['Yes', 'No'], n, p=[0.59, 0.41])
    payment_method = np.random.choice(
        ['Electronic check', 'Mailed check', 'Bank transfer (automatic)', 'Credit card (automatic)'],
        n, p=[0.34, 0.23, 0.22, 0.21]
    )

    # --- Charges ---
    monthly_charges = np.where(
        internet_service == 'No',
        np.random.normal(21, 5, n),
        np.where(internet_service == 'DSL',
                 np.random.normal(55, 15, n),
                 np.random.normal(80, 20, n))
    )
    monthly_charges = np.clip(monthly_charges, 18, 120)
    total_charges = monthly_charges * tenure + np.random.normal(0, 50, n)
    total_charges = np.clip(total_charges, 18, 8700)

    # --- Purchase Frequency (interactions per month) ---
    purchase_frequency = np.random.exponential(scale=3.0, size=n).round(1)
    purchase_frequency = np.clip(purchase_frequency, 0.5, 20.0)

    # --- Satisfaction Score (1-10 scale) ---
    # Correlated inversely with churn drivers
    base_satisfaction = np.random.normal(6.5, 1.8, n)
    base_satisfaction -= np.where(contract == 'Month-to-month', 0.8, 0.0)
    base_satisfaction -= np.where(internet_service == 'Fiber optic', 0.5, 0.0)
    base_satisfaction += np.where(tenure > 24, 0.7, 0.0)
    base_satisfaction -= np.where(online_security == 'No', 0.4, 0.0)
    satisfaction_score = np.clip(base_satisfaction, 1.0, 10.0).round(1)

    # --- NPS Score (-100 to 100) ---
    # Derived from satisfaction
    nps_score = ((satisfaction_score - 5.5) * 18 + np.random.normal(0, 10, n)).round(0).astype(int)
    nps_score = np.clip(nps_score, -100, 100)

    # --- Support Tickets ---
    support_tickets = np.random.poisson(lam=1.5 + (10 - satisfaction_score) * 0.3, size=n)
    support_tickets = np.clip(support_tickets, 0, 15).astype(int)

    # --- Customer Lifetime Value (LTV) ---
    ltv = (monthly_charges * tenure * (1 + purchase_frequency * 0.05)).round(2)
    ltv = np.clip(ltv, 18, 12000)

    # --- Churn Logic (realistic probability model) ---
    churn_prob = np.zeros(n)
    churn_prob += 0.05  # base rate

    # Contract type
    churn_prob += np.where(contract == 'Month-to-month', 0.30, 0.0)
    churn_prob += np.where(contract == 'One year', 0.05, 0.0)

    # Short tenure
    churn_prob += np.where(tenure < 6, 0.25, 0.0)
    churn_prob += np.where((tenure >= 6) & (tenure < 12), 0.12, 0.0)
    churn_prob += np.where(tenure > 48, -0.10, 0.0)

    # Fiber optic
    churn_prob += np.where(internet_service == 'Fiber optic', 0.15, 0.0)

    # No security services
    churn_prob += np.where(online_security == 'No', 0.08, 0.0)
    churn_prob += np.where(tech_support == 'No', 0.06, 0.0)

    # Senior citizens
    churn_prob += senior_citizen * 0.08

    # Electronic check
    churn_prob += np.where(payment_method == 'Electronic check', 0.10, 0.0)

    # High monthly charges
    churn_prob += np.where(monthly_charges > 80, 0.10, 0.0)

    # Partner/dependents
    churn_prob -= np.where(partner == 'Yes', 0.05, 0.0)
    churn_prob -= np.where(dependents == 'Yes', 0.05, 0.0)

    # Satisfaction influence
    churn_prob -= (satisfaction_score - 5.0) * 0.04

    churn_prob = np.clip(churn_prob, 0.01, 0.95)
    churn = (np.random.uniform(0, 1, n) < churn_prob).astype(int)

    # --- Last Interaction Days Ago ---
    last_interaction_days = np.where(
        churn == 1,
        np.random.randint(45, 180, n),
        np.random.randint(1, 45, n)
    )

    # --- Customer ID ---
    customer_ids = [f'CUST-{str(i + 1000).zfill(5)}' for i in range(n)]

    df = pd.DataFrame({
        'CustomerID': customer_ids,
        'gender': gender,
        'Age': age,
        'SeniorCitizen': senior_citizen,
        'Partner': partner,
        'Dependents': dependents,
        'Region': region,
        'CohortMonth': cohort_month,
        'tenure': tenure,
        'PhoneService': phone_service,
        'MultipleLines': multiple_lines,
        'InternetService': internet_service,
        'OnlineSecurity': online_security,
        'OnlineBackup': online_backup,
        'DeviceProtection': device_protection,
        'TechSupport': tech_support,
        'StreamingTV': streaming_tv,
        'StreamingMovies': streaming_movies,
        'Contract': contract,
        'PaperlessBilling': paperless_billing,
        'PaymentMethod': payment_method,
        'MonthlyCharges': monthly_charges.round(2),
        'TotalCharges': total_charges.round(2),
        'PurchaseFrequency': purchase_frequency,
        'SatisfactionScore': satisfaction_score,
        'NPS': nps_score,
        'SupportTickets': support_tickets,
        'CustomerLTV': ltv,
        'LastInteractionDays': last_interaction_days,
        'Churn': churn
    })

    return df


if __name__ == '__main__':
    os.makedirs(os.path.dirname(os.path.abspath(__file__)), exist_ok=True)
    df = generate_churn_dataset(5000)
    output_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'churn_data.csv')
    df.to_csv(output_path, index=False)
    churn_rate = df['Churn'].mean() * 100
    print(f"[OK] Dataset generated: {len(df)} rows | Churn rate: {churn_rate:.1f}%")
    print(f"     Saved to: {output_path}")
    print(f"     Columns: {list(df.columns)}")
