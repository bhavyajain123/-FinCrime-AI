import { useEffect, useMemo, useState, type KeyboardEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { FileText, RefreshCw, ShieldAlert, Users, Wallet, CreditCard } from "lucide-react";

import PageHeader from "../components/ui/PageHeader";
import Panel from "../components/ui/Panel";
import { entityService } from "../services/entityService";
import {
  graphService,
  type EntityGraph,
  type GraphEntityType,
} from "../services/graphService";

import "./network.css";

const WIDTH = 900;
const HEIGHT = 520;

const typeInfo: Record<GraphEntityType, { label: string; Icon: typeof Users }> = {
  customer: { label: "Customers", Icon: Users },
  account: { label: "Accounts", Icon: CreditCard },
  transaction: { label: "Transactions", Icon: Wallet },
  fraud_assessment: { label: "Fraud assessments", Icon: ShieldAlert },
  aml_review: { label: "AML reviews", Icon: FileText },
};
const types = Object.keys(typeInfo) as GraphEntityType[];

const words = (value: string) => value.replaceAll("_", " ").toLowerCase();
const short = (value: string) => (value.length > 18 ? `${value.slice(0, 17)}…` : value);

const errorText = (error: unknown) =>
  (error as { response?: { data?: { message?: string } } })?.response?.data?.message ||
  (error instanceof Error ? error.message : "Unable to load the network");

const showValue = (key: string, value: unknown) =>
  key === "createdAt" ? new Date(String(value)).toLocaleDateString("en-IN", { dateStyle: "medium" }) : String(value);

/** Puts the customer in the middle and each further step on a wider ring. */
function layout(graph: EntityGraph, rootId: string) {
  const neighbours = new Map<string, string[]>();
  graph.edges.forEach(({ source, target }) => {
    neighbours.set(source, [...(neighbours.get(source) ?? []), target]);
    neighbours.set(target, [...(neighbours.get(target) ?? []), source]);
  });

  const rings: string[][] = [[rootId]];
  const seen = new Set([rootId]);
  while (rings[rings.length - 1].length) {
    const next: string[] = [];
    rings[rings.length - 1].forEach((id) =>
      neighbours.get(id)?.forEach((other) => {
        if (!seen.has(other)) {
          seen.add(other);
          next.push(other);
        }
      }),
    );
    rings.push(next);
  }
  rings.pop();

  const positions = new Map<string, { x: number; y: number }>();
  rings.forEach((ring, level) => {
    const reach = rings.length > 1 ? level / (rings.length - 1) : 0;
    ring.forEach((id, index) => {
      const angle = (2 * Math.PI * index) / ring.length - Math.PI / 2 + level * 0.4;
      positions.set(id, {
        x: WIDTH / 2 + Math.cos(angle) * reach * (WIDTH / 2 - 90),
        y: HEIGHT / 2 + Math.sin(angle) * reach * (HEIGHT / 2 - 65),
      });
    });
  });
  return positions;
}

export default function Network() {
  const [customerId, setCustomerId] = useState("");
  const [depth, setDepth] = useState(2);
  const [selectedId, setSelectedId] = useState("");

  const customersQuery = useQuery({
    queryKey: ["network-customers"],
    queryFn: () => entityService.list({ page: 1, limit: 100 }),
    retry: 1,
  });
  const customers = customersQuery.data?.customers ?? [];
  const rootId = customerId || customers[0]?._id || "";
  const root = customers.find((customer) => customer._id === rootId);

  const graphQuery = useQuery({
    queryKey: ["network-graph", rootId, depth],
    queryFn: () => graphService.getCustomerGraph(rootId, depth),
    enabled: Boolean(rootId),
    retry: 1,
  });
  const graph = graphQuery.data;

  useEffect(() => setSelectedId(""), [rootId, depth]);

  const positions = useMemo(() => (graph ? layout(graph, rootId) : new Map()), [graph, rootId]);
  const labels = useMemo(() => new Map(graph?.nodes.map((node) => [node.id, node.label])), [graph]);
  const selected = graph?.nodes.find((node) => node.id === (selectedId || rootId));

  const touches = (edge: { source: string; target: string }) =>
    edge.source === selectedId || edge.target === selectedId;
  const connected = new Set(
    graph?.edges.filter(touches).flatMap((edge) => [edge.source, edge.target]),
  );
  const toggle = (id: string) => setSelectedId((current) => (current === id ? "" : id));
  const onKey = (event: KeyboardEvent, id: string) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      toggle(id);
    }
  };

  const busy = customersQuery.isLoading || graphQuery.isLoading;
  const error = customersQuery.error || graphQuery.error;

  return (
    <div className="network-page">
      <PageHeader
        title="Network analysis"
        subtitle="See how a customer connects to accounts, transactions and reviews."
      />

      <div className="network-controls">
        <div className="network-control-field">
          <label htmlFor="network-customer">Customer</label>
          <div className="network-select-wrap">
            <Users size={15} />
            <select
              id="network-customer"
              value={rootId}
              onChange={(event) => setCustomerId(event.target.value)}
              disabled={customers.length === 0}
            >
              {customers.map((customer) => (
                <option key={customer._id} value={customer._id}>
                  {customer.fullName} ({customer.customerCode})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="network-control-field network-depth-field">
          <label htmlFor="network-depth">Connection depth</label>
          <select
            id="network-depth"
            value={depth}
            onChange={(event) => setDepth(Number(event.target.value))}
          >
            <option value={1}>1 step</option>
            <option value={2}>2 steps</option>
            <option value={3}>3 steps</option>
          </select>
        </div>

        <button
          type="button"
          className="network-refresh"
          onClick={() => void (rootId ? graphQuery.refetch() : customersQuery.refetch())}
          disabled={graphQuery.isFetching || customersQuery.isFetching}
        >
          <RefreshCw size={14} className={graphQuery.isFetching ? "network-spinning" : ""} />
          Refresh
        </button>
      </div>

      {busy ? (
        <div className="network-state">Loading network...</div>
      ) : error ? (
        <div className="network-state network-error">{errorText(error)}</div>
      ) : !graph || !root ? (
        <div className="network-state">No customers yet. Add a customer to see their network.</div>
      ) : (
        <>
          <div className="network-root-info">
            <div>
              <span>SELECTED CUSTOMER</span>
              <strong>{root.fullName}</strong>
              <small>{root.customerCode} · {root.country}</small>
            </div>
            <span className={`network-risk ${root.riskLevel}`}>{root.riskLevel} risk</span>
          </div>

          <div className="network-stats">
            {types.map((type) => {
              const { label, Icon } = typeInfo[type];
              return (
                <div className="network-stat" key={type}>
                  <Icon size={18} />
                  <div>
                    <span>{label}</span>
                    <strong>{graph.nodes.filter((node) => node.type === type).length}</strong>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="network-workspace">
            <Panel title="Connections" subtitle="Select a circle to highlight what it is linked to.">
              <div className="network-legend">
                {types.map((type) => (
                  <span key={type}>
                    <i className={`network-dot ${type}`} />
                    {typeInfo[type].label}
                  </span>
                ))}
              </div>

              <div className="network-graph-scroll">
                <svg className="network-graph" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="group" aria-label={`Network of ${root.fullName}`}>
                  {graph.edges.map((edge) => {
                    const from = positions.get(edge.source);
                    const to = positions.get(edge.target);
                    if (!from || !to) return null;
                    const state = !selectedId ? "" : touches(edge) ? "is-active" : "is-dimmed";
                    return (
                      <line key={edge.id} className={`network-edge ${state}`} x1={from.x} y1={from.y} x2={to.x} y2={to.y} />
                    );
                  })}

                  {graph.nodes.map((node) => {
                    const point = positions.get(node.id);
                    if (!point) return null;
                    const state = !selectedId
                      ? ""
                      : node.id === selectedId
                        ? "selected"
                        : connected.has(node.id)
                          ? "is-connected"
                          : "is-dimmed";
                    return (
                      <g
                        key={node.id}
                        className={`network-node ${node.type} ${state}`}
                        transform={`translate(${point.x} ${point.y})`}
                        role="button"
                        tabIndex={0}
                        aria-label={`${node.label}, ${words(node.type)}`}
                        onClick={() => toggle(node.id)}
                        onKeyDown={(event) => onKey(event, node.id)}
                      >
                        <circle r={node.id === rootId ? 27 : 19} />
                        <text className="network-node-label" y={node.id === rootId ? 44 : 35}>{short(node.label)}</text>
                        <text className="network-node-type" y={node.id === rootId ? 57 : 48}>{words(node.type)}</text>
                      </g>
                    );
                  })}
                </svg>
              </div>

              <div className="network-relationship-list">
                <h3>Relationships</h3>
                {graph.edges.length === 0 && <p>This customer has no linked records yet.</p>}
                {graph.edges.map((edge) => (
                  <div
                    key={edge.id}
                    className={`network-relationship ${!selectedId ? "" : touches(edge) ? "is-related" : "is-muted"}`}
                  >
                    <span>{labels.get(edge.source)}</span>
                    <b>{edge.relationship.replaceAll("_", " ")}</b>
                    <span>{labels.get(edge.target)}</span>
                  </div>
                ))}
              </div>
            </Panel>

            {selected && (
              <aside className="network-details">
                <div className="network-details-heading">
                  <h2>Details</h2>
                  <span>{words(selected.type)}</span>
                </div>
                <h3>{selected.label}</h3>
                <div className="network-node-id">ID: {selected.id}</div>
                <div className="network-properties">
                  {Object.entries(selected.properties)
                    .filter(([, value]) => value !== undefined && value !== null && value !== "")
                    .map(([key, value]) => (
                      <div key={key}>
                        <span>{words(key.replace(/([A-Z])/g, " $1"))}</span>
                        <strong>{showValue(key, value)}</strong>
                      </div>
                    ))}
                </div>
              </aside>
            )}
          </div>
        </>
      )}
    </div>
  );
}
