
import numpy as np

from sklearn.metrics import (
    accuracy_score,
    classification_report,
    confusion_matrix,
    precision_score,
    recall_score,
    f1_score,
    roc_auc_score,
)


def evaluate_fraud_model(
    model,
    X_test,
    y_test,
    threshold=0.5
):
  
    probabilities = model.predict_proba(X_test)

    classes = list(model.classes_)

    if 1 not in classes:
        raise ValueError("Fraud class (1) not found in model classes")

    fraud_index = classes.index(1)
    fraud_probabilities = probabilities[:, fraud_index]

    predictions = (
        fraud_probabilities >= threshold
    ).astype(int)

   
    matrix = confusion_matrix(
        y_test,
        predictions,
        labels=[0, 1]
    )

    tn, fp, fn, tp = matrix.ravel()

    results = {
        "threshold": float(threshold),

        "accuracy": float(
            accuracy_score(y_test, predictions)
        ),

        "precision": float(
            precision_score(
                y_test,
                predictions,
                zero_division=0
            )
        ),

        "recall": float(
            recall_score(
                y_test,
                predictions,
                zero_division=0
            )
        ),

        "f1_score": float(
            f1_score(
                y_test,
                predictions,
                zero_division=0
            )
        ),

        "roc_auc": float(
            roc_auc_score(
                y_test,
                fraud_probabilities
            )
        ),

        "confusion_matrix": matrix.tolist(),

        "true_negatives": int(tn),
        "false_positives": int(fp),
        "false_negatives": int(fn),
        "true_positives": int(tp),

        "classification_report": classification_report(
            y_test,
            predictions,
            zero_division=0
        ),
    }

    return results
