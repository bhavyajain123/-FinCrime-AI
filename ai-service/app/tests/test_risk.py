from app.risk_engine.risk_bands import get_risk_band
from app.risk_engine.score_calculator import calculate_risk_score

def test_low_risk_band():
    assert get_risk_band(10)=="LOW"

    
def test_medium_risk_band():
    assert get_risk_band(40)=="MEDIUM"


    
def test_high_risk_band():
    assert get_risk_band(70)=="HIGH"


    
def test_critical_risk_band():
    assert get_risk_band(90)=="CRITICAL"


    def test_risk_score():
        score=calculate_risk_score(
            1.0,0.5,1.0
        )


        assert score==80.0