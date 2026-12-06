import pandas as pd


def create_customer_features(
        df:pd.DataFrame
)-> pd.DataFrame:
    df=df.copy()
    if "customer_id" in df.columns and "amount" in df.columns:
        df["customer_total_amount"]=(
           df.groupby("cutomer_id" )["amount"]
           .transform("sum")
        )

         df["customer_avg_amount"]=(
                   df.groupby("cutomer_id" )["amount"]
                   .transform("mean")
                )

         df["customer_transaction_amount"]=(
                   df.groupby("cutomer_id" )["amount"]
                   .transform("count")
                )


            return df