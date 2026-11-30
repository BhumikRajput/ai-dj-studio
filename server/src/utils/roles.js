export const ACCOUNT_ROLES = ["member", "admin"];
export const ROLES = [...ACCOUNT_ROLES, "listener", "co_dj", "host"];

export function isAccountRole(value) {
  return ACCOUNT_ROLES.includes(value);
}