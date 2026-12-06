
import pandas as pd

from app.models.anomaly.model_loader import load_anomaly_model


def predict_anomaly(df: pd.DataFrame):
    bundle = load_anomaly_model()

    model = bundle["model"]
    features = bundle["features"]

    X = df.reindex(columns=features)

    predictions = model.predict(X)
    scores = model.decision_function(X)

    return pd.DataFrame({
        "anomaly_prediction": predictions,
        "anomaly_score": scores
    })
