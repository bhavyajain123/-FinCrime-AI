
export const USER_ROLES = {
  ADMIN: "ADMIN",
  ANALYST: "ANALYST",
  INVESTIGATOR: "INVESTIGATOR",
  AUDITOR: "AUDITOR"
} as const;

export type UserRole =
  typeof USER_ROLES[keyof typeof USER_ROLES];
