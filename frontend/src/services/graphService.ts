import { api } from "./api";

export type GraphEntityType =
  | "customer"
  | "account"
  | "transaction"
  | "fraud_assessment"
  | "aml_review";

export interface GraphNode {
  id: string;
  type: GraphEntityType;
  label: string;
  properties: Record<string, unknown>;
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  relationship: string;
}

export interface EntityGraph {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

export const graphService = {
  getCustomerGraph: async (
    customerId: string,
    depth: number = 2
  ): Promise<EntityGraph> => {
    const response = await api.get<{ data: EntityGraph }>(
      `/graph/customer/${customerId}`,
      { params: { depth } }
    );

    return response.data.data;
  },
};