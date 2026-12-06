import logging

logger=logging.getlogger("prediction_logger")

def log_prediction(
        transaction_id:str,
        model_name:str,
        prediction,
        probability:float
):

    logger.info(
        "Prediction| transaction_id=%s |model=%s|"
            "prediction=%s| probability=%.4f",
                transaction_id,
                    model_name,
                        prediction,
                            probability    )