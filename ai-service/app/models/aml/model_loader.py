from pathlib import Path
import joblib

BASE_DIR = Path(__file__).resolve().parents[3]
MODEL_PATH = BASE_DIR / "artifacts" / "aml" / "aml_model.joblib"

_model = None


def load_aml_model():
    global _model

    if _model is not None:
        return _model

    if not MODEL_PATH.exists():
        raise FileNotFoundError(f"AML model not found: {MODEL_PATH}")

    _model = joblib.load(MODEL_PATH)
    return _model