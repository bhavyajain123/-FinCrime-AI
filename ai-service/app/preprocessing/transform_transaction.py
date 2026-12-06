import pandas as pd

from app.preprocessing.clean_data import clean_transaction_data
from app.preprocessing.encode_features import encode_categorical_features


def transform_transactions(df:pd.DataFrame)->pd.DataFrame:
    df=clean_transaction_data(df)

    categorical_columns=[
        column for column in[
            "transaction_type",
            "channel",
            "country",
            "currency"
        ]
        if column in df.columns
    ]

    df=encode_categorical_features(
        df,
        columns=categorical_columns
    )

    return df