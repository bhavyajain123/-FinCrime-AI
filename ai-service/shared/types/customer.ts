
export interface Customer {
  customerId: string;
  name: string;
  email?: string;
  phone?: string;
  riskCategory: "LOW" | "MEDIUM" | "HIGH";
  createdAt: string;
  isActive: boolean;
}
