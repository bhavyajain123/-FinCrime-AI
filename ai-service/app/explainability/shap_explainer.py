import numpy as np
import pandas as pd
import shap


def explain_prediction(bundle: dict, input_data: pd.DataFrame) -> dict:
    pipeline = bundle["model"]
    feature_columns = bundle["features"]

    input_data = input_data.reindex(columns=feature_columns)

    preprocessor = pipeline.named_steps["preprocessor"]
    model = pipeline.named_steps["model"]

    transformed_data = preprocessor.transform(input_data)

    if hasattr(transformed_data, "toarray"):
        transformed_data = transformed_data.toarray()

    feature_names = preprocessor.get_feature_names_out()

    explainer = shap.TreeExplainer(model)
    explanation = explainer(transformed_data)

    values = np.asarray(explanation.values)
    base_values = np.asarray(explanation.base_values)

    # Binary classifier: take class 1 (fraud/AML) explanations.
    if values.ndim == 3:
        class_index = list(model.classes_).index(1)
        values = values[:, :, class_index]

    if base_values.ndim == 2:
        class_index = list(model.classes_).index(1)
        base_values = base_values[:, class_index]

    contributions = values[0]

    ranked = sorted(
        [
            {
                "feature": str(name),
                "impact": round(float(value), 6),
                "direction": "increases_risk" if value > 0 else "reduces_risk",
            }
            for name, value in zip(feature_names, contributions)
        ],
        key=lambda item: abs(item["impact"]),
        reverse=True,
    )

    return {
        "base_value": round(float(np.ravel(base_values)[0]), 6),
        "contributions": ranked,
        "top_factors": ranked[:5],
        "method": "SHAP TreeExplainer",
        "model_name": bundle.get("model_name", "unknown"),
        "model_version": bundle.get("model_version", "unknown"),
    }