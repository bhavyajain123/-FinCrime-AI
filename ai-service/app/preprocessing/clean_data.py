import pandas as pd

def clean_transaction_data(df: pd.DataFrame)->pd.DataFrame:
    df=df.copy()

    df.columns=df.columns.str.strip().str.lower()

    df=df.drop_duplicates()


    if "amount" in df.columns:
        df["timestamp"]=pd.to_datetime(
            df["timestamp"], errors="coerce",utc=True
        )

        if "amount" in df.columns:
            df=df.dropna(subset=["amount"])
            df=df[df["amount"]>0]

            return df