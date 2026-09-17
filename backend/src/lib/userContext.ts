import { yuktiFetch } from "./aiProcmartClient.js";

export interface ActiveRoleContext {
  userId: number;
  companyId: number;
  branchId: number;
}

interface UserRoleDetail {
  userRoleId: number;
  companyId: number;
  branchId: number;
}

interface UserDetailsResponse {
  userId: number;
  activeRoleId: number;
  userRoleDetails: UserRoleDetail[];
}

/**
 * The access token only carries `sub` (userId) — no companyId/branchId (PRD §2.1).
 * Every order-management/catalog endpoint requires those, so we resolve them
 * server-to-server from the same place the frontend does on load (§2.3).
 */
export async function resolveActiveRoleContext(accessToken: string): Promise<ActiveRoleContext | null> {
  let response: Response;
  try {
    response = await yuktiFetch("/auth/user-details", accessToken);
  } catch (error) {
    console.error("[userContext] /auth/user-details request failed:", error);
    return null;
  }

  if (!response.ok) {
    console.error("[userContext] /auth/user-details returned", response.status, await response.text());
    return null;
  }

  const data = (await response.json()) as UserDetailsResponse;
  const activeRole = data.userRoleDetails.find((role) => role.userRoleId === data.activeRoleId);
  if (!activeRole) {
    console.error("[userContext] no userRoleDetails entry matched activeRoleId", data.activeRoleId, data.userRoleDetails);
    return null;
  }

  return {
    userId: data.userId,
    companyId: activeRole.companyId,
    branchId: activeRole.branchId,
  };
}
