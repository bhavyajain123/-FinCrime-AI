
db = db.getSiblingDB("financial_crime");

db.createCollection("transactions");
db.createCollection("customers");
db.createCollection("accounts");
db.createCollection("alerts");
db.createCollection("model_predictions");

print("Financial crime database initialized");
