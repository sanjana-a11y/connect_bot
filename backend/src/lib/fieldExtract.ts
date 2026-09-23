/**
 * Tolerant field extraction for upstream payloads whose exact key names are
 * not contracted anywhere. Each helper searches a set of plausible keys (and,
 * for names, nested objects) and returns a safe empty value on a miss, so a
 * shape change degrades the widget's cosmetics instead of breaking a flow.
 */

const MAX_DEPTH = 4;

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Breadth-first search for the first non-empty string whose key matches
 * `pattern` (and does not match `exclude`), looking through nested objects.
 */
export function deepFindString(source: unknown, pattern: RegExp, exclude?: RegExp): string {
  const queue: { value: unknown; depth: number }[] = [{ value: source, depth: 0 }];

  while (queue.length > 0) {
    const { value, depth } = queue.shift()!;
    if (!isRecord(value) || depth > MAX_DEPTH) continue;

    for (const [key, entry] of Object.entries(value)) {
      if (typeof entry === "string" && entry.trim() && pattern.test(key) && !exclude?.test(key)) {
        return entry.trim();
      }
    }
    for (const entry of Object.values(value)) {
      if (isRecord(entry)) queue.push({ value: entry, depth: depth + 1 });
    }
  }

  return "";
}

// `materialImage` is the confirmed product-image field on the catalog payload
// (absolute S3 URLs); the rest are fallbacks for the other shapes items can
// arrive in. Order matters — the first key that yields a URL wins. Deliberately
// excludes brand/category art (`brandLogo`, `categoryThumbnail`, …), which is
// decoration for a different entity, not a picture of this product.
const IMAGE_KEYS = [
  "materialImage",
  "materialImages",
  "image",
  "images",
  "productImage",
  "productImages",
  "thumbnailImage",
  "imageUrl",
  "imageUrls",
];

function imageUrlFrom(entry: unknown): string {
  if (typeof entry === "string") return entry.trim();
  if (isRecord(entry)) {
    for (const key of ["url", "imageUrl", "src", "path", "location"]) {
      const value = entry[key];
      if (typeof value === "string" && value.trim()) return value.trim();
    }
  }
  return "";
}

/**
 * Absolute-izes a media path. Upstream sometimes returns bucket-relative
 * paths; the widget renders inside connect.procmart.com, where a bare path
 * would resolve against the wrong origin.
 */
function absolutize(url: string, baseUrl: string): string {
  if (/^(https?:)?\/\//i.test(url) || url.startsWith("data:")) return url;
  return `${baseUrl.replace(/\/+$/, "")}/${url.replace(/^\/+/, "")}`;
}

/**
 * Collects product image URLs from whichever of the candidate keys the
 * upstream item actually carries, accepting string, string[], or [{ url }].
 */
export function toImageUrls(product: Record<string, unknown>): string[] {
  const baseUrl = process.env.MEDIA_BASE_URL ?? "https://ai.procmart.com";
  const urls: string[] = [];

  for (const key of IMAGE_KEYS) {
    const raw = product[key];
    if (raw === undefined || raw === null) continue;

    for (const entry of Array.isArray(raw) ? raw : [raw]) {
      const url = imageUrlFrom(entry);
      if (url) urls.push(absolutize(url, baseUrl));
    }
    if (urls.length > 0) break;
  }

  return urls;
}

/** Display name for the signed-in buyer, e.g. "Rohit Sharma". */
export function extractPersonName(source: Record<string, unknown>): string {
  const exclude = /company|brand|category|branch|role|product|file|bank|city|state|country/i;
  const direct = deepFindString(source, /^(full_?name|display_?name|user_?name|name)$/i, exclude);
  if (direct) return direct;

  const first = deepFindString(source, /^first_?name$/i, exclude);
  const last = deepFindString(source, /^last_?name$/i, exclude);
  return [first, last].filter(Boolean).join(" ");
}

const LINE_ITEM_KEYS = [
  "products",
  "items",
  "poItems",
  "lineItems",
  "poProducts",
  "productDetails",
  "poItemDetails",
  "poLineItems",
];

const LINE_ITEM_MARKERS = ["companyERPCode", "erpCode", "materialId", "productName", "unitPrice", "qty"];

function looksLikeLineItem(row: Record<string, unknown>): boolean {
  return LINE_ITEM_MARKERS.some((marker) => marker in row);
}

/**
 * Locates a document's line-item array. The PO detail payload doesn't always
 * put them under `products` (and a short array there can sit alongside the
 * full list under another key), so known keys are tried first and otherwise
 * the longest array that actually looks like line items wins. Returns the key
 * it used so the choice can be logged and verified.
 */
export function findLineItems(data: Record<string, unknown>): { key: string; rows: Record<string, unknown>[] } {
  const candidates: { key: string; rows: Record<string, unknown>[] }[] = [];

  for (const [key, value] of Object.entries(data)) {
    if (!Array.isArray(value) || value.length === 0) continue;
    const rows = value.filter(isRecord);
    if (rows.length === value.length && looksLikeLineItem(rows[0])) candidates.push({ key, rows });
  }

  if (candidates.length === 0) return { key: "", rows: [] };

  // A known key wins ties, but never at the cost of dropping rows: if another
  // key carries strictly more line items, that is the real list.
  const longest = candidates.reduce((a, b) => (b.rows.length > a.rows.length ? b : a));
  const preferred = LINE_ITEM_KEYS.map((key) => candidates.find((c) => c.key === key)).find(Boolean);
  return preferred && preferred.rows.length >= longest.rows.length ? preferred : longest;
}

/**
 * Per-line fulfilment status (dispatched / delivered / pending). Field names
 * on PO line items are not contracted, so a set of plausible keys is tried.
 */
export function extractLineStatus(product: Record<string, unknown>): string {
  return deepFindString(
    product,
    /^(line_?status|item_?status|dispatch_?status|delivery_?status|status_?log|status)$/i,
  );
}

/** First finite number among `keys`, or undefined when none are present. */
export function pickNumber(source: Record<string, unknown>, keys: string[]): number | undefined {
  for (const key of keys) {
    const value = source[key];
    if (typeof value === "number" && Number.isFinite(value)) return value;
    if (typeof value === "string" && value.trim() && Number.isFinite(Number(value))) return Number(value);
  }
  return undefined;
}

export function extractDispatchedQuantity(product: Record<string, unknown>): number | undefined {
  return pickNumber(product, [
    "dispatchedQty",
    "dispatchQty",
    "dispatchedQuantity",
    "deliveredQty",
    "deliveredQuantity",
    "receivedQty",
    "receivedQuantity",
  ]);
}

/** Display name for the buyer's active company. */
export function extractCompanyName(source: Record<string, unknown>): string {
  return deepFindString(source, /^company_?name$/i) || deepFindString(source, /company.*name|name.*company/i);
}
