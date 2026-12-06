

An AI-powered financial crime detection and monitoring platform.


- AI Service
- Kafka Streaming
- Graph Engine
- Rule Engine
- Shared Types
- Dataset Management
- Docker Infrastructure
- Kubernetes Deployment
- Monitoring
- CI/CD



bash scripts/setup.sh


make infra


cd ai-service
source .venv/bin/activate
uvicorn app.main:app --reload --port 8001


cd graph-engine
uvicorn graph_api:app --reload --port 8002


cd streaming
npm run build

cd ../rule-engine
npm run build


See docs/README.md.


This is a development project. Detection results
require proper validation and human investigation.
