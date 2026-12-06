from pathlib import Path
import joblib

BASE_DIR = Path(__file__).resolve().parents[3]
MODEL_PATH = BASE_DIR / "artifacts" / "anomaly" / "anomaly_model.joblib"

_model = None


def load_anomaly_model():
    global _model

    if _model is not None:
        return _model

    if not MODEL_PATH.exists():
        raise FileNotFoundError(f"Anomaly model not found: {MODEL_PATH}")

    _model = joblib.load(MODEL_PATH)
    return _model