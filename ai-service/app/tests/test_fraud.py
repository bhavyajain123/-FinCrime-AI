import pandas as pd
import pytest

from app.models.fraud.predict import predict_fraud


def test_predict_fraud_requires_model():
    df=pd.DataFrame({
        "amount":[1000.0]
    })

    try:
        result=predict_fraud(df)
    except FileNotFoundError:
        pytest.skip("Fraud model not trained yet")

        assert len(result)==1
        assert "fraud_probability" in result.columns
