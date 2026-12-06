import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  ShieldCheck,
  LayoutDashboard,
  ArrowLeftRight,
  Bell,
  ClipboardList,
  BriefcaseBusiness,
  Users,
  Network,
  SlidersHorizontal,
  FileBarChart,
  ScrollText,
  Settings,
  LogOut,
  BrainCircuit,
} from "lucide-react";

import { useAppStore } from "../../store/useAppStore";
import { env } from "../../config/env";

import Toast from "../ui/Toast";

const links = [
  ["Dashboard", "/dashboard", LayoutDashboard],
  ["Transactions", "/transactions", ArrowLeftRight],
  ["Alerts", "/alerts", Bell],
  ["AML Reviews", "/aml", ClipboardList],
  ["Cases", "/cases", BriefcaseBusiness],
  ["Entities", "/entities", Users],
  ["Network analysis", "/network", Network],
  ["Detection rules", "/rules", SlidersHorizontal],
  ["Reports", "/reports", FileBarChart],
  ["Audit trail", "/audit", ScrollText],
  ["Settings", "/settings", Settings],
  ["Notifications", "/notifications", Bell],
  ["AI Explainability", "/ai-explainability", BrainCircuit],
] as const;

export default function Shell() {
  const user = useAppStore((state) => state.user);
  const logout = useAppStore((state) => state.logout);
  const nav = useNavigate();

  const visibleLinks = links.filter(
    ([, path]) => path !== "/aml" || user?.role !== "Investigator"
  );

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <ShieldCheck />
          <b>
            FinCrime<span>AI</span>
          </b>
        </div>

        <small>WORKSPACE</small>

        {visibleLinks.map(([label, path, Icon]) => (
          <NavLink
            key={path}
            to={path}
            className={({ isActive }) =>
              isActive ? "nav active" : "nav"
            }
          >
            <Icon size={17} />
            <span>{label}</span>
          </NavLink>
        ))}

        <div className="side-bottom">
          <div className="user-chip">
            {user?.name}
            <small>{user?.role}</small>
          </div>

          <button
            onClick={() => {
              logout();
              nav("/login");
            }}
          >
            <LogOut size={15} />
            Sign out
          </button>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <span>
            Financial Crime Intelligence /{" "}
            <b>{location.pathname.split("/")[1]}</b>
          </span>

          <span className="online">
            {env.demoMode ? "● DEMO ENVIRONMENT" : "● API MODE"}
          </span>
        </header>

        <div className="content">
          <Outlet />
        </div>
      </main>

      <Toast />
    </div>
  );
}