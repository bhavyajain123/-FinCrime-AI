import { api } from "./api";

export interface DetectionRule {
  code: string;
  name: string;
  category: string;
  condition: string;
  description: string;
  points: number;
  status: "active";
}

export const ruleService = {
  list: async (): Promise<DetectionRule[]> => {
    const response = await api.get("/fraud/rules");
    return response.data.data;
  },
};