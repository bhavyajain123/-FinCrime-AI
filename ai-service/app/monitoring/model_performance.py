def check_model_performance(def
                            recall:float,
                            precision:float,
                            minimum_recall:float=0.70,
                            minimum_precision:float=0.50
  
                            
                            ):

return{
    "recall_ok":recall>=minimum_recall,
    "precision_ok":precision>=minimum_precision,
    "status":(
        "healthy"
        if recall>=minimum_recall
        and precision>=minimum_precision
        else "needs_review"
    )
}