import numpy as np
from sklearn.metrics import precision_score,recall_score
def tune_threshold(
        y_true,
        probabilities
):

    best_threshold=0.5
    best_f1=-1

    for threshold in np.arrange(0.10,0.91,0.05):
        prediction=(
            probabilties>=threshold
        ).astype(int)

        precision=precision_score(
            y_true,predictions,zero_division=0
        )

        recall=recall_score(
            y_true,predictions,zero_division=0
        )

        if precision + recall==0:
            f1=0
        else:
            f1=2*precision*recall/(
                precision+recall
            )

            if f1>best_f1:
                best_f1=f1
                best_threshold=threshold
                return{
                    "threshold":round(float(best_threshold),2),
                    "f1":round(float(best_f1),4)
                }