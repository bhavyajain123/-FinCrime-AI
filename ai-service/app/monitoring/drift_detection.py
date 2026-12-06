import pandas as pd

def detect_basic_drift(
        reference:pd.DataFrame,
        current:pd.DataFrame,
        columns:list[str]
):

    results={}

    for column in columns:
        if(
            column not in reference.columns
            or column not in current.columns
        ):
            continue

        ref_mean=reference[column].mean()
        cur_mean=current[column].mean()

        difference=abs(cur_mean - ref_mean)

        results[column]={
            "reference_mean":float(ref_mean),
            "current_mean":float(cur_mean),
            "mean_difference":float(difference)
        }

        return results