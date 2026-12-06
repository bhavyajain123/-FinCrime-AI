
from pathlib import Path

import joblib
import pandas as pd

from sklearn.ensemble import RandomForestClassifier
from sklearn.impute import SimpleImputer
from sklearn.metrics import (
    accuracy_score,
    precision_score,
    recall_score,
    f1_score,
    roc_auc_score,
)
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline

from app.models.pipeline_utils import make_preprocessor


BASE_DIR = Path(__file__).resolve().parents[3]
MODEL_PATH = BASE_DIR / "artifacts" / "fraud" / "fraud_model.joblib"


def train_fraud_model(df: pd.DataFrame, target_column="is_fraud"):
    if target_column not in df.columns:
        raise ValueError(f"Target column '{target_column}' not found")

    df = df.dropna(subset=[target_column]).copy()

    y = pd.to_numeric(df[target_column], errors="coerce")
    valid_rows = y.notna()

    df = df.loc[valid_rows]
    y = y.loc[valid_rows].astype(int)

    # Keep numeric and categorical features.
    X = df.drop(columns=[target_column])

    if X.empty:
        raise ValueError("No features available for training")

    if y.nunique() != 2 or y.value_counts().min() < 2:
        raise ValueError("Fraud training requires at least two samples from both classes")

    X_train, X_test, y_train, y_test = train_test_split(
        X,
        y,
        test_size=0.2,
        random_state=42,
        stratify=y
    )

    pipeline = Pipeline([
        ("preprocessor", make_preprocessor(X_train)),
        ("model", RandomForestClassifier(
            n_estimators=200,
            class_weight="balanced",
            random_state=42,
            n_jobs=-1
        ))
    ])

    pipeline.fit(X_train, y_train)

    predictions = pipeline.predict(X_test)
    probabilities = pipeline.predict_proba(X_test)

    classes = list(pipeline.named_steps["model"].classes_)
    fraud_index = classes.index(1)

    fraud_probabilities = probabilities[:, fraud_index]

    print("\nFRAUD MODEL EVALUATION")
    print("Accuracy:", round(accuracy_score(y_test, predictions), 4))
    print("Precision:", round(precision_score(y_test, predictions, zero_division=0), 4))
    print("Recall:", round(recall_score(y_test, predictions, zero_division=0), 4))
    print("F1:", round(f1_score(y_test, predictions, zero_division=0), 4))
    print("ROC-AUC:", round(roc_auc_score(y_test, fraud_probabilities), 4))

    MODEL_PATH.parent.mkdir(parents=True, exist_ok=True)

    joblib.dump({
        "model": pipeline,
        "features": X.columns.tolist(),
        "model_name": "fraud-random-forest",
        "model_version": "1.0"
    }, MODEL_PATH)

    print(f"Fraud model saved: {MODEL_PATH}")

    return pipeline, X_test, y_test
