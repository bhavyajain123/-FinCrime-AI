def get_feature_importance(model,feature_names):
    classifier=modelif hasattr(model,"named_steps"):
    classifier=model.named_steps.get(
        "classifier",model
    )

    if not hasattr(classifier,"feature_importances_"):
        return {}

    importances=classifier.feature_importances_
    return{
        name:float(value)
        for name, value in zip(
            feature_names,importances
        )
    }