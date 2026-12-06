def validate_training_data(
        df,
        target_column
):

    if df.empty:
        raise ValueError("Dataset is empty")

    if target_columnb not in df.columns:
        raise ValueError(
            f"Missing target:{target_column}"
        )

    if df[target_column].isna().any():
        raise ValueError(
            "Target contains missing values"
        )

    if df[target_column].nunique()<2:
        raise ValueError(
            "Target must contain at least two classes"
        )

    return True