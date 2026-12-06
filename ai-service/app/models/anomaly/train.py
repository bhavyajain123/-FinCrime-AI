
from pathlib import Path

import joblib
import pandas as pd

from sklearn.ensemble import IsolationForest
from sklearn.impute import SimpleImputer
from sklearn.pipeline import Pipeline

from app.models.pipeline_utils import make_preprocessor


BASE_DIR = Path(__file__).resolve().parents[3]
MODEL_PATH = BASE_DIR / "artifacts" / "anomaly" / "anomaly_model.joblib"


def train_anomaly_model(df: pd.DataFrame):
    X = df.copy()

    if X.empty:
        raise ValueError("No features available for anomaly training")

    if len(X) < 10:
        raise ValueError("At least 10 records are required")

    pipeline = Pipeline([
        ("preprocessor", make_preprocessor(X)),
        ("model", IsolationForest(
            n_estimators=200,
            contamination="auto",
            random_state=42
        ))
    ])

    pipeline.fit(X)

    MODEL_PATH.parent.mkdir(parents=True, exist_ok=True)

    joblib.dump({
        "model": pipeline,
        "features": X.columns.tolist(),
        "model_name": "anomaly-isolation-forest",
        "model_version": "1.0"
    }, MODEL_PATH)

    print(f"Anomaly model saved: {MODEL_PATH}")

    return pipeline
