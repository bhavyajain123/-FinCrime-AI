
from pathlib import Path

import numpy as np
import pandas as pd


BASE_DIR = Path(__file__).resolve().parents[2]
OUTPUT_DIR = BASE_DIR / "data" / "synthetic"


def calculate_customer_frequency(customer_index, timestamps):
    rows = len(customer_index)
    frequency = np.ones(rows, dtype=int)

    transactions = pd.DataFrame({
        "customer_index": customer_index,
        "timestamp": timestamps,
        "original_index": np.arange(rows)
    })

    transactions = transactions.sort_values(
        ["customer_index", "timestamp", "original_index"]
    )

    window_ns = 24 * 60 * 60 * 1_000_000_000

    for _, group in transactions.groupby("customer_index", sort=False):
        times = group["timestamp"].astype("int64").to_numpy()
        original_positions = group["original_index"].to_numpy()

        left = 0

        for right in range(len(times)):
            while times[right] - times[left] > window_ns:
                left += 1

            frequency[original_positions[right]] = right - left + 1

    return frequency


def generate_transactions(rows=50000, seed=42):
    rng = np.random.default_rng(seed)

    customer_count = 2000
    account_count = 2500

    customer_index = rng.integers(0, customer_count, rows)
    account_index = rng.integers(0, account_count, rows)

    customer_ids = np.array([
        f"CUST_{i:05d}" for i in range(customer_count)
    ])

    account_ids = np.array([
        f"ACC_{i:05d}" for i in range(account_count)
    ])

    amounts = rng.lognormal(mean=7, sigma=1.1, size=rows)

    transaction_types = rng.choice(
        ["transfer", "payment", "withdrawal", "deposit"],
        rows,
        p=[0.35, 0.30, 0.20, 0.15]
    )

    channels = rng.choice(
        ["mobile", "web", "atm", "pos"],
        rows,
        p=[0.40, 0.30, 0.15, 0.15]
    )

    countries = rng.choice(
        ["IN", "US", "UK", "AE", "SG"],
        rows,
        p=[0.75, 0.08, 0.05, 0.07, 0.05]
    )

    timestamps = (
        pd.Timestamp("2026-01-01", tz="UTC")
        + pd.to_timedelta(
            rng.integers(0, 60 * 24 * 60, rows),
            unit="m"
        )
    )

   
    frequency = calculate_customer_frequency(
        customer_index,
        timestamps
    )

    hours = timestamps.hour.to_numpy()

  
    is_high_amount = (amounts > 10000).astype(int)

    is_very_high_amount = (amounts > 25000).astype(int)

    is_foreign_transaction = (countries != "IN").astype(int)

    is_high_risk_country = np.isin(
        countries, ["AE", "SG"]
    ).astype(int)

    is_web_transfer = (
        (channels == "web") &
        (transaction_types == "transfer")
    ).astype(int)

    is_cash_withdrawal = (
        (channels == "atm") &
        (transaction_types == "withdrawal")
    ).astype(int)

    is_unusual_hour = (
        (hours >= 0) & (hours <= 5)
    ).astype(int)

    is_round_amount = (
        np.abs(amounts % 1000) < 10
    ).astype(int)

    is_cash_deposit = (
        (transaction_types == "deposit") &
        (channels == "atm")
    ).astype(int)

    is_new_device = rng.binomial(1, 0.08, rows)

    is_high_frequency = (frequency >= 5).astype(int)

    is_very_high_frequency = (frequency >= 8).astype(int)

 
    fraud_score = (
        0.04
        + 0.13 * is_high_amount
        + 0.15 * is_very_high_amount
        + 0.12 * is_foreign_transaction
        + 0.10 * is_high_risk_country
        + 0.14 * is_web_transfer
        + 0.10 * is_cash_withdrawal
        + 0.09 * is_unusual_hour
        + 0.10 * is_new_device
        + 0.12 * is_high_frequency
        + 0.10 * is_very_high_frequency
        + 0.12 * (is_foreign_transaction * is_new_device)
        + 0.12 * (is_high_amount * is_unusual_hour)
        + 0.12 * (is_high_risk_country * is_web_transfer)
    )

    fraud_probability = np.clip(
        fraud_score, 0.01, 0.90
    )

    is_fraud = rng.binomial(1, fraud_probability)


    aml_score = (
        0.025
        + 0.14 * is_high_amount
        + 0.14 * is_very_high_amount
        + 0.16 * is_high_risk_country
        + 0.12 * (transaction_types == "transfer")
        + 0.16 * is_cash_deposit
        + 0.12 * is_round_amount
        + 0.10 * is_foreign_transaction
        + 0.12 * is_high_frequency
        + 0.12 * is_very_high_frequency
        + 0.14 * (is_cash_deposit * is_round_amount)
        + 0.13 * (is_high_amount * is_high_risk_country)
        + 0.12 * (is_foreign_transaction * is_round_amount)
    )

    aml_probability = np.clip(
        aml_score, 0.01, 0.90
    )

    is_aml = rng.binomial(1, aml_probability)


    df = pd.DataFrame({
        "transaction_id": [
            f"TXN_{i:07d}" for i in range(rows)
        ],
        "customer_id": customer_ids[customer_index],
        "account_id": account_ids[account_index],
        "sender_account": account_ids[account_index],
        "receiver_account": rng.choice(account_ids, rows),

        "amount": amounts.round(2),

        "is_high_amount": is_high_amount,
        "is_very_high_amount": is_very_high_amount,
        "is_foreign_transaction": is_foreign_transaction,
        "is_high_risk_country": is_high_risk_country,
        "is_web_transfer": is_web_transfer,
        "is_cash_withdrawal": is_cash_withdrawal,
        "is_unusual_hour": is_unusual_hour,
        "is_round_amount": is_round_amount,
        "is_cash_deposit": is_cash_deposit,
        "is_new_device": is_new_device,

        "customer_txn_frequency_24h": frequency,
        "is_high_frequency": is_high_frequency,
        "is_very_high_frequency": is_very_high_frequency,

        "currency": "INR",
        "transaction_type": transaction_types,
        "channel": channels,
        "country": countries,
        "timestamp": timestamps,

        "is_fraud": is_fraud,
        "is_aml": is_aml
    })

    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

    output_file = OUTPUT_DIR / "synthetic_transactions.csv"
    df.to_csv(output_file, index=False)

    print(f"\nDataset created: {output_file}")
    print(f"Total transactions: {len(df)}")

    print("\nFraud distribution:")
    print(df["is_fraud"].value_counts())
    print(
        "Fraud percentage:",
        round(df["is_fraud"].mean() * 100, 2), "%"
    )

    print("\nAML distribution:")
    print(df["is_aml"].value_counts())
    print(
        "AML percentage:",
        round(df["is_aml"].mean() * 100, 2), "%"
    )

    print("\nCustomer frequency summary:")
    print(df["customer_txn_frequency_24h"].describe())


if __name__ == "__main__":
    generate_transactions()
