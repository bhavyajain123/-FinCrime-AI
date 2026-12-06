import pandas as pd

def encode_categorical_features(
        df:pd.DataFrame,
        columns: list[str] | None=None
)-> pd.DataFrame:
    df=df.copy()

    if columns is None:
        columns=df.select_dtypes(
            include=["object","category"]
        ).columns.tolist()

        columns=[
            column for column in columns
            if column in df.columns
        ]

        if columns:
            df=pd.get_dummies(
                df,
                column=columns,
                dtype=int
            )

            return df