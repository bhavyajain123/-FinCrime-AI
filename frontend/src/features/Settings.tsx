import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Activity, Bell, ShieldCheck, UserRound } from "lucide-react";

import PageHeader from "../components/ui/PageHeader";
import Panel from "../components/ui/Panel";
import Button from "../components/ui/Button";
import { read, write } from "../utils/persist";
import { useToastStore } from "../store/useToastStore";
import { settingsService } from "../services/settingsService";

import "./settings.css";

const formatDate = (value?: string) => {
  if (!value) return "Not available";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Not available"
    : date.toLocaleString("en-IN", {
        dateStyle: "medium",
        timeStyle: "short",
      });
};

const getErrorMessage = (error: unknown) => {
  if (error && typeof error === "object" && "response" in error) {
    const response = (
      error as { response?: { data?: { message?: string } } }
    ).response;
    if (response?.data?.message) return response.data.message;
  }
  return error instanceof Error ? error.message : "Request failed";
};

export default function Settings() {
  const [threshold, setThreshold] = useState(() => read("threshold", 75));
  const [critical, setCritical] = useState(() => read("critical", true));
  const [digest, setDigest] = useState(() => read("digest", false));
  const toast = useToastStore((state) => state.show);

  const profileQuery = useQuery({
    queryKey: ["settings-profile"],
    queryFn: settingsService.getProfile,
    refetchInterval: 60000,
    retry: 1,
  });

  const healthQuery = useQuery({
    queryKey: ["settings-api-health"],
    queryFn: settingsService.getHealth,
    refetchInterval: 30000,
    retry: 1,
  });

  const unreadQuery = useQuery({
    queryKey: ["settings-unread-notifications"],
    queryFn: settingsService.getUnreadCount,
    refetchInterval: 30000,
    retry: 1,
  });

  const user = profileQuery.data;
  const backendConnected = healthQuery.data?.success === true;

  const savePreferences = () => {
    write("threshold", threshold);
    write("critical", critical);
    write("digest", digest);
    toast("Browser preferences saved");
  };

  return (
    <div className="settings-page">
      <PageHeader
        title="Workspace settings"
        subtitle="View your account, service status and local workspace preferences."
      />

      <div className="settings-overview">
        <div className="settings-overview-card">
          <UserRound size={19} />
          <div>
            <span>Signed-in account</span>
            <strong>{profileQuery.isLoading ? "Loading..." : user?.name || "Unavailable"}</strong>
          </div>
        </div>

        <div className="settings-overview-card">
          <Activity size={19} />
          <div>
            <span>Backend API</span>
            <strong className={backendConnected ? "settings-good" : "settings-muted"}>
              {healthQuery.isLoading ? "Checking..." : backendConnected ? "Connected" : "Unavailable"}
            </strong>
          </div>
        </div>

        <div className="settings-overview-card">
          <Bell size={19} />
          <div>
            <span>Unread notifications</span>
            <strong>
              {unreadQuery.isLoading
                ? "Loading..."
                : unreadQuery.isError
                  ? "Unavailable"
                  : unreadQuery.data}
            </strong>
          </div>
        </div>
      </div>

      <div className="settings-layout">
        <Panel title="Account information" subtitle="Live profile from the authenticated backend session.">
          {profileQuery.isLoading ? (
            <div className="settings-state">Loading account information...</div>
          ) : profileQuery.isError ? (
            <div className="settings-state settings-error">
              {getErrorMessage(profileQuery.error)}
            </div>
          ) : user ? (
            <div className="settings-profile-grid">
              <div>
                <span>Name</span>
                <strong>{user.name || "Not recorded"}</strong>
              </div>
              <div>
                <span>Email</span>
                <strong>{user.email || "Not recorded"}</strong>
              </div>
              <div>
                <span>Role</span>
                <strong className="settings-role">{user.role || "Not recorded"}</strong>
              </div>
              <div>
                <span>Account status</span>
                <strong className={user.isActive ? "settings-good" : "settings-error-text"}>
                  {user.isActive === undefined ? "Not available" : user.isActive ? "Active" : "Inactive"}
                </strong>
              </div>
              <div>
                <span>Account created</span>
                <strong>{formatDate(user.createdAt)}</strong>
              </div>
              <div>
                <span>User ID</span>
                <strong className="settings-id">{user._id || user.id || "Not available"}</strong>
              </div>
            </div>
          ) : (
            <div className="settings-state">No profile information returned.</div>
          )}
        </Panel>

        <Panel title="Service status" subtitle="Current application connectivity.">
          <div className="settings-service-row">
            <div className="settings-service-icon"><ShieldCheck size={17} /></div>
            <div className="settings-service-copy">
              <strong>FinCrime-AI backend</strong>
              <span>{healthQuery.data?.message || (healthQuery.isError ? getErrorMessage(healthQuery.error) : "Waiting for health check")}</span>
            </div>
            <span className={`settings-status ${backendConnected ? "online" : "offline"}`}>
              {backendConnected ? "Online" : healthQuery.isLoading ? "Checking" : "Offline"}
            </span>
          </div>
          <div className="settings-service-row">
            <div className="settings-service-icon"><Bell size={17} /></div>
            <div className="settings-service-copy">
              <strong>Notification service</strong>
              <span>Unread count for the current user</span>
            </div>
            <span className={`settings-status ${unreadQuery.isError ? "offline" : unreadQuery.isLoading ? "checking" : "online"}`}>
              {unreadQuery.isError ? "Unavailable" : unreadQuery.isLoading ? "Checking" : "Available"}
            </span>
          </div>
          <div className="settings-service-actions">
            <Button onClick={() => {
              void profileQuery.refetch();
              void healthQuery.refetch();
              void unreadQuery.refetch();
            }}>Refresh status</Button>
            <small>Health checks refresh automatically.</small>
          </div>
        </Panel>
      </div>

      <Panel title="Local workspace preferences" subtitle="These preferences are saved in this browser only. They do not change backend fraud scoring or notification delivery.">
        <div className="settings-preferences">
          <label className="settings-range">
            <span>Display threshold preference: <b>{threshold}</b></span>
            <input
              type="range"
              min="50"
              max="95"
              value={threshold}
              onChange={(event) => setThreshold(Number(event.target.value))}
            />
            <small>Personal display preference only. The backend fraud scoring thresholds remain unchanged.</small>
          </label>

          <label className="settings-toggle">
            <span>
              <b>Critical alert display preference</b>
              <small>Remember this preference in the current browser.</small>
            </span>
            <input
              type="checkbox"
              checked={critical}
              onChange={(event) => setCritical(event.target.checked)}
            />
          </label>

          <label className="settings-toggle">
            <span>
              <b>Daily digest display preference</b>
              <small>Local preference only; no scheduled digest is sent by the backend.</small>
            </span>
            <input
              type="checkbox"
              checked={digest}
              onChange={(event) => setDigest(event.target.checked)}
            />
          </label>

          <div className="settings-save-row">
            <Button variant="primary" onClick={savePreferences}>Save browser preferences</Button>
          </div>
        </div>
      </Panel>
    </div>
  );
}
