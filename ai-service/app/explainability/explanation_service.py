def generate_explaination(
        feature_importance:dict,
        top_n:int=5
):
    sorted_features=sorted(
        feature_importance.items(),
        key=lambda item:item[1],
        reverse=True
    )
    top_features=sorted_features[:top_n]

    reasons{
        "explaination":(
            "Prediction was influenced by"
            "the following features."
        ),
        "contributing_features":dict(top_features),
        "reasons":reasons
    }