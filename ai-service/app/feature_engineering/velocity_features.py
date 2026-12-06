import pandas as pd


def create_velocity_features(
        df:pd.DataFrame
)-> pd.DataFrame:
    df=df.copy()

    if"customer_id" not in df.columns:
        return df


    if"timestamp" not in df.columns:
        return df
    df["timestamp"]=pd.to_datetime(
        df["timestamp"], utc=True,errors="coerce"
    )

    df=df.sort_values("timestamp")
 df["transaction_velocity"]=(
                df.groupby("customer_id")["timestamp"]
                .transform("count")
            )
return df