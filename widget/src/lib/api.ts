import { readAccessToken } from "./auth";
import type { CartLineItem } from "./cart";

// Demo/test deploy on Render. Swap this if the service is ever renamed or
// moved to a different host — see the Render dashboard for the live URL.
const BACKEND_BASE_URL = "https://connect-bot-l5pl.onrender.com";

// Chrome's Local Network Access blocks requests from an HTTPS page to
// localhost unless they declare the address space they target. Chrome scores
// localhost/127.0.0.1 as "loopback" — marking it "local" (private LAN) is
// rejected outright. Only meaningful while the backend runs on localhost
// during testing; a deployed HTTPS backend is public and must not be flagged.
const LOOPBACK_BACKEND = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(?::|\/|$)/i.test(BACKEND_BASE_URL);

export interface Transaction {
  docNumber: string;
  status: string;
  date: string;
  itemCount: number;
  totalValue: number;
}

export interface Role {
  companyId: number;
  branchId: number;
}

export interface UserProfile {
  name: string;
  companyName: string;
}

export interface ResolveErpCodesResult {
  matched: CartLineItem[];
  unmatched: { erpCode: string; reason: string }[];
  role: Role;
}

class ApiError extends Error {
  constructor(public status: number) {
    super(`backend request failed with status ${status}`);
  }
}

async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = readAccessToken();
  if (!token) {
    throw new ApiError(401);
  }

  const response = await fetch(`${BACKEND_BASE_URL}${path}`, {
    ...init,
    ...(LOOPBACK_BACKEND ? { targetAddressSpace: "loopback" as const } : {}),
    headers: {
      ...init.headers,
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
  });

  if (!response.ok) {
    throw new ApiError(response.status);
  }

  return response.json() as Promise<T>;
}

export function isAuthError(error: unknown): boolean {
  return error instanceof ApiError && error.status === 401;
}

export async function getUserProfile(): Promise<UserProfile> {
  return apiFetch<UserProfile>("/me");
}

export async function getActiveTransactions(
  page = 1,
): Promise<{ transactions: Transaction[]; hasMore: boolean }> {
  return apiFetch<{ transactions: Transaction[]; hasMore: boolean }>(`/transactions/active?page=${page}`);
}

/** Per-line detail beyond the cart schema, parallel to `items` by index. */
export interface LineStatus {
  /** Numeric status from the PO line; the label mapping is not known yet. */
  statusId: number | null;
  status: string;
  dispatchedQuantity: number | null;
  amountWithTax: number | null;
}

export interface TransactionDetail {
  docNumber: string;
  buyerPOId: number;
  reqId: number | null;
  items: CartLineItem[];
  lines: LineStatus[];
  role: Role;
}

export async function getTransactionByDocNumber(docNumber: string): Promise<TransactionDetail> {
  return apiFetch<TransactionDetail>(`/transactions/${encodeURIComponent(docNumber)}`);
}

export async function resolveErpCodes(
  items: { erpCode: string; quantity: number }[],
): Promise<ResolveErpCodesResult> {
  return apiFetch<ResolveErpCodesResult>("/resolve/erp-codes", {
    method: "POST",
    body: JSON.stringify({ items }),
  });
}
