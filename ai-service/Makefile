
.PHONY: setup test train ai graph infra

setup:
	bash scripts/setup.sh

test:
	bash scripts/run-tests.sh

train:
	python scripts/train-models.py

ai:
	cd ai-service && uvicorn app.main:app --reload --port 8001

graph:
	cd graph-engine && uvicorn graph_api:app --reload --port 8002

infra:
	docker compose -f infrastructure/docker/docker-compose.yml up -d

infra-down:
	docker compose -f infrastructure/docker/docker-compose.yml down
