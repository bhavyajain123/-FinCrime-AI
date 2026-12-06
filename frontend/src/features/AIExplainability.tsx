
import { Fragment, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  AlertTriangle,
  BrainCircuit,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
  ChevronDown,
  ChevronUp,
  Eye,
  Printer,
} from "lucide-react";

import PageHeader from "../components/ui/PageHeader";
import Panel from "../components/ui/Panel";
import Badge from "../components/ui/Badge";
import Button from "../components/ui/Button";

import {
  transactionService,
  type TransactionRow,
  type ShapContribution,
  type ShapExplanation,
} from "../services/transactionService";
import { money, dateTime } from "../utils/format";

import "./ai-explainability.css";

type Analysis = NonNullable<TransactionRow["aiAnalysis"]>;

const percent = (value?: number) =>
  value === undefined ? "—" : `${(value * 100).toFixed(1)}%`;

function Metric({
  label,
  value,
  detail,
  icon: Icon,
}: {
  label: string;
  value: string;
  detail: string;
  icon: typeof Activity;
}) {
  return (
    <div className="explain-metric">
      <div className="explain-metric-top">
        <span>{label}</span>
        <Icon size={19} />
      </div>
      <strong>{value}</strong>
      <small>{detail}</small>
    </div>
  );
}

function ProbabilityBar({
  label,
  value,
}: {
  label: string;
  value?: number;
}) {
  const width =
    value === undefined
      ? 0
      : Math.max(0, Math.min(100, value * 100));

  return (
    <div className="explain-probability">
      <div>
        <span>{label}</span>
        <strong>{percent(value)}</strong>
      </div>
      <div className="explain-track">
        <div style={{ width: `${width}%` }} />
      </div>
    </div>
  );
}

function FactorList({
  title,
  factors,
  positive,
}: {
  title: string;
  factors: ShapContribution[];
  positive: boolean;
}) {
  const maxImpact = Math.max(
    ...factors.map((factor) => Math.abs(factor.impact)),
    0.000001
  );

  return (
    <Panel title={title}>
      {factors.length === 0 ? (
        <p className="explain-empty">
          No SHAP contributions available in the fetched assessments.
        </p>
      ) : (
        <div className="explain-factors">
          {factors.map((factor, index) => (
            <div
              className="explain-factor"
              key={`${factor.feature}-${index}`}
            >
              <div className="explain-factor-label">
                <span>{factor.feature}</span>
                <strong>{factor.impact.toFixed(4)}</strong>
              </div>
              <div className="explain-track">
                <div
                  className={positive ? "factor-up" : "factor-down"}
                  style={{
                    width: `${Math.abs(factor.impact) / maxImpact * 100}%`,
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </Panel>
  );
}

function ShapDetail({
  title,
  explanation,
}: {
  title: string;
  explanation?: ShapExplanation;
}) {
  if (!explanation) {
    return (
      <div className="shap-detail">
        <h4>{title}</h4>
        <p className="explain-empty">
          No SHAP explanation is available for this model.
        </p>
      </div>
    );
  }

  const factors = (
    explanation.top_factors?.length
      ? explanation.top_factors
      : explanation.contributions ?? []
  )
    .slice()
    .sort((a, b) => Math.abs(b.impact) - Math.abs(a.impact))
    .slice(0, 8);

  return (
    <div className="shap-detail">
      <div className="shap-detail-heading">
        <h4>{title}</h4>
        <Badge value={explanation.method || "SHAP"} />
      </div>

      <div className="shap-model-info">
        <div>
          <span>Model</span>
          <strong>{explanation.model_name || "Not available"}</strong>
        </div>
        <div>
          <span>Version</span>
          <strong>{explanation.model_version || "Not available"}</strong>
        </div>
        <div>
          <span>Base value</span>
          <strong>
            {typeof explanation.base_value === "number"
              ? explanation.base_value.toFixed(4)
              : "—"}
          </strong>
        </div>
      </div>

      <h5>Feature contributions</h5>

      {factors.length === 0 ? (
        <p className="explain-empty">No feature contributions returned.</p>
      ) : (
        <div className="shap-factor-list">
          {factors.map((factor, index) => {
            const increasesRisk =
              factor.direction === "increases_risk";

            const maxImpact = Math.max(
              ...factors.map((item) => Math.abs(item.impact)),
              0.000001
            );

            return (
              <div
                className="shap-factor"
                key={`${factor.feature}-${index}`}
              >
                <div className="shap-factor-top">
                  <span>{factor.feature}</span>
                  <strong>
                    {factor.impact > 0 ? "+" : ""}
                    {factor.impact.toFixed(4)}
                  </strong>
                </div>

                <div className="explain-track">
                  <div
                    className={
                      increasesRisk ? "factor-up" : "factor-down"
                    }
                    style={{
                      width: `${
                        Math.abs(factor.impact) / maxImpact * 100
                      }%`,
                    }}
                  />
                </div>

                <small
                  className={
                    increasesRisk
                      ? "shap-direction-up"
                      : "shap-direction-down"
                  }
                >
                  {increasesRisk
                    ? "Increases risk"
                    : "Reduces risk"}
                </small>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function getContributions(explanation?: ShapExplanation): ShapContribution[] {
  if (!explanation) return [];

  return explanation.contributions?.length
    ? explanation.contributions
    : explanation.top_factors ?? [];
}

function GlobalImportance({
  title,
  explanations,
}: {
  title: string;
  explanations: Array<ShapExplanation | undefined>;
}) {
  const totals = new Map<string, { total: number; count: number }>();

  explanations.forEach((explanation) => {
    getContributions(explanation).forEach((factor) => {
      const current = totals.get(factor.feature) ?? {
        total: 0,
        count: 0,
      };

      current.total += Math.abs(factor.impact);
      current.count += 1;
      totals.set(factor.feature, current);
    });
  });

  const features = [...totals.entries()]
    .map(([feature, value]) => ({
      feature,
      average: value.total / value.count,
      count: value.count,
    }))
    .sort((a, b) => b.average - a.average)
    .slice(0, 8);

  const max = Math.max(...features.map((item) => item.average), 0.000001);

  return (
    <Panel title={title} subtitle="Mean absolute SHAP impact across fetched explanations">
      {features.length === 0 ? (
        <p className="explain-empty">No feature contributions available.</p>
      ) : (
        <div className="advanced-importance">
          {features.map((item) => (
            <div className="advanced-importance-item" key={item.feature}>
              <div className="explain-factor-label">
                <span>{item.feature}</span>
                <strong>{item.average.toFixed(4)}</strong>
              </div>
              <div className="explain-track">
                <div style={{ width: `${(item.average / max) * 100}%` }} />
              </div>
              <small>{item.count} contribution records</small>
            </div>
          ))}
        </div>
      )}
    </Panel>
  );
}

function ProbabilityComparison({
  transactions,
}: {
  transactions: TransactionRow[];
}) {
  const rows = transactions.filter(
    (transaction) =>
      transaction.aiAnalysis?.fraudProbability !== undefined ||
      transaction.aiAnalysis?.amlProbability !== undefined
  );

  return (
    <Panel
      title="Fraud vs AML probability comparison"
      subtitle="Model probabilities for each transaction in the current filter"
    >
      {rows.length === 0 ? (
        <p className="explain-empty">No probability predictions available.</p>
      ) : (
        <div className="advanced-comparison">
          {rows.map((transaction) => {
            const fraud = transaction.aiAnalysis?.fraudProbability;
            const aml = transaction.aiAnalysis?.amlProbability;

            return (
              <div className="advanced-comparison-row" key={transaction.id}>
                <strong>{transaction.id}</strong>

                <div className="advanced-comparison-values">
                  <div>
                    <span>Fraud</span>
                    <div className="explain-track">
                      <div
                        className="comparison-fraud"
                        style={{
                          width: `${Math.max(0, Math.min(100, (fraud ?? 0) * 100))}%`,
                        }}
                      />
                    </div>
                    <b>{percent(fraud)}</b>
                  </div>

                  <div>
                    <span>AML</span>
                    <div className="explain-track">
                      <div
                        className="comparison-aml"
                        style={{
                          width: `${Math.max(0, Math.min(100, (aml ?? 0) * 100))}%`,
                        }}
                      />
                    </div>
                    <b>{percent(aml)}</b>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Panel>
  );
}

function ShapWaterfall({
  title,
  explanation,
}: {
  title: string;
  explanation?: ShapExplanation;
}) {
  const factors = getContributions(explanation)
    .slice()
    .sort((a, b) => Math.abs(b.impact) - Math.abs(a.impact))
    .slice(0, 8);

  if (!explanation || factors.length === 0) {
    return (
      <Panel title={title}>
        <p className="explain-empty">Waterfall data is unavailable.</p>
      </Panel>
    );
  }

  let running = explanation.base_value;
  const steps = factors.map((factor) => {
    const previous = running;
    running += factor.impact;

    return {
      feature: factor.feature,
      impact: factor.impact,
      previous,
      current: running,
    };
  });

  const values = [
    explanation.base_value,
    ...steps.flatMap((step) => [step.previous, step.current]),
  ];

  const min = Math.min(0, ...values);
  const max = Math.max(0, ...values);
  const span = Math.max(max - min, 0.000001);

  return (
    <Panel
      title={title}
      subtitle="Cumulative SHAP contributions on the model output scale"
    >
      <div className="waterfall-summary">
        <span>Base value: <strong>{explanation.base_value.toFixed(4)}</strong></span>
        <span>Shown cumulative value: <strong>{running.toFixed(4)}</strong></span>
      </div>

      <div className="waterfall-list">
        {steps.map((step, index) => {
          const left = ((Math.min(step.previous, step.current) - min) / span) * 100;
          const width = (Math.abs(step.impact) / span) * 100;

          return (
            <div className="waterfall-item" key={`${step.feature}-${index}`}>
              <div className="waterfall-label">
                <span>{step.feature}</span>
                <strong>{step.impact > 0 ? "+" : ""}{step.impact.toFixed(4)}</strong>
              </div>

              <div className="waterfall-track">
                <div
                  className={step.impact >= 0 ? "waterfall-positive" : "waterfall-negative"}
                  style={{ left: `${left}%`, width: `${width}%` }}
                />
              </div>

              <small>
                {step.previous.toFixed(4)} → {step.current.toFixed(4)}
              </small>
            </div>
          );
        })}
      </div>

      <p className="explain-note">
        This is the cumulative sum of the displayed contributions only.
        It is not necessarily the final model prediction.
      </p>
    </Panel>
  );
}

export default function AIExplainability() {
  const [range, setRange] = useState("30");
  const [risk, setRisk] = useState("All");
  const [selectedTransaction, setSelectedTransaction] =
  useState<string | null>(null);

  const query = useQuery({
    queryKey: ["ai-explainability"],
    queryFn: transactionService.list,
    staleTime: 15000,
    refetchInterval: 30000,
    retry: 1,
  });

  const transactions = query.data ?? [];

  const filtered = useMemo(() => {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - Number(range));

    return transactions.filter((transaction) => {
      const date = new Date(transaction.date);
      const matchesDate =
        !Number.isNaN(date.getTime()) && date >= cutoff;

      const matchesRisk =
        risk === "All" || transaction.risk === risk;

      return matchesDate && matchesRisk;
    });
  }, [transactions, range, risk]);

  const analyzed = filtered.filter(
    (transaction) =>
      transaction.aiAnalysis?.fraudProbability !== undefined ||
      transaction.aiAnalysis?.amlProbability !== undefined ||
      transaction.aiAnalysis?.isAnomaly !== undefined
  );

  const highRisk = filtered.filter(
    (transaction) =>
      transaction.risk === "High" ||
      transaction.risk === "Critical"
  );

  const fraudValues = analyzed
    .map((transaction) => transaction.aiAnalysis?.fraudProbability)
    .filter((value): value is number => value !== undefined);

  const amlValues = analyzed
    .map((transaction) => transaction.aiAnalysis?.amlProbability)
    .filter((value): value is number => value !== undefined);

  const average = (values: number[]) =>
    values.length
      ? values.reduce((sum, value) => sum + value, 0) / values.length
      : undefined;

  const anomalies = analyzed.filter(
    (transaction) => transaction.aiAnalysis?.isAnomaly === true
  );

  const fraudExplanations = analyzed.map(
  (transaction) => transaction.aiAnalysis?.fraudExplanation
);

const amlExplanations = analyzed.map(
  (transaction) => transaction.aiAnalysis?.amlExplanation
);

const allContributions = [
  ...fraudExplanations,
  ...amlExplanations,
].flatMap(getContributions);

const increasingCount = allContributions.filter(
  (factor) => factor.direction === "increases_risk"
).length;

const decreasingCount = allContributions.filter(
  (factor) => factor.direction === "reduces_risk"
).length;
  if (query.isLoading) {
    return (
      <>
        <PageHeader
          title="AI Explainability"
          subtitle="Loading model predictions and SHAP explanations."
        />
        <Panel title="Loading AI analysis">
          <p>Fetching transaction assessments...</p>
        </Panel>
      </>
    );
  }

  if (query.isError) {
    return (
      <>
        <PageHeader
          title="AI Explainability"
          subtitle="Unable to load AI analysis data."
        />
        <Panel title="AI analysis unavailable">
          <p>Check your backend connection and access permissions.</p>
          <Button onClick={() => query.refetch()}>Retry</Button>
        </Panel>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="AI Explainability"
        subtitle="Understand fraud predictions, AML signals, anomalies and model decisions."
        action={
          <Button onClick={() => query.refetch()}>
            Refresh analysis
          </Button>
        }
      />

      <div className="explain-filters">
        <label>
          Date range
          <select value={range} onChange={(event) => setRange(event.target.value)}>
            <option value="7">Last 7 days</option>
            <option value="30">Last 30 days</option>
            <option value="90">Last 90 days</option>
            <option value="365">Last 12 months</option>
          </select>
        </label>

        <label>
          Risk level
          <select value={risk} onChange={(event) => setRisk(event.target.value)}>
            <option value="All">All risks</option>
            <option value="Critical">Critical</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
            <option value="Pending">Pending</option>
          </select>
        </label>
      </div>

      <div className="explain-coverage">
        <BrainCircuit size={18} />
        Showing {filtered.length} matching transactions from the latest{" "}
        {transactions.length} fetched records. Metrics are limited to this
        fetched dataset.
      </div>

      <div className="explain-metrics">
        <Metric
          label="AI analysed"
          value={String(analyzed.length)}
          detail={`${filtered.length} transactions in current filter`}
          icon={BrainCircuit}
        />
        <Metric
          label="High-risk transactions"
          value={String(highRisk.length)}
          detail="High and critical rules assessments"
          icon={AlertTriangle}
        />
        <Metric
          label="Average fraud probability"
          value={percent(average(fraudValues))}
          detail={`${fraudValues.length} available predictions`}
          icon={ShieldCheck}
        />
        <Metric
          label="Anomalies detected"
          value={String(anomalies.length)}
          detail="Transactions flagged by anomaly model"
          icon={Activity}
        />
      </div>

      <div className="explain-grid">
        <Panel title="Fraud probability">
          <ProbabilityBar
            label="Average fraud probability"
            value={average(fraudValues)}
          />
          <p className="explain-note">
            Based on {fraudValues.length} available fraud predictions.
          </p>
        </Panel>

        <Panel title="AML probability">
          <ProbabilityBar
            label="Average AML probability"
            value={average(amlValues)}
          />
          <p className="explain-note">
            Based on {amlValues.length} available AML predictions.
          </p>
        </Panel>
      </div>

    <div className="explain-grid">
  <GlobalImportance
    title="Fraud model — global feature importance"
    explanations={fraudExplanations}
  />

  <GlobalImportance
    title="AML model — global feature importance"
    explanations={amlExplanations}
  />
</div>

<ProbabilityComparison transactions={analyzed} />
      <Panel
        title="Transaction-wise AI explanations"
        subtitle={`${analyzed.length} transactions with at least one AI prediction`}
      >
<div className="explain-table-wrap">
  <table className="explain-table">
    <thead>
      <tr>
        <th>Transaction</th>
        <th>Customer</th>
        <th>Amount</th>
        <th>Fraud</th>
        <th>AML</th>
        <th>Anomaly</th>
        <th>Rules risk</th>
        <th>AI details</th>
      </tr>
    </thead>

    <tbody>
      {analyzed.map((transaction) => {
        const analysis = transaction.aiAnalysis as Analysis | undefined;
        const expanded = selectedTransaction === transaction.id;

        return (
          <Fragment key={transaction.id}>
            <tr>
              <td>{transaction.id}</td>
              <td>{transaction.customer}</td>
              <td>{money(transaction.amount)}</td>
              <td>{percent(analysis?.fraudProbability)}</td>
              <td>{percent(analysis?.amlProbability)}</td>

              <td>
                {analysis?.isAnomaly === undefined
                  ? "—"
                  : analysis.isAnomaly
                    ? <Badge value="Detected" />
                    : "Normal"}
              </td>

              <td>
                <Badge value={transaction.risk} />
              </td>

              <td>
                <button
                  type="button"
                  className="shap-expand-button"
                  onClick={() =>
                    setSelectedTransaction(
                      expanded ? null : transaction.id
                    )
                  }
                  aria-expanded={expanded}
                >
                  <Eye size={14} />
                  {expanded ? "Close" : "Explain"}
                  {expanded
                    ? <ChevronUp size={14} />
                    : <ChevronDown size={14} />}
                </button>
              </td>
            </tr>

            {expanded && (
              <tr className="shap-expanded-row">
                <td colSpan={8}>
                  <div className="shap-expanded-content">
                    <div className="shap-transaction-heading">
                      <div>
                        <h3>AI decision explanation</h3>
                        <p>{transaction.id}</p>
                      </div>

                      <Badge value={analysis?.status ?? "unavailable"} />
                    </div>

                    <div className="shap-model-grid">
                      <ShapDetail
                        title="Fraud model explanation"
                        explanation={analysis?.fraudExplanation}
                      />

                      <ShapDetail
                        title="AML model explanation"
                        explanation={analysis?.amlExplanation}
                      />
                    </div>

                    <div className="shap-analysis-footer">
                      <span>
                        Analysis time:{" "}
                        {analysis?.analyzedAt
                          ? dateTime(analysis.analyzedAt)
                          : "Not available"}
                      </span>

                      <span>
                        Anomaly score:{" "}
                        {analysis?.anomalyScore !== undefined
                          ? analysis.anomalyScore.toFixed(4)
                          : "Not available"}
                      </span>
                    </div>
                    <div className="shap-waterfall-grid">
  <ShapWaterfall
    title="Fraud SHAP waterfall"
    explanation={analysis?.fraudExplanation}
  />

  <ShapWaterfall
    title="AML SHAP waterfall"
    explanation={analysis?.amlExplanation}
  />
</div>

<div className="shap-report-actions">
  <button
    type="button"
    className="shap-expand-button"
    onClick={() => window.print()}
  >
    <Printer size={14} />
    Print / Save as PDF
  </button>
</div>


<div className="shap-print-report">
  <h1>FinCrime-AI</h1>
  <h2>Transaction Investigation Report</h2>

  <p><strong>Report ID:</strong> FIN-{transaction.id}</p>
  <p>
    <strong>Generated:</strong>{" "}
    {analysis?.analyzedAt
      ? dateTime(analysis.analyzedAt)
      : dateTime(new Date().toISOString())}
  </p>

  <h2>1. Transaction Summary</h2>
  <p><strong>Transaction ID:</strong> {transaction.id}</p>
  <p><strong>Customer:</strong> {transaction.customer}</p>
  <p><strong>Amount:</strong> {money(transaction.amount)}</p>
  <p><strong>Rules-based risk:</strong> {transaction.risk}</p>

  <h2>2. AI Risk Assessment</h2>
  <p>
    <strong>Fraud probability:</strong>{" "}
    {percent(analysis?.fraudProbability)}
  </p>
  <p>
    <strong>AML probability:</strong>{" "}
    {percent(analysis?.amlProbability)}
  </p>
  <p>
    <strong>Anomaly score:</strong>{" "}
    {analysis?.anomalyScore !== undefined
      ? analysis.anomalyScore.toFixed(4)
      : "Not available"}
  </p>
  <p>
    <strong>Anomaly detected:</strong>{" "}
    {analysis?.isAnomaly === undefined
      ? "Not available"
      : analysis.isAnomaly ? "Yes" : "No"}
  </p>

  <h2>3. Fraud Model Explanation</h2>
  <ShapDetail
    title="Fraud model details and feature contributions"
    explanation={analysis?.fraudExplanation}
  />

  <h2>4. AML Model Explanation</h2>
  <ShapDetail
    title="AML model details and feature contributions"
    explanation={analysis?.amlExplanation}
  />

  <h2>5. SHAP Waterfall Analysis</h2>
  <div className="shap-waterfall-grid">
    <ShapWaterfall
      title="Fraud SHAP waterfall"
      explanation={analysis?.fraudExplanation}
    />
    <ShapWaterfall
      title="AML SHAP waterfall"
      explanation={analysis?.amlExplanation}
    />
  </div>

  <h2>6. Investigation Notes</h2>
  <p>
    This report presents the available model predictions and
    SHAP feature contributions for the selected transaction.
    Model outputs are decision-support signals and should be
    reviewed alongside other investigation evidence.
  </p>

  <p>
    <strong>Report status:</strong>{" "}
    {analysis?.status ?? "Not available"}
  </p>
</div>

                  </div>
                </td>
              </tr>
            )}
          </Fragment>
        );
      })}
    </tbody>
  </table>
</div>

        {analyzed.length === 0 && (
          <p className="explain-empty">
            No AI predictions are available for the selected filters.
          </p>
        )}
      </Panel>

      <Panel title="Model and anomaly summary">
        <div className="explain-model-summary">
          <div>
            <TrendingUp size={18} />
            <span>Risk-increasing SHAP factors</span>
            <strong>{increasingCount}</strong>
          </div>
          <div>
            <TrendingDown size={18} />
            <span>Risk-reducing SHAP factors</span>
           <strong>{decreasingCount}</strong>
          </div>
          <div>
            <Activity size={18} />
            <span>Anomaly score available</span>
            <strong>
              {analyzed.filter(
                (transaction) =>
                  transaction.aiAnalysis?.anomalyScore !== undefined
              ).length}
            </strong>
          </div>
        </div>

        <p className="explain-note">
          SHAP values describe each model's feature contribution. An anomaly
          flag is a separate model signal and does not, by itself, establish
          fraud.
        </p>
      </Panel>
    </>
  );
}
