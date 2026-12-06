from datetime import datetime,timezone

def generate_model_version():
    return datetime.now(
        timezone.utc
    ).strftime("v%Y%m%d%H%M%S")