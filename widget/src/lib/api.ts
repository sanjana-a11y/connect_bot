import { getAccessToken } from "./auth";
import type { CartLineItem } from "./cart";

// Substituted at build time (esbuild.config.mjs `define`): `npm run dev`
// targets the local backend, `npm run build` targets the live Render deploy.
// Swap the Render URL there if the service is ever renamed or moved.
declare const __BACKEND_BASE_URL__: string;
const BACKEND_BASE_URL = __BACKEND_BASE_URL__;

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
  userId: number;
  companyId: number;
  branchId: number;
}

/** Repeated ERP codes the backend collapsed into one line, with the summed quantity. */
export interface DuplicateMerge {
  erpCode: string;
  occurrences: number;
  quantity: number;
}

/** One ERP code that matched more than one active product — the user picks which one. */
export interface ChoiceGroup {
  erpCode: string;
  quantity: number;
  options: CartLineItem[];
}

export interface ResolveErpCodesResult {
  matched: CartLineItem[];
  unmatched: { erpCode: string; reason: string }[];
  choices: ChoiceGroup[];
  duplicates: DuplicateMerge[];
  role: Role;
}

class ApiError extends Error {
  constructor(public status: number) {
    super(`backend request failed with status ${status}`);
  }
}

async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = await getAccessToken();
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

/**
 * The downloadable sample sheet. Served unauthenticated precisely so it can be
 * a plain <a href> — a link cannot attach the bearer token an API call needs.
 */
export function bulkTemplateUrl(): string {
  return `${BACKEND_BASE_URL}/bulk-template.xlsx`;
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
  /** Only lines whose rate contract is still active. */
  items: CartLineItem[];
  /** Lines dropped because their rate contract is gone or was replaced. */
  unavailable: { erpCode: string; reason: string }[];
  lines: LineStatus[];
  role: Role;
}

export async function getTransactionByDocNumber(docNumber: string): Promise<TransactionDetail> {
  return apiFetch<TransactionDetail>(`/transactions/${encodeURIComponent(docNumber)}`);
}

export interface TimelineStep {
  date: string | null;
  status: string;
  quantity: number;
  /** null when the backend couldn't cross-reference which product this schedule line belongs to. */
  itemName: string | null;
  erpCode: string | null;
  image: string[];
}

export interface PoTrackResult {
  docNumber: string;
  overallStatus: string;
  docNo: number;
  timeline: TimelineStep[];
}

export async function getPoTrack(docNumber: string): Promise<PoTrackResult> {
  return apiFetch<PoTrackResult>(`/transactions-track/${encodeURIComponent(docNumber)}`);
}

export async function resolveErpCodes(
  items: { erpCode: string; quantity: number }[],
): Promise<ResolveErpCodesResult> {
  return apiFetch<ResolveErpCodesResult>("/resolve/erp-codes", {
    method: "POST",
    body: JSON.stringify({ items }),
  });
}

export class BulkFileFormatError extends Error {
  constructor(
    public reason: string,
    public detectedHeaders?: string[],
  ) {
    super(reason);
  }
}

/**
 * Uploads a CSV/XLSX bulk-add file. Deliberately bypasses `apiFetch`: it
 * force-sets `Content-Type: application/json`, but a multipart body needs the
 * browser-generated boundary in that header instead.
 */
export async function resolveBulkFile(file: File): Promise<ResolveErpCodesResult> {
  const token = await getAccessToken();
  if (!token) throw new ApiError(401);

  const form = new FormData();
  form.append("file", file);

  const response = await fetch(`${BACKEND_BASE_URL}/resolve/bulk-file`, {
    method: "POST",
    ...(LOOPBACK_BACKEND ? { targetAddressSpace: "loopback" as const } : {}),
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });

  if (!response.ok) {
    if (response.status === 422) {
      const body = (await response.json()) as { error: string; detectedHeaders?: string[] };
      throw new BulkFileFormatError(body.error, body.detectedHeaders);
    }
    throw new ApiError(response.status);
  }

  return response.json() as Promise<ResolveErpCodesResult>;
}
