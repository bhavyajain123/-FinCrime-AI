import pandas as pd
import pytest


from app.models.anomaly.predict import predict_anomaly

def test_predict_anomaly_requires_model():
    df=pd.DataFrame({
        "amount":[1000.0]
    })


    try:
        result=predict_anomaly(df)
    except FileNotFoundError:
        pytest.skip("Anomaly model not trained yet")

        assert len(result)==1
        assert "anomaly_score" in result.columns