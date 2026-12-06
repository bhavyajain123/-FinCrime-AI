import pandas as pd
from sklearn.preprocessing import StandardScaler


def scale_numeric_features(
        df:pd.DataFrame,
        columns:list[str]
):

    df=df.copy()

    valid_columns=[
        column for column in columnsif column in df.columns
    ]
scaler=StandardScaler()

if valid_columns:
    df[valid_columns]=scaler.fit_transform(
        df[valid_columns]
    )

    return df,scaler