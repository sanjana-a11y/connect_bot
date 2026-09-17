import { readAccessToken } from "./auth";
import type { CartLineItem } from "./cart";

// TODO: point this at the deployed backend before production embed.
const BACKEND_BASE_URL = "http://localhost:8787";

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

export async function getActiveTransactions(): Promise<Transaction[]> {
  const data = await apiFetch<{ transactions: Transaction[] }>("/transactions/active");
  return data.transactions;
}

export async function getTransactionByDocNumber(
  docNumber: string,
): Promise<{ items: CartLineItem[]; role: Role }> {
  return apiFetch<{ docNumber: string; items: CartLineItem[]; role: Role }>(
    `/transactions/${encodeURIComponent(docNumber)}`,
  );
}

export async function resolveErpCodes(
  items: { erpCode: string; quantity: number }[],
): Promise<ResolveErpCodesResult> {
  return apiFetch<ResolveErpCodesResult>("/resolve/erp-codes", {
    method: "POST",
    body: JSON.stringify({ items }),
  });
}
