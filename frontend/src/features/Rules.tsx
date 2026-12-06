import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Search, ShieldCheck, Activity, Zap } from "lucide-react";

import PageHeader from "../components/ui/PageHeader";
import Panel from "../components/ui/Panel";
import Table from "../components/ui/Table";

import { ruleService } from "../services/ruleService";
import "./rules.css";

export default function Rules() {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");

  const rulesQuery = useQuery({
    queryKey: ["detection-rules"],
    queryFn: ruleService.list,
    refetchInterval: 60000,
  });

  const rules = rulesQuery.data ?? [];

  const categories = useMemo(
    () => [...new Set(rules.map((rule) => rule.category))],
    [rules]
  );

  const filteredRules = useMemo(() => {
    const term = search.trim().toLowerCase();

    return rules.filter((rule) => {
      const matchesSearch =
        !term ||
        rule.name.toLowerCase().includes(term) ||
        rule.code.toLowerCase().includes(term) ||
        rule.description.toLowerCase().includes(term);

      const matchesCategory =
        category === "all" || rule.category === category;

      return matchesSearch && matchesCategory;
    });
  }, [rules, search, category]);

  const totalPoints = rules.reduce(
    (sum, rule) => sum + rule.points,
    0
  );

  return (
    <div className="rules-page">
      <PageHeader
        title="Detection rule management"
        subtitle="Review deterministic fraud detection rules used by the scoring engine."
      />

      <div className="rules-stats">
        <div className="rules-stat">
          <ShieldCheck size={19} />
          <div>
            <span>Total rules</span>
            <strong>{rules.length}</strong>
          </div>
        </div>

        <div className="rules-stat">
          <Activity size={19} />
          <div>
            <span>Active rules</span>
            <strong>
              {rules.filter((rule) => rule.status === "active").length}
            </strong>
          </div>
        </div>

        <div className="rules-stat">
          <Zap size={19} />
          <div>
            <span>Combined rule points</span>
            <strong>{totalPoints}</strong>
          </div>
        </div>
      </div>

      <Panel
        title="Rule library"
        subtitle={`${filteredRules.length} rules displayed`}
      >
        <div className="rules-toolbar">
          <div className="rules-search">
            <Search size={15} />

            <input
              type="text"
              placeholder="Search rules..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>

          <select
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            aria-label="Filter by category"
          >
            <option value="all">All categories</option>

            {categories.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </div>

        {rulesQuery.isLoading ? (
          <div className="rules-state">Loading detection rules...</div>
        ) : rulesQuery.isError ? (
          <div className="rules-state rules-error">
            {rulesQuery.error instanceof Error
              ? rulesQuery.error.message
              : "Unable to fetch detection rules."}
          </div>
        ) : filteredRules.length === 0 ? (
          <div className="rules-state">
            No matching detection rules found.
          </div>
        ) : (
          <Table
            heads={[
              "Detection rule",
              "Category",
              "Trigger condition",
              "Points",
              "Status",
            ]}
          >
            {filteredRules.map((rule) => (
              <tr key={rule.code}>
                <td>
                  <strong>{rule.name}</strong>
                  <small className="rules-code">{rule.code}</small>
                  <small>{rule.description}</small>
                </td>

                <td>{rule.category}</td>

                <td>{rule.condition}</td>

                <td>
                  <strong>{rule.points}</strong>
                </td>

                <td>
                  <span className="rules-active">
                    <i />
                    Active
                  </span>
                </td>
              </tr>
            ))}
          </Table>
        )}
      </Panel>

      <div className="rules-notice">
        <ShieldCheck size={17} />
        <div>
          <strong>Scoring engine configuration</strong>
          <p>
            These rules are currently defined in the backend fraud scoring
            engine. This page displays the active configuration; creating,
            editing and disabling rules are not supported yet.
          </p>
        </div>
      </div>
    </div>
  );
}