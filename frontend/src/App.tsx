
import {Navigate, Route, Routes} from "react-router-dom";
import {useAppStore} from "./store/useAppStore";

import Shell from "./components/layout/Shell";

import Login from "./features/Login";
import Signup from "./features/Signup";
import Dashboard from "./features/Dashboard";
import Transactions from "./features/Transactions";
import Alerts from "./features/Alerts";
import AMLReviews from "./features/AMLReviews";
import Cases from "./features/Cases";
import Entities from "./features/Entities";
import Network from "./features/Network";
import Rules from "./features/Rules";
import Reports from "./features/Reports";
import Audit from "./features/Audit";
import Settings from "./features/Settings";
import Notifications from "./features/Notifications";
import AIExplainability from "./features/AIExplainability";

function Guard() {
  const user = useAppStore((state) => state.user);

  return user ? <Shell /> : <Navigate to="/login" replace />;
}

function AMLAccess() {
  const user = useAppStore((state) => state.user);

  return user && user.role !== "Investigator" ? (
    <AMLReviews />
  ) : (
    <Navigate to="/dashboard" replace />
  );
}

export default function App() {
  return (
    <Routes>
      {/* Public Routes - No Login Required */}
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Signup />} />

      {}
      <Route element={<Guard />}>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />

        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/transactions" element={<Transactions />} />
        <Route path="/alerts" element={<Alerts />} />
        <Route path="/aml" element={<AMLAccess />} />
        <Route path="/cases" element={<Cases />} />
        <Route path="/entities" element={<Entities />} />
        <Route path="/network" element={<Network />} />
        <Route path="/rules" element={<Rules />} />
        <Route path="/reports" element={<Reports />} />
        <Route path="/audit" element={<Audit />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/notifications" element={<Notifications />} />
        <Route
          path="/ai-explainability"
          element={<AIExplainability />}
        />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
