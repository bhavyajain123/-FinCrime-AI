
import { useQuery } from "@tanstack/react-query";
import axios from "axios";

import {
  Activity,
  AlertTriangle,
  IndianRupee,
  BriefcaseBusiness,
} from "lucide-react";

import PageHeader from "../components/ui/PageHeader";
import Panel from "../components/ui/Panel";
import Badge from "../components/ui/Badge";

import {
  ActivityChart,
  RiskChart,
} from "../components/charts/Charts";

import { dashboardService } from "../services/dashboardService";
import { useAppStore } from "../store/useAppStore";
import { money } from "../utils/format";


export default function Dashboard() {
  const user = useAppStore((state) => state.user);

  const isInvestigator = user?.role === "Investigator";

  const summaryQuery = useQuery({
    queryKey: ["dashboard", "summary"],
    queryFn: dashboardService.summary,
    enabled: !isInvestigator,
    refetchInterval: 30000,
    retry: 1,
  });

  const trendsQuery = useQuery({
    queryKey: ["dashboard", "trends", 6],
    queryFn: () => dashboardService.trends(6),
    enabled: !isInvestigator,
    refetchInterval: 30000,
    retry: 1,
  });

  if (isInvestigator) {
    return (
      <>
        <PageHeader
          title="Financial crime overview"
          subtitle="Your current role does not have access to organization-wide analytics."
        />
        <Panel title="Dashboard access restricted">
          <p>
            Organization analytics are currently available to Admin
            and Analyst accounts.
          </p>
        </Panel>
      </>
    );
  }

  if (summaryQuery.isLoading) {
    return (
      <>
        <PageHeader
          title="Financial crime overview"
          subtitle="Loading live financial crime statistics..."
        />
        <Panel title="Loading dashboard">
          <p>Fetching analytics from FinCrime-AI backend...</p>
        </Panel>
      </>
    );
  }

  if (summaryQuery.isError || !summaryQuery.data) {
    const status = axios.isAxiosError(summaryQuery.error)
      ? summaryQuery.error.response?.status
      : undefined;

    return (
      <>
        <PageHeader
          title="Financial crime overview"
          subtitle="Unable to load live dashboard statistics."
        />

        <Panel title="Dashboard unavailable">
          <p>
            {status === 401
              ? "Your session has expired. Please sign in again."
              : status === 403
                ? "Your account is not permitted to access dashboard analytics."
                : "Backend analytics could not be reached. Check the API server and try again."}
          </p>

          <button
            className="primary"
            onClick={() => summaryQuery.refetch()}
          >
            Retry
          </button>
        </Panel>
      </>
    );
  }

  const summary = summaryQuery.data;
  const trends = trendsQuery.data ?? [];

  const stats = [
    {
      label: "Transactions monitored",
      value: summary.transactions.total.toLocaleString("en-IN"),
      helper: "Recorded transactions",
      Icon: Activity,
    },
    {
      label: "Transaction volume",
      value: money(summary.transactions.volume),
      helper: "Total recorded volume",
      Icon: IndianRupee,
    },
    {
      label: "High-risk assessments",
      value: summary.fraud.highRiskCount.toLocaleString("en-IN"),
      helper: `${summary.fraud.highRiskRate}% of assessments`,
      Icon: AlertTriangle,
    },
    {
      label: "Active cases",
      value: summary.cases.active.toLocaleString("en-IN"),
      helper: `${summary.cases.unassigned} unassigned`,
      Icon: BriefcaseBusiness,
    },
  ];

  const riskLabels = {
    low: "Low",
    medium: "Medium",
    high: "High",
    critical: "Critical",
  } as const;

  return (
    <>
      <PageHeader
        title="Financial crime overview"
        subtitle="Live statistics from your FinCrime-AI backend."
      />

      <div className="stats">
        {stats.map(({ label, value, helper, Icon }) => (
          <div className="stat" key={label}>
            <Icon />
            <small>{label}</small>
            <b>{value}</b>
            <span>{helper}</span>
          </div>
        ))}
      </div>

      <div className="charts">
        <Panel
          title="Monthly transaction activity"
          subtitle="Actual transaction and high-risk assessment counts"
        >
          {trendsQuery.isLoading ? (
            <p>Loading monthly trends...</p>
          ) : trendsQuery.isError ? (
            <p>Monthly trends are currently unavailable.</p>
          ) : (
            <ActivityChart data={trends} />
          )}
        </Panel>

        <Panel
          title="Fraud risk distribution"
          subtitle="Actual stored fraud assessments"
        >
          <RiskChart data={summary.fraud.byRisk} />
        </Panel>
      </div>

      <Panel
        title="Recent high-risk assessments"
        subtitle="Latest high and critical risk transactions"
      >
        <div className="rows">
          {summary.recentHighRisk.length === 0 ? (
            <p>No high-risk assessments found.</p>
          ) : (
            summary.recentHighRisk.map((item) => (
              <div className="row" key={item._id}>
                <div>
                  <b>{item.transactionReference}</b>
                  <small>
                    {item.recommendation} ·{" "}
                    {new Date(item.assessedAt).toLocaleString("en-IN")}
                  </small>
                </div>

                <Badge value={riskLabels[item.riskLevel]} />

                <strong>{item.riskScore}/100</strong>
              </div>
            ))
          )}
        </div>
      </Panel>

      <Panel
        title="Transaction breakdown"
        subtitle="Recorded transaction types"
      >
        <div className="rows">
          {Object.entries(summary.transactions.byType).map(
            ([type, count]) => (
              <div className="row" key={type}>
                <b>{type.charAt(0).toUpperCase() + type.slice(1)}</b>
                <strong>{count}</strong>
              </div>
            )
          )}
        </div>
      </Panel>
    </>
  );
}
