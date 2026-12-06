

set -e

echo "Setting up Financial Crime Detection System"

echo "Setting up AI Service..."

cd ai-service

python -m venv .venv

source .venv/bin/activate

pip install --upgrade pip
pip install -r requirements.txt

cd ..

echo "Setting up Streaming..."

cd streaming
npm install

cd ..

echo "Setting up Rule Engine..."

cd rule-engine
npm install

cd ..

echo "Setup completed!"
