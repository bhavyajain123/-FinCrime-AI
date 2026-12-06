def calculate_risk_score(
        fraud_probability:float,
        anomaly_score:float,
        aml_probability:float
)->float:
    fraud=max(0.0, min(1.0,fraud_probabilty))
    anomaly=max(0.0,min(1,0,anomaly_score))
    aml=max(0.0,min(1.0,aml_probability))

    score=(
        fraud*0.40 +
        anomaly*0.20+
        aml*0.40
    )*100

    return round(score,2)