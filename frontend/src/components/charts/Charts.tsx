
import {
  ResponsiveContainer,
  LineChart,
  Line,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";

import type {
  DashboardTrend,
} from "../../services/dashboardService";

interface ActivityChartProps {
  data: DashboardTrend[];
}

interface RiskChartProps {
  data: {
    low: number;
    medium: number;
    high: number;
    critical: number;
  };
}

const riskColors: Record<string, string> = {
  Low: "#39c69a",
  Medium: "#65a9ff",
  High: "#f3b65f",
  Critical: "#f07183",
};

export function ActivityChart({ data }: ActivityChartProps) {
  const chartData = data.map((item) => ({
    ...item,
    monthLabel: new Date(
      `${item.month}-01T00:00:00Z`
    ).toLocaleDateString("en-IN", {
      month: "short",
      year: "2-digit",
      timeZone: "UTC",
    }),
  }));

  return (
    <ResponsiveContainer width="100%" height={240}>
      <LineChart data={chartData}>
        <CartesianGrid stroke="#26364b" strokeDasharray="3 3" />

        <XAxis dataKey="monthLabel" stroke="#8b9bb0" />
        <YAxis stroke="#8b9bb0" />

        <Tooltip />

        <Line
          type="monotone"
          dataKey="transactionCount"
          name="Transactions"
          stroke="#65a9ff"
          strokeWidth={2}
        />

        <Line
          type="monotone"
          dataKey="highRiskCount"
          name="High-risk assessments"
          stroke="#f3b65f"
          strokeWidth={2}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}

export function RiskChart({ data }: RiskChartProps) {
  const chartData = [
    { name: "Low", value: data.low },
    { name: "Medium", value: data.medium },
    { name: "High", value: data.high },
    { name: "Critical", value: data.critical },
  ];

  return (
    <ResponsiveContainer width="100%" height={240}>
      <PieChart>
        <Pie
          data={chartData}
          dataKey="value"
          nameKey="name"
          innerRadius={55}
          outerRadius={82}
        >
          {chartData.map((item) => (
            <Cell
              key={item.name}
              fill={riskColors[item.name]}
            />
          ))}
        </Pie>

        <Tooltip />
        <Legend />
      </PieChart>
    </ResponsiveContainer>
  );
}
