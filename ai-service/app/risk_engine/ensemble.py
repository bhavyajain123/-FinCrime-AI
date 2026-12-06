from app.risk_engine.score_calculator import(
    calculate_risk_score
)

from app.risk_engine.risk_bands import(
    get_risk_band
)

def combine_risk_signals(
        fraud_probability:float,
        anomaly_risk:float,
        aml_probability:float
):
    score=calculate_risk_score(
        fraud_probability,
        anomaly_risk,
        aml_probability
    )
    level=get_risk_band(score)

    return{
        "risk_score":score,
        "risk_level":level
    }