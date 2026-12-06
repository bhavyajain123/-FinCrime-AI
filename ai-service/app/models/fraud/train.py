from pathlib import Path

import joblib
import pandas as pd

from sklearn.ensemble import RandomForestClassifier, ExtraTreesClassifier
from sklearn.metrics import (
    accuracy_score,
    precision_score,
    recall_score,
    f1_score,
    roc_auc_score,
)
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline

from xgboost import XGBClassifier

from app.models.pipeline_utils import make_preprocessor
from app.models.fraud.evaluate import evaluate_fraud_model


BASE_DIR = Path(_file_).resolve().parents[3]
MODEL_PATH = BASE_DIR / "artifacts" / "fraud" / "fraud_model.joblib"


def get_probabilities(model, X):
    probabilities = model.predict_proba(X)
    classes = list(model.named_steps["model"].classes_)
    return probabilities[:, classes.index(1)]


def find_best_threshold(y_true, probabilities):
    best = None

    for threshold in [i / 100 for i in range(10, 91)]:
        predictions = (probabilities >= threshold).astype(int)

        accuracy = accuracy_score(y_true, predictions)
        precision = precision_score(
            y_true, predictions, zero_division=0
        )
        recall = recall_score(
            y_true, predictions, zero_division=0
        )
        f1 = f1_score(
            y_true, predictions, zero_division=0
        )

        result = {
            "threshold": threshold,
            "accuracy": accuracy,
            "precision": precision,
            "recall": recall,
            "f1": f1,
        }

        if (
            best is None
            or accuracy > best["accuracy"]
            or (
                accuracy == best["accuracy"]
                and f1 > best["f1"]
            )
        ):
            best = result

    return best


def train_fraud_model(df: pd.DataFrame, target_column="is_fraud"):

    if target_column not in df.columns:
        raise ValueError(f"{target_column} not found")

    df = df.dropna(subset=[target_column]).copy()

    y = pd.to_numeric(df[target_column], errors="coerce")
    valid = y.notna()

    df = df.loc[valid]
    y = y.loc[valid].astype(int)

    X = df.drop(columns=[target_column])

    if X.empty or y.nunique() != 2:
        raise ValueError("Invalid fraud training data")

    X_train_full, X_test, y_train_full, y_test = train_test_split(
        X, y,
        test_size=0.20,
        random_state=42,
        stratify=y
    )

    X_train, X_val, y_train, y_val = train_test_split(
        X_train_full,
        y_train_full,
        test_size=0.25,
        random_state=42,
        stratify=y_train_full
    )

    candidates = {
        "random-forest": RandomForestClassifier(
            n_estimators=400,
            max_depth=16,
            min_samples_split=4,
            min_samples_leaf=1,
            random_state=42,
            n_jobs=-1
        ),

        "extra-trees": ExtraTreesClassifier(
            n_estimators=500,
            max_depth=16,
            min_samples_split=4,
            min_samples_leaf=1,
            random_state=42,
            n_jobs=-1
        ),

        "xgboost": XGBClassifier(
            n_estimators=500,
            max_depth=5,
            learning_rate=0.04,
            subsample=0.9,
            colsample_bytree=0.9,
            min_child_weight=2,
            reg_lambda=2,
            scale_pos_weight=1,
            eval_metric="logloss",
            tree_method="hist",
            random_state=42,
            n_jobs=-1
        )
    }

    best_model = None
    best_name = None
    best_threshold = 0.5
    best_accuracy = -1

    print("\nFRAUD MODEL COMPARISON")

    for name, estimator in candidates.items():

        pipeline = Pipeline([
            ("preprocessor", make_preprocessor(X_train)),
            ("model", estimator)
        ])

        pipeline.fit(X_train, y_train)

        probabilities = get_probabilities(pipeline, X_val)

        result = find_best_threshold(y_val, probabilities)

        print(f"\n{name}")
        print("Validation Accuracy:", round(result["accuracy"], 4))
        print("Precision:", round(result["precision"], 4))
        print("Recall:", round(result["recall"], 4))
        print("F1:", round(result["f1"], 4))
        print("Threshold:", result["threshold"])

        if result["accuracy"] > best_accuracy:
            best_accuracy = result["accuracy"]
            best_model = pipeline
            best_name = name
            best_threshold = result["threshold"]

    print("\nFINAL FRAUD MODEL EVALUATION")
    print("Selected model:", best_name)
    print("Selected threshold:", best_threshold)

    results = evaluate_fraud_model(
        best_model,
        X_test,
        y_test,
        threshold=best_threshold
    )

    print("Accuracy:", round(results["accuracy"], 4))
    print("Precision:", round(results["precision"], 4))
    print("Recall:", round(results["recall"], 4))
    print("F1:", round(results["f1_score"], 4))
    print("ROC-AUC:", round(results["roc_auc"], 4))

    print("\nCONFUSION MATRIX")
    print(results["confusion_matrix"])

    print("\nCLASSIFICATION REPORT")
    print(results["classification_report"])

    MODEL_PATH.parent.mkdir(parents=True, exist_ok=True)

    joblib.dump({
        "model": best_model,
        "features": X.columns.tolist(),
        "model_name": f"fraud-{best_name}",
        "model_version": "5.0",
        "threshold": best_threshold
    }, MODEL_PATH)

    print(f"\nFraud model saved: {MODEL_PATH}")

    return best_model, X_test, y_test
