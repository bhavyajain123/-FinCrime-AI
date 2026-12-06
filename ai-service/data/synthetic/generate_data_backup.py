
from pathlib import Path

import numpy as np
import pandas as pd


BASE_DIR = Path(__file__).resolve().parents[2]
OUTPUT_DIR = BASE_DIR / "data" / "synthetic"


def generate_transactions(rows=10000, seed=42):
    rng = np.random.default_rng(seed)

    customer_ids = [
        f"CUST_{i:04d}" for i in range(1, 501)
    ]

    account_ids = [
        f"ACC_{i:04d}" for i in range(1, 501)
    ]

    amounts = rng.lognormal(
        mean=7,
        sigma=1.2,
        size=rows
    )

    transaction_types = rng.choice(
        ["transfer", "payment", "withdrawal", "deposit"],
        rows
    )

    channels = rng.choice(
        ["mobile", "web", "atm", "pos"],
        rows
    )

    countries = rng.choice(
        ["IN", "US", "UK", "AE", "SG"],
        rows,
        p=[0.75, 0.08, 0.05, 0.07, 0.05]
    )

    # Fraud probability
    fraud_probability = (
        0.01
        + np.where(amounts > 10000, 0.15, 0)
        + np.where(countries != "IN", 0.22, 0)
        + np.where(channels == "web", 0.04, 0)
        + np.where(transaction_types == "transfer", 0.03, 0)
    )

    fraud_probability = np.clip(
        fraud_probability,
        0.01,
        0.75
    )

    is_fraud = rng.binomial(
        1,
        fraud_probability
    )

    # AML probability
    aml_probability = (
        0.005
        + np.where(amounts > 8000, 0.18, 0)
        + np.where(np.isin(countries, ["AE", "SG"]), 0.20, 0)
        + np.where(transaction_types == "transfer", 0.08, 0)
    )

    aml_probability = np.clip(
        aml_probability,
        0.005,
        0.75
    )

    is_aml = rng.binomial(
        1,
        aml_probability
    )

    # Create transaction dataset
    df = pd.DataFrame({
        "transaction_id": [
            f"TXN_{i:07d}" for i in range(rows)
        ],
        "customer_id": rng.choice(customer_ids, rows),
        "account_id": rng.choice(account_ids, rows),
        "sender_account": rng.choice(account_ids, rows),
        "receiver_account": rng.choice(account_ids, rows),
        "amount": amounts.round(2),
        "currency": "INR",
        "transaction_type": transaction_types,
        "channel": channels,
        "country": countries,
        "timestamp": pd.date_range(
            "2026-01-01",
            periods=rows,
            freq="min",
            tz="UTC"
        ),
        "is_fraud": is_fraud,
        "is_aml": is_aml
    })

    OUTPUT_DIR.mkdir(
        parents=True,
        exist_ok=True
    )

    output_file = OUTPUT_DIR / "synthetic_transactions.csv"

    df.to_csv(
        output_file,
        index=False
    )

    print(f"Dataset created: {output_file}")
    print(f"Total transactions: {len(df)}")
    print(f"Fraud cases: {df['is_fraud'].sum()}")
    print(f"AML cases: {df['is_aml'].sum()}")

    print("\nFraud distribution:")
    print(df["is_fraud"].value_counts())

    print("\nAML distribution:")
    print(df["is_aml"].value_counts())


if __name__ == "__main__":
    generate_transactions()
