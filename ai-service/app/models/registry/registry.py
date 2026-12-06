from pathlib import Path
import joblib

from app.models.registry.versioning import(
    generate_model_version
)
 BASE_DIR=Path(__file__).resolve().parents[3]
REGISTRY_DIR=BASE_DIR/"atrifacts"/"registry"

def register_model(
  model,
  model_name:str
):
 version=generate_model_version()
 model_dir=REGISTRY_DIR/model_namemodel_dir.mkdir(
  parents=True, exist_ok=True
 )

 model_path=model_dir/f"{version}.joblib"
 joblib.dump(model,model_path)

 return{
  "model_name":model_name,
  "version":version,
  "path":str(model_path)
 }