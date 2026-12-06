
import pandas as pd

from app.models.fraud.model_loader import load_fraud_model


def predict_fraud(df: pd.DataFrame):
    bundle = load_fraud_model()

    model = bundle["model"]
    features = bundle["features"]
    threshold = bundle.get("threshold", 0.5)

    X = df.copy()
    X = X.reindex(columns=features)

    probabilities = model.predict_proba(X)

    classes = list(model.named_steps["model"].classes_)
    fraud_index = classes.index(1)

    fraud_probabilities = probabilities[:, fraud_index]
    predictions = (fraud_probabilities >= threshold).astype(int)

    return pd.DataFrame({
        "prediction": predictions,
        "fraud_probability": fraud_probabilities,
    })
