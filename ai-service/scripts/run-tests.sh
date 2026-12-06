

set -e

echo "Running AI Service tests"

cd ai-service

if [ -f ".venv/bin/activate" ]; then
    source .venv/bin/activate
fi

python -m pytest tests/ -v

cd ../streaming

npm test --if-present
npm run build

cd ../rule-engine

npm test
npm run build

echo "All test commands completed"
