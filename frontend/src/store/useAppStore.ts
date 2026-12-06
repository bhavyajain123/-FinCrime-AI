
import { create } from "zustand";

import type {
  Alert,
  CaseRecord,
  Rule,
  User
} from "../types/domain";

import {
  alerts as seedAlerts,
  cases as seedCases,
  rules as seedRules
} from "../mocks/data";

import { read, write } from "../utils/persist";

function readSessionUser(): User | null {
  try {
    const savedUser = sessionStorage.getItem("fincrime_user");
    return savedUser ? JSON.parse(savedUser) as User : null;
  } catch {
    return null;
  }
}

interface State {
  user: User | null;
  alerts: Alert[];
  cases: CaseRecord[];
  rules: Rule[];

  setUser: (user: User) => void;
  logout: () => void;

  updateAlert: (id: string, p: Partial<Alert>) => void;
  createCase: (c: Omit<CaseRecord, "id" | "date">) => void;
  updateCase: (id: string, p: Partial<CaseRecord>) => void;
  addRule: (r: Omit<Rule, "id">) => void;
  toggleRule: (id: string) => void;
  deleteRule: (id: string) => void;
}

export const useAppStore = create<State>((set, get) => ({
  user: readSessionUser(),

  alerts: read("alerts", seedAlerts),
  cases: read("cases", seedCases),
  rules: read("rules", seedRules),

  setUser: (user) => {
    sessionStorage.setItem("fincrime_user", JSON.stringify(user));
    set({ user });
  },

  logout: () => {
    sessionStorage.removeItem("fincrime_token");
    sessionStorage.removeItem("fincrime_user");
    localStorage.removeItem("fincrime_user");
    set({ user: null });
  },

  updateAlert: (id, p) => {
    const v = get().alerts.map((a) =>
      a.id === id ? { ...a, ...p } : a
    );

    write("alerts", v);
    set({ alerts: v });
  },

  createCase: (c) => {
    const v = [
      { ...c, id: "CASE-" + Date.now(), date: new Date().toISOString() },
      ...get().cases
    ];

    write("cases", v);
    set({ cases: v });
  },

  updateCase: (id, p) => {
    const v = get().cases.map((c) =>
      c.id === id ? { ...c, ...p } : c
    );

    write("cases", v);
    set({ cases: v });
  },

  addRule: (r) => {
    const v = [...get().rules, {
      ...r,
      id: "RULE-" + Date.now()
    }];

    write("rules", v);
    set({ rules: v });
  },

  toggleRule: (id) => {
    const v = get().rules.map((r) =>
      r.id === id ? { ...r, enabled: !r.enabled } : r
    );

    write("rules", v);
    set({ rules: v });
  },

  deleteRule: (id) => {
    const v = get().rules.filter((r) => r.id !== id);

    write("rules", v);
    set({ rules: v });
  }
}));
