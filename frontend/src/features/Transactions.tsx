import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import axios from "axios";

import PageHeader from "../components/ui/PageHeader";
import Panel from "../components/ui/Panel";
import Search from "../components/ui/Search";
import Table from "../components/ui/Table";
import Badge from "../components/ui/Badge";
import Button from "../components/ui/Button";

import {
  transactionService,
  type TransactionRow,
  type TransactionAIAnalysis,
  type ShapContribution,
} from "../services/transactionService";
import { money, dateTime } from "../utils/format";
import { downloadCSV } from "../utils/csv";

import "./transactions-ai.css";

const percentage = (value?: number) =>
  value === undefined ? "Not available" : `${(value * 100).toFixed(1)}%`;

const predictionLabel = (value?: number, positive = "Positive", negative = "Negative") => {
  if (value === undefined) return "Not available";
  return value === 1 ? positive : negative;
};

const statusLabel = (status?: string) => {
  if (!status) return "Not processed";
  return status.charAt(0).toUpperCase() + status.slice(1);
};

function Metric({ label, value, detail }: { label: string; value: string; detail?: string }) {
  return (
    <div className="tx-ai-metric">
      <span>{label}</span>
      <strong>{value}</strong>
      {detail && <small>{detail}</small>}
    </div>
  );
}
function ShapSection({
  title,
  explanation,
}: {
  title: string;
  explanation?: TransactionAIAnalysis["fraudExplanation"];
}) {
  if (!explanation) {
    return (
      <div className="tx-shap-section">
        <h4>{title}</h4>
        <p className="tx-shap-empty">
          SHAP explanation is not available for this model.
        </p>
      </div>
    );
  }

const factors: ShapContribution[] =
  explanation.top_factors?.length > 0
    ? explanation.top_factors
    : explanation.contributions ?? [];
    
  const maxImpact = Math.max(
    ...factors.map((factor) => Math.abs(factor.impact)),
    0.000001
  );

  return (
    <div className="tx-shap-section">
      <div className="tx-shap-heading">
        <h4>{title}</h4>
        <span>{explanation.method}</span>
      </div>

      <div className="tx-shap-meta">
        <span>Model: {explanation.model_name}</span>
        <span>Version: {explanation.model_version}</span>
      </div>

      <div className="tx-shap-base">
        Base value: {explanation.base_value.toFixed(4)}
      </div>

      {factors.length === 0 ? (
        <p className="tx-shap-empty">
          No feature contributions returned by the model.
        </p>
      ) : (
        <div className="tx-shap-factors">
          {factors.map((factor, index) => {
            const increasesRisk =
              factor.direction === "increases_risk";

            const width =
              (Math.abs(factor.impact) / maxImpact) * 100;

            return (
              <div
                className="tx-shap-factor"
                key={`${factor.feature}-${index}`}
              >
                <div className="tx-shap-factor-info">
                  <strong>{factor.feature}</strong>
                  <span
                    className={
                      increasesRisk
                        ? "tx-shap-positive"
                        : "tx-shap-negative"
                    }
                  >
                    {factor.impact > 0 ? "+" : ""}
                    {factor.impact.toFixed(4)}
                  </span>
                </div>

                <div className="tx-shap-bar">
                  <div
                    className={
                      increasesRisk
                        ? "tx-shap-bar-fill risk-increase"
                        : "tx-shap-bar-fill risk-reduction"
                    }
                    style={{ width: `${width}%` }}
                  />
                </div>

                <small>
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

function AIInsights({ transaction }: { transaction: TransactionRow }) {
  const ai = transaction.aiAnalysis;
  const aiStatus = ai?.status ?? "not processed";

  return (
    <Panel
      title={`AI risk insights · ${transaction.id}`}
      subtitle="Saved model inference alongside the independent rules-based assessment."
    >
      <div className="tx-ai-status-row">
        <span className="tx-ai-label">AI processing status</span>
        <span className={`tx-ai-status ${aiStatus.replaceAll(" ", "-")}`}>
          {statusLabel(ai?.status)}
        </span>
      </div>

      <div className="tx-ai-metrics-grid">
        <Metric
          label="Rules-based risk score"
          value={transaction.score === null ? "Not assessed" : `${transaction.score}/100`}
          detail={`Risk level: ${transaction.risk}`}
        />
        <Metric
          label="AI fraud probability"
          value={percentage(ai?.fraudProbability)}
          detail={`Prediction: ${predictionLabel(ai?.fraudPrediction, "Fraud", "No fraud")}`}
        />
        <Metric
          label="AI AML probability"
          value={percentage(ai?.amlProbability)}
          detail={`Prediction: ${predictionLabel(ai?.amlPrediction, "AML signal", "No AML signal")}`}
        />
        <Metric
          label="Anomaly detection"
          value={ai?.isAnomaly === undefined ? "Not available" : ai.isAnomaly ? "Anomaly detected" : "Normal"}
          detail={`Prediction: ${ai?.anomalyPrediction === undefined ? "Not available" : ai.anomalyPrediction === -1 ? "Outlier (-1)" : "Normal (1)"}`}
        />
        <Metric
          label="Anomaly score"
          value={ai?.anomalyScore === undefined ? "Not available" : ai.anomalyScore.toFixed(6)}
          detail="Isolation Forest output"
        />
        <Metric
          label="Rule recommendation"
          value={transaction.recommendation || "Not available"}
          detail={transaction.rulesModelVersion ? `Rules version: ${transaction.rulesModelVersion}` : "Rules engine"}
        />
      </div>
      <div className="tx-shap-grid">
  <ShapSection
    title="Fraud SHAP Explanation"
    explanation={ai?.fraudExplanation}
  />

  <ShapSection
    title="AML SHAP Explanation"
    explanation={ai?.amlExplanation}
  />
</div>

      <div className="tx-ai-models">
        <h4>Model information</h4>
        <div className="tx-ai-model-row">
          <span>Fraud model</span>
          <strong>{ai?.fraudModelVersion || "Not recorded"}</strong>
        </div>
        <div className="tx-ai-model-row">
          <span>AML model</span>
          <strong>{ai?.amlModelVersion || "Not recorded"}</strong>
        </div>
        <div className="tx-ai-model-row">
          <span>Anomaly model</span>
          <strong>{ai?.anomalyModelVersion || "Not recorded"}</strong>
        </div>
        <div className="tx-ai-model-row">
          <span>Analysis time</span>
          <strong>{ai?.analyzedAt ? dateTime(ai.analyzedAt) : "Not recorded"}</strong>
        </div>
      </div>

      {!ai && (
        <div className="tx-ai-notice">
          This transaction has a rules-based assessment or no assessment, but no saved AI inference is available yet.
          The page does not invent or estimate missing model outputs.
        </div>
      )}
    </Panel>
  );
}

export default function Transactions() {
  const [q, setQ] = useState("");
  const [risk, setRisk] = useState("All");
  const [status, setStatus] = useState("All");
  const [sort, setSort] = useState("date");
  const [page, setPage] = useState(1);
  const [selectedTransactionId, setSelectedTransactionId] = useState("");
const queryClient = useQueryClient();

const [showCreateForm, setShowCreateForm] = useState(false);
const [transactionType, setTransactionType] = useState<
  "deposit" | "withdrawal" | "transfer"
>("deposit");

const [accountId, setAccountId] = useState("");
const [toAccountId, setToAccountId] = useState("");
const [amount, setAmount] = useState("");
const [description, setDescription] = useState("");
const [submitting, setSubmitting] = useState(false);
const [formError, setFormError] = useState("");
const [formSuccess, setFormSuccess] = useState("");

  const query = useQuery({
    queryKey: ["transactions"],
    queryFn: transactionService.list,
    staleTime: 15000,
    refetchInterval: 30000,
    retry: 1,
  });
  const accountsQuery = useQuery({
  queryKey: ["transaction-accounts"],
  queryFn: transactionService.getAccounts,
  enabled: showCreateForm,
  staleTime: 30000,
});

  const transactions = query.data ?? [];

  const rows = useMemo(() => {
    return transactions
      .filter((t) => {
        const matchesSearch = [t.id, t.customer, t.account, t.country, t.channel]
          .join(" ")
          .toLowerCase()
          .includes(q.toLowerCase());
        const matchesRisk = risk === "All" || t.risk === risk;
        const matchesStatus = status === "All" || t.status === status;
        return matchesSearch && matchesRisk && matchesStatus;
      })
      .sort((a, b) => {
        if (sort === "amount") return b.amount - a.amount;
        if (sort === "score") return (b.score ?? -1) - (a.score ?? -1);
        return new Date(b.date).getTime() - new Date(a.date).getTime();
      });
  }, [transactions, q, risk, status, sort]);

  const aiCompleted = transactions.filter((t) => t.aiAnalysis?.status === "completed").length;
  const aiPartial = transactions.filter((t) => t.aiAnalysis?.status === "partial").length;
  const aiUnavailable = transactions.filter((t) => t.aiAnalysis?.status === "unavailable").length;
  const aiPending = transactions.filter((t) => !t.aiAnalysis).length;

  const pageSize = 6;
  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const visible = rows.slice((page - 1) * pageSize, page * pageSize);
  const selectedTransaction = transactions.find((t) => t.id === selectedTransactionId);

  const exportRows = rows.map((t) => ({
    transactionReference: t.id,
    customer: t.customer,
    account: t.account,
    amountINR: t.amount,
    channel: t.channel,
    country: t.country,
    rulesRiskScore: t.score ?? "",
    riskLevel: t.risk,
    status: t.status,
    aiStatus: t.aiAnalysis?.status ?? "not_processed",
    aiFraudProbability: t.aiAnalysis?.fraudProbability ?? "",
    aiAMLProbability: t.aiAnalysis?.amlProbability ?? "",
    anomalyDetected: t.aiAnalysis?.isAnomaly ?? "",
    anomalyScore: t.aiAnalysis?.anomalyScore ?? "",
    date: t.date,
  }));
const handleCreateTransaction = async (
  event: React.FormEvent<HTMLFormElement>
) => {
  event.preventDefault();

  setFormError("");
  setFormSuccess("");

  const numericAmount = Number(amount);

  if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
    setFormError("Enter a valid amount.");
    return;
  }

  if (!accountId) {
    setFormError("Please select an account.");
    return;
  }

  if (transactionType === "transfer" && !toAccountId) {
    setFormError("Please select a destination account.");
    return;
  }

  if (
    transactionType === "transfer" &&
    accountId === toAccountId
  ) {
    setFormError("Source and destination accounts must be different.");
    return;
  }

  try {
    setSubmitting(true);

    const payload = {
      amount: numericAmount.toFixed(2),
      idempotencyKey: crypto.randomUUID(),
      description: description.trim() || undefined,
      ...(transactionType === "transfer"
        ? {
            fromAccountId: accountId,
            toAccountId,
          }
        : {
            accountId,
          }),
    };

    await transactionService.create(transactionType, payload);

    setFormSuccess("Transaction created successfully.");

    await queryClient.invalidateQueries({
      queryKey: ["transactions"],
    });

    setAccountId("");
    setToAccountId("");
    setAmount("");
    setDescription("");
    setShowCreateForm(false);
  } catch (error) {
    if (axios.isAxiosError(error)) {
      setFormError(
        error.response?.data?.message ??
          "Unable to create transaction."
      );
    } else {
      setFormError("Something went wrong.");
    }
  } finally {
    setSubmitting(false);
  }
};
  if (query.isLoading) {
    return (
      <>
        <PageHeader title="Transaction monitoring" subtitle="Loading transactions from your FinCrime-AI backend." />
        <Panel title="Loading transactions"><p>Fetching transaction records and fraud assessments...</p></Panel>
      </>
    );
  }

  if (query.isError) {
    const statusCode = axios.isAxiosError(query.error) ? query.error.response?.status : undefined;
    return (
      <>
        <PageHeader title="Transaction monitoring" subtitle="Unable to fetch live transaction records." />
        <Panel title="Transaction service unavailable">
          <p>{statusCode === 401 ? "Your session has expired. Please sign in again." : statusCode === 403 ? "Your role does not have permission to access this data." : "Check that the backend API and MongoDB are running."}</p>
          <Button onClick={() => query.refetch()}>Retry</Button>
        </Panel>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Transaction monitoring"
        subtitle="Live transactions, rules-based risk and AI prediction results."
        action={
  <div className="tx-header-actions">
    <Button onClick={() => {
      setFormError("");
      setFormSuccess("");
      setShowCreateForm(true);
    }}>
      + Create Transaction
    </Button>

    <Button onClick={() => downloadCSV("transactions.csv", exportRows)}>
      Export CSV
    </Button>
  </div>
}
      />

      <Panel title="AI inference coverage" subtitle={`Based on the latest ${transactions.length} transactions loaded from the backend.`}>
        <div className="tx-ai-coverage-grid">
          <Metric label="AI completed" value={String(aiCompleted)} />
          <Metric label="AI partial" value={String(aiPartial)} />
          <Metric label="AI unavailable" value={String(aiUnavailable)} />
          <Metric label="No AI result saved" value={String(aiPending)} />
        </div>
      </Panel>
      {showCreateForm && (
  <Panel
    title="Create Transaction"
    subtitle="Submit a deposit, withdrawal or transfer for fraud and AI assessment."
  >
    <form
      className="tx-create-form"
      onSubmit={handleCreateTransaction}
    >
      <div className="tx-form-types">
        {(["deposit", "withdrawal", "transfer"] as const).map((type) => (
          <button
            key={type}
            type="button"
            className={transactionType === type ? "active" : ""}
            onClick={() => {
              setTransactionType(type);
              setAccountId("");
              setToAccountId("");
              setFormError("");
            }}
          >
            {type.charAt(0).toUpperCase() + type.slice(1)}
          </button>
        ))}
      </div>

      {accountsQuery.isLoading ? (
        <p>Loading active accounts...</p>
      ) : accountsQuery.isError ? (
        <p className="tx-form-error">
          Unable to load accounts. Please try again.
        </p>
      ) : (
        <>
          <label>
            {transactionType === "transfer" ? "Source account" : "Account"}

            <select
              value={accountId}
              onChange={(event) => setAccountId(event.target.value)}
              required
            >
              <option value="">Select account</option>

              {(accountsQuery.data ?? []).map((account) => {
                const customer =
                  typeof account.customer === "object"
                    ? account.customer?.fullName
                    : undefined;

                return (
                  <option key={account._id} value={account._id}>
                    {account.accountNumber} — {customer ?? "Customer"}
                  </option>
                );
              })}
            </select>
          </label>

          {transactionType === "transfer" && (
            <label>
              Destination account

              <select
                value={toAccountId}
                onChange={(event) => setToAccountId(event.target.value)}
                required
              >
                <option value="">Select destination</option>

                {(accountsQuery.data ?? [])
                  .filter((account) => account._id !== accountId)
                  .map((account) => (
                    <option key={account._id} value={account._id}>
                      {account.accountNumber}
                    </option>
                  ))}
              </select>
            </label>
          )}

          <label>
            Amount (INR)

            <input
              type="number"
              min="0.01"
              step="0.01"
              max="999999999999.99"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              placeholder="Enter amount"
              required
            />
          </label>

          <label>
            Description

            <input
              type="text"
              maxLength={250}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Transaction description"
            />
          </label>
        </>
      )}

      {formError && (
        <p className="tx-form-error">{formError}</p>
      )}

      {formSuccess && (
        <p className="tx-form-success">{formSuccess}</p>
      )}

      <div className="tx-form-actions">
        <Button
          onClick={() => setShowCreateForm(false)}
        >
          Cancel
        </Button>

        <Button
          disabled={
            submitting ||
            accountsQuery.isLoading ||
            !accountsQuery.data?.length
          }
        >
          {submitting ? "Processing..." : "Create Transaction"}
        </Button>
      </div>
    </form>
  </Panel>
)}

      <Panel title="Transaction register" subtitle={`${rows.length} matching records from the latest ${transactions.length} fetched transactions`}>
        <div className="toolbar">
          <Search value={q} onChange={(value) => { setQ(value); setPage(1); }} placeholder="Search transaction, customer, account..." />
          <select value={risk} onChange={(e) => { setRisk(e.target.value); setPage(1); }}>
            <option value="All">All risks</option>
            {["Critical", "High", "Medium", "Low", "Pending"].map((item) => <option key={item}>{item}</option>)}
          </select>
          <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
            <option value="All">All statuses</option>
            <option value="Completed">Completed</option>
            <option value="Pending">Pending</option>
          </select>
          <select value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="date">Newest</option>
            <option value="amount">Amount high-low</option>
            <option value="score">Rules risk score high-low</option>
          </select>
        </div>

        <Table heads={["Transaction", "Customer / Account", "Amount", "Channel", "Country", "Rules score", "AI fraud", "AI AML", "Anomaly", "Risk", "Status", "Time", "Insights"]}>
          {visible.map((t) => (
            <tr key={t.id}>
              <td>{t.id}</td>
              <td>{t.customer}<small>{t.account}</small></td>
              <td>{money(t.amount)}</td>
              <td>{t.channel}</td>
              <td>{t.country}</td>
              <td>{t.score === null ? "Pending" : `${t.score}/100`}</td>
              <td>{t.aiAnalysis?.fraudProbability !== undefined ? percentage(t.aiAnalysis.fraudProbability) : "Pending"}</td>
              <td>{t.aiAnalysis?.amlProbability !== undefined ? percentage(t.aiAnalysis.amlProbability) : "Pending"}</td>
              <td>{t.aiAnalysis?.isAnomaly === undefined ? "Pending" : t.aiAnalysis.isAnomaly ? <Badge value="Detected" /> : "Normal"}</td>
              <td><Badge value={t.risk} /></td>
              <td><Badge value={t.status} /></td>
              <td>{dateTime(t.date)}</td>
              <td><Button onClick={() => setSelectedTransactionId(t.id)}>View AI</Button></td>
            </tr>
          ))}
        </Table>

        {visible.length === 0 && <p>No transactions match the selected filters.</p>}

        <div className="pagination">
          <span>{rows.length} matching records · Page {page} of {totalPages}</span>
          <div>
            <Button disabled={page === 1} onClick={() => setPage((current) => current - 1)}>Previous</Button>
            <Button disabled={page >= totalPages} onClick={() => setPage((current) => current + 1)}>Next</Button>
          </div>
        </div>
      </Panel>

      {selectedTransaction && <AIInsights transaction={selectedTransaction} />}
    </>
  );
}
