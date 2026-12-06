
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

script = (
    ROOT / "ai-service"
    / "scripts" / "train_models.py"
)

subprocess.run(
    [sys.executable, str(script)],
    cwd=ROOT / "ai-service",
    check=True
)
