import Customer from "../customers/Customer.model.js";
import Account from "../accounts/Account.model.js";
import Transaction from "../transactions/Transaction.model.js";
import FraudAssessment from "../fraud/FraudAssessment.model.js";
import AMLReview from "../aml/AMLReview.model.js";

type EntityType =
  | "customer"
  | "account"
  | "transaction"
  | "fraud_assessment"
  | "aml_review";
interface GraphNode {id: string;type: EntityType;label: string;properties: Record<string, unknown>;}

interface GraphEdge {
  id: string;
  source: string;
  target: string;
  relationship: string;
}

interface GraphResult {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

type GraphDocument = Record<string, any> & {
  _id: { toString(): string };
};

function createNode(type: EntityType, document: GraphDocument): GraphNode {
  let label: string = type;

  switch (type) {

    case "customer":
      label = document.fullName || "Customer";
      break;

    case "account":
      label = document.accountNumber || "Account";
      break;

    case "transaction":
      label = document.transactionReference || "Transaction";
      break;

    case "fraud_assessment":
      label = `Fraud Assessment - ${document.riskLevel || "Unknown"}`;
      break;
      
    case "aml_review":
  label = document.reviewNumber || "AML Review";
  break;
      
      
  }
  

  return {
    id: document._id.toString(),
    type,
    label,
    properties: {
      status: document.status,
      riskLevel: document.riskLevel,
      riskScore: document.riskScore,
      createdAt: document.createdAt,
    },
  };
}

export const getEntityGraph = async (
  entityType: EntityType,
  entityId: string,
  depth = 2
): Promise<GraphResult> => {
  const nodes = new Map<string, GraphNode>();
  const edges = new Map<string, GraphEdge>();

  const addNode = (type: EntityType, document: GraphDocument) => {
    const node = createNode(type, document);
    nodes.set(node.id, node);
    return node.id;
  };

  const addEdge = (
    source: string,
    target: string,
    relationship: string
  ) => {
    if (source === target) return;

    const id = `${source}-${relationship}-${target}`;

    edges.set(id, {
      id,
      source,
      target,
      relationship,
    });
  };

  let startingDocument: GraphDocument | null = null;

  switch (entityType) {
    case "customer":
      startingDocument = await Customer.findById(entityId).lean() as GraphDocument | null;
      break;

    case "account":
      startingDocument = await Account.findById(entityId).lean() as GraphDocument | null;
      break;

    case "transaction":
      startingDocument = await Transaction.findById(entityId).lean() as GraphDocument | null;
      break;

    case "fraud_assessment":
      startingDocument = await FraudAssessment.findById(entityId).lean() as GraphDocument | null;
      break;
      case "aml_review":
  startingDocument = await AMLReview.findById(entityId).lean() as GraphDocument | null;
  break;
  }

  if (!startingDocument) {
    return { nodes: [], edges: [] };
  }

  const startId = addNode(entityType, startingDocument);

  let currentLevel: {
    type: EntityType;
    document: GraphDocument;
  }[] = [{ type: entityType, document: startingDocument }];

  const visited = new Set<string>([`${entityType}:${startId}`]);

  for (let level = 0; level < depth; level++) {
    const nextLevel: typeof currentLevel = [];

    for (const current of currentLevel) {
      const document = current.document;
      const currentId = document._id.toString();

      const addRelated = (
        type: EntityType,
        relatedDocument: GraphDocument | null,
        relationship: string
      ) => {
        if (!relatedDocument) return;

        const relatedId = addNode(type, relatedDocument);

        addEdge(currentId, relatedId, relationship);

        const visitKey = `${type}:${relatedId}`;

        if (!visited.has(visitKey)) {
          visited.add(visitKey);
          nextLevel.push({
            type,
            document: relatedDocument,
          });
        }
      };

      if (current.type === "customer") {
        const amlReviews = await AMLReview.find({
  customer: document._id,
}).lean() as GraphDocument[];

for (const review of amlReviews) {
  addRelated("aml_review", review, "HAS_AML_REVIEW");
}
        const accounts = await Account.find({
          customer: document._id,
        }).lean() as GraphDocument[];

        for (const account of accounts) {
          addRelated("account", account, "OWNS");
        }
      }

      if (current.type === "account") {
        const amlReviews = await AMLReview.find({
  account: document._id,
}).lean() as GraphDocument[];

for (const review of amlReviews) {
  addRelated("aml_review", review, "HAS_AML_REVIEW");
}
        if (document.customer) {
          const customer = await Customer.findById(
            document.customer
          ).lean() as GraphDocument | null;

          addRelated("customer", customer, "BELONGS_TO");
        }

        const transactions = await Transaction.find({
          $or: [
            { sourceAccount: document._id },
            { destinationAccount: document._id },
          ],
        }).lean() as GraphDocument[];

        for (const transaction of transactions) {
          const relationship =
            String(transaction.sourceAccount) === currentId
              ? "SENT"
              : "RECEIVED";

          addRelated("transaction", transaction, relationship);
        }
      }

      if (current.type === "transaction") {
        const amlReviews = await AMLReview.find({
  transactions: document._id,
}).lean() as GraphDocument[];

for (const review of amlReviews) {
  addRelated("aml_review", review, "FLAGGED_IN_AML_REVIEW");
}
        const accountIds = [
          document.sourceAccount,
          document.destinationAccount,
        ].filter(Boolean);

        const accounts = await Account.find({
          _id: { $in: accountIds },
        }).lean() as GraphDocument[];

        for (const account of accounts) {
          const relationship =
            String(account._id) === String(document.sourceAccount)
              ? "SOURCE_ACCOUNT"
              : "DESTINATION_ACCOUNT";

          addRelated("account", account, relationship);
        }

        const assessment = await FraudAssessment.findOne({
          transaction: document._id,
        }).lean() as GraphDocument | null;

        addRelated("fraud_assessment", assessment, "HAS_FRAUD_ASSESSMENT");
      }

      if (current.type === "fraud_assessment") {
        const transaction = await Transaction.findById(
          document.transaction
        ).lean() as GraphDocument | null;

        addRelated("transaction", transaction, "ASSESSES");
      }
      if (current.type === "aml_review") {

  const customer = await Customer.findById(
    document.customer
  ).lean() as GraphDocument | null;

  addRelated("customer", customer, "REVIEWS_CUSTOMER");

  
  if (document.account) {
    const account = await Account.findById(
      document.account
    ).lean() as GraphDocument | null;

    addRelated("account", account, "REVIEWS_ACCOUNT");
  }

  
  const transactions = await Transaction.find({
    _id: { $in: document.transactions || [] },
  }).lean() as GraphDocument[];

  for (const transaction of transactions) {
    addRelated(
      "transaction",
      transaction,
      "INCLUDES_TRANSACTION"
    );
  }
}
    }

    currentLevel = nextLevel;

    if (currentLevel.length === 0) break;
  }

  return {
    nodes: Array.from(nodes.values()),
    edges: Array.from(edges.values()),
  };
};