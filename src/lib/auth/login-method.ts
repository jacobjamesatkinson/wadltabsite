export const LOGIN_METHODS = ["manual", "google"] as const;

export type LoginMethod = (typeof LOGIN_METHODS)[number];

export const LOGIN_METHOD_LABELS: Record<LoginMethod, string> = {
  manual: "Manual",
  google: "Google SSO",
};
