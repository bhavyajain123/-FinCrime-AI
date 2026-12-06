

set -e

BROKER="${KAFKA_BROKER:-kafka:29092}"

TOPICS=(
  "transactions"
  "fraud-results"
  "alerts"
  "dead-letter"
)

for TOPIC in "${TOPICS[@]}"; do
  kafka-topics \
    --bootstrap-server "$BROKER" \
    --create \
    --if-not-exists \
    --topic "$TOPIC" \
    --partitions 3 \
    --replication-factor 1
done

echo "Kafka topics initialized"
