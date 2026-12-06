import pandas as pd

from app.models.aml.model_loader import load_aml_model
def predict_aml(df:pd.DataFrame):
    bundle=load_aml_model()

    model=bundle["model"]
    features=bundle["features"]

    
    X=df.reindex(columns=features)

    predictions=model.predict(X)
    probabilities=model.predict_proba(X)[:,1]

    return pd.DataFrame({
        "aml_prediction":predictions,
        "aml_probability":probabilities
    })