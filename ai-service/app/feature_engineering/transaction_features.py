import pandas as pd


def create_transaction_features(
        df:pd.DataFrame
)-> pd.DataFrame:
    df=df.copy()
    if "amount" in df.columns:
        df["log_amount"]=(
            df["log_amount"].clip(lower=0).apply(
                lambda value:__import__("math").log1p(value)
            )
        )


        if "transaction_type" in df.columns:
            df["transaction_type_count"]=(
                df.groupby("transaction_type")["transaction_type"]
                .transform("count")
            )

            return df