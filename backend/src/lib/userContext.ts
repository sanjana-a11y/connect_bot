import { yuktiFetch } from "./aiProcmartClient.js";
import { extractCompanyName, extractPersonName } from "./fieldExtract.js";

export interface ActiveRoleContext {
  userId: number;
  companyId: number;
  branchId: number;
  userName: string;
  companyName: string;
}

interface UserRoleDetail {
  userRoleId: number;
  companyId: number;
  branchId: number;
  [key: string]: unknown;
}

interface UserDetailsResponse {
  userId: number;
  activeRoleId: number;
  userRoleDetails: UserRoleDetail[];
  [key: string]: unknown;
}

/**
 * The access token only carries `sub` (userId) — no companyId/branchId (PRD §2.1).
 * Every order-management/catalog endpoint requires those, so we resolve them
 * server-to-server from the same place the frontend does on load (§2.3). The
 * same call also carries the display name and company shown in the widget.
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

  // The display-name/company keys on /auth/user-details are not contracted
  // anywhere, so they are searched for rather than assumed. On a miss we log
  // the payload's KEY NAMES only — never its values, since this response
  // carries personal data — so the real names can be pinned down from a live
  // session. A miss is cosmetic: the widget just greets without a name.
  const userName = extractPersonName(data);
  const companyName = extractCompanyName(activeRole) || extractCompanyName(data);
  if (!userName || !companyName) {
    console.warn("[userContext] display name/company not found — available keys:", {
      user: Object.keys(data),
      activeRole: Object.keys(activeRole),
    });
  }

  return {
    userId: data.userId,
    companyId: activeRole.companyId,
    branchId: activeRole.branchId,
    userName,
    companyName,
  };
}
