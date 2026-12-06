def get_risk_band(score:float)->str:
    score=max(0.0,min(100.0,score))

    if score>=80:
        return"CRITICAL

    if score>=60:
        return"HIGH

    if score>=30:
        return "MEDIUM"

    return "LOW"