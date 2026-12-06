from pathlib import Path

def ensure_directory(path:str | Path):
    path=Path(path)
    path.mkdir(parents=True, exist_ok=True)

    return path


def get_model_path(
        base_dir:str|Path,
        model_name:str
):

    return Path(base_dir)/model_name