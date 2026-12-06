
from pathlib import Path
import sys

import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))

from app.models.fraud.train import train_fraud_model
from app.models.anomaly.train import train_anomaly_model
from app.models.aml.train import train_aml_model


DATA_PATH = ROOT / "data" / "synthetic" / "synthetic_transactions.csv"


def main():
    if not DATA_PATH.exists():
        raise FileNotFoundError(
            "Generate synthetic dataset first."
        )

    df = pd.read_csv(DATA_PATH)

    excluded = [
        "transaction_id",
        "customer_id",
        "account_id",
        "sender_account",
        "receiver_account",
        "timestamp",
        "is_fraud",
        "is_aml"
    ]

    # Preserve both numerical and categorical features.
    features = df.drop(columns=excluded, errors="ignore").copy()

    # Remove constant columns such as currency when they contain one value.
    features = features.loc[
        :, features.nunique(dropna=False) > 1
    ]

    if features.empty:
        raise ValueError("No usable training features found")

    fraud_df = features.copy()
    fraud_df["is_fraud"] = df["is_fraud"]

    aml_df = features.copy()
    aml_df["is_aml"] = df["is_aml"]

    print("Training fraud model...")
    train_fraud_model(fraud_df)

    print("\nTraining anomaly model...")
    train_anomaly_model(features)

    print("\nTraining AML model...")
    train_aml_model(aml_df)

    print("\nAll model training completed.")


if __name__ == "__main__":
    main()
