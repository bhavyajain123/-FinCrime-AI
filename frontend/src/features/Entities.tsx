import { useState } from "react";
import { useQuery } from "@tanstack/react-query";

import PageHeader from "../components/ui/PageHeader";
import Panel from "../components/ui/Panel";
import Search from "../components/ui/Search";
import Table from "../components/ui/Table";
import Badge from "../components/ui/Badge";
import Modal from "../components/ui/Modal";
import Button from "../components/ui/Button";

import {
  entityService,
  type CustomerRiskLevel,
  type KycStatus,
} from "../services/entityService";

import { dateTime } from "../utils/format";

import "./entities.css";

const label = (value: string) =>
  value.replaceAll("_", " ").replace(/\b\w/g, (char) =>
    char.toUpperCase()
  );

const errorMessage = (error: unknown) => {
  if (error && typeof error === "object" && "response" in error) {
    const response = (
      error as { response?: { data?: { message?: string } } }
    ).response;

    if (response?.data?.message) {
      return response.data.message;
    }
  }

  return error instanceof Error
    ? error.message
    : "Unable to load customer data.";
};

export default function Entities() {
  const [q, setQ] = useState("");
  const [riskLevel, setRiskLevel] = useState("");
  const [kycStatus, setKycStatus] = useState("");
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const customersQuery = useQuery({
    queryKey: ["entities", page, q, riskLevel, kycStatus],
    queryFn: () =>
      entityService.list({
        page,
        limit: 20,
        search: q.trim() || undefined,
        riskLevel: riskLevel
          ? (riskLevel as CustomerRiskLevel)
          : undefined,
        kycStatus: kycStatus
          ? (kycStatus as KycStatus)
          : undefined,
      }),
    refetchInterval: 30000,
  });

  const profileQuery = useQuery({
    queryKey: ["customer-profile", selectedId],
    queryFn: () => entityService.get(selectedId!),
    enabled: Boolean(selectedId),
  });

  const rows = customersQuery.data?.customers ?? [];
  const pagination = customersQuery.data?.pagination;
  const selected = profileQuery.data;

  return (
    <>
      <PageHeader
        title="Entity intelligence"
        subtitle="Review customer profiles, KYC verification and risk classifications."
      />

      <div className="entity-summary">
        <div className="entity-summary-card">
          <span>Total customers</span>
          <strong>{pagination?.total ?? 0}</strong>
        </div>

        <div className="entity-summary-card">
          <span>High / Critical on this page</span>
          <strong>
            {rows.filter(
              (customer) =>
                customer.riskLevel === "high" ||
                customer.riskLevel === "critical"
            ).length}
          </strong>
        </div>

        <div className="entity-summary-card">
          <span>KYC pending on this page</span>
          <strong>
            {rows.filter(
              (customer) => customer.kycStatus === "pending"
            ).length}
          </strong>
        </div>
      </div>

      <Panel
        title="Customer registry"
        subtitle={`${pagination?.total ?? 0} total customer records`}
      >
        <div className="entity-filters">
          <Search
            value={q}
            onChange={(value) => {
              setQ(value);
              setPage(1);
            }}
            placeholder="Search name, email or customer code..."
          />

          <select
            value={riskLevel}
            onChange={(event) => {
              setRiskLevel(event.target.value);
              setPage(1);
            }}
          >
            <option value="">All risk levels</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>

          <select
            value={kycStatus}
            onChange={(event) => {
              setKycStatus(event.target.value);
              setPage(1);
            }}
          >
            <option value="">All KYC statuses</option>
            <option value="pending">Pending</option>
            <option value="verified">Verified</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>

        {customersQuery.isLoading ? (
          <div className="entity-state">
            Loading customer records...
          </div>
        ) : customersQuery.isError ? (
          <div className="entity-state entity-error">
            {errorMessage(customersQuery.error)}
          </div>
        ) : (
          <>
            <Table
              heads={[
                "CUSTOMER",
                "COUNTRY",
                "KYC STATUS",
                "RISK LEVEL",
                "CREATED",
                "PROFILE",
              ]}
            >
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="entity-empty">
                    No customers found.
                  </td>
                </tr>
              ) : (
                rows.map((customer) => (
                  <tr key={customer._id}>
                    <td>
                      <strong>{customer.fullName}</strong>
                      <small>{customer.customerCode}</small>
                      {customer.email && (
                        <small>{customer.email}</small>
                      )}
                    </td>

                    <td>{customer.country}</td>

                    <td>
                      <Badge value={customer.kycStatus} />
                    </td>

                    <td>
                      <Badge value={customer.riskLevel} />
                    </td>

                    <td>{dateTime(customer.createdAt)}</td>

                    <td>
                      <Button
                        onClick={() => setSelectedId(customer._id)}
                      >
                        View
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </Table>

            <div className="entity-pagination">
              <span>
                Page {pagination?.page ?? 1} of{" "}
                {pagination?.totalPages ?? 1}
              </span>

              <div>
                <button
                  disabled={
                    page <= 1 || customersQuery.isFetching
                  }
                  onClick={() =>
                    setPage((current) => Math.max(1, current - 1))
                  }
                >
                  Previous
                </button>

                <button
                  disabled={
                    page >= (pagination?.totalPages ?? 1) ||
                    customersQuery.isFetching
                  }
                  onClick={() => setPage((current) => current + 1)}
                >
                  Next
                </button>
              </div>
            </div>
          </>
        )}
      </Panel>

      {selectedId && (
        <Modal
          title="Customer risk profile"
          onClose={() => setSelectedId(null)}
        >
          {profileQuery.isLoading ? (
            <div className="entity-state">
              Loading customer profile...
            </div>
          ) : profileQuery.isError ? (
            <div className="entity-state entity-error">
              {errorMessage(profileQuery.error)}
            </div>
          ) : selected ? (
            <>
              <div className="entity-profile-heading">
                <div>
                  <h3>{selected.fullName}</h3>
                  <span>{selected.customerCode}</span>
                </div>

                <Badge value={selected.riskLevel} />
              </div>

              <div className="details entity-details">
                <span>Customer ID</span>
                <b>{selected._id}</b>

                <span>Email</span>
                <b>{selected.email || "Not recorded"}</b>

                <span>Phone</span>
                <b>{selected.phone || "Not recorded"}</b>

                <span>Country</span>
                <b>{selected.country}</b>

                <span>Occupation</span>
                <b>{selected.occupation || "Not recorded"}</b>

                <span>Address</span>
                <b>{selected.address || "Not recorded"}</b>

                <span>KYC status</span>
                <b>{label(selected.kycStatus)}</b>

                <span>Risk level</span>
                <b>{label(selected.riskLevel)}</b>

                <span>Account status</span>
                <b>{selected.isActive ? "Active" : "Inactive"}</b>

                <span>Created at</span>
                <b>{dateTime(selected.createdAt)}</b>

                <span>Last updated</span>
                <b>{dateTime(selected.updatedAt)}</b>

                <span>Created by</span>
                <b>
                  {typeof selected.createdBy === "object" &&
                  selected.createdBy
                    ? selected.createdBy.name
                    : "Not available"}
                </b>
              </div>

              <p className="entity-disclaimer">
                Risk level is the classification stored in the customer
                record. A numeric risk score is not provided by the
                current customer API.
              </p>
            </>
          ) : null}
        </Modal>
      )}
    </>
  );
}