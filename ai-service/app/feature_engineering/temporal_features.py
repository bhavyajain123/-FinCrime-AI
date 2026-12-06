import pandas as pd


def create_temporal_features(
        df:pd.DataFrame
)-> pd.DataFrame:
    df=df.copy()

    if"timestamp" not in df.columns:
        return df

    df["timestamp"]=pd.to_datetime(
        df["timestamp"], utc=True,errors="coerce"
    )

     df["transaction_hour"] = df["timestamp"].dt.hour
    df["transaction_day"] = df["timestamp"].dt.day
    df["transaction_weekday"] = df["timestamp"].dt.dayofweek
    df["is_weekend"] = (
        df["transaction_weekday"] >= 5
    ).astype(int)
    return df