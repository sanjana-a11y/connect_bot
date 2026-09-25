import { Hono } from "hono";
import { requireAuth, type AuthVariables } from "../middleware/auth.js";
import { resolveActiveRoleContext } from "../lib/userContext.js";
import { resolveErpCodeItems, type UnmatchedItem } from "../lib/erpResolve.js";
import { parseBulkFile } from "../lib/bulkFileParse.js";

export const resolveBulkFileRoute = new Hono<{ Variables: AuthVariables }>();

resolveBulkFileRoute.use("*", requireAuth);

const MAX_FILE_BYTES = 5 * 1024 * 1024;

resolveBulkFileRoute.post("/", async (c) => {
  const accessToken = c.get("accessToken");

  const form = await c.req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) {
    return c.json({ error: "no_file_provided" }, 400);
  }
  if (file.size > MAX_FILE_BYTES) {
    return c.json({ error: "file_too_large" }, 400);
  }

  const buffer = await file.arrayBuffer();
  const parsed = await parseBulkFile(buffer, file.name);
  if (!parsed.ok) {
    return c.json({ error: parsed.reason, detectedHeaders: "detectedHeaders" in parsed ? parsed.detectedHeaders : undefined }, 422);
  }

  const context = await resolveActiveRoleContext(accessToken);
  if (!context) {
    return c.json({ error: "could_not_resolve_company_context" }, 502);
  }

  const { matched, unmatched, choices, duplicates } = await resolveErpCodeItems(parsed.items, context, accessToken);

  // Structural row problems (blank code, bad quantity) surface next to
  // resolution failures (unknown code, inactive contract) in one list — the
  // widget renders both the same way, just with a different reason label.
  const fileRowUnmatched: UnmatchedItem[] = parsed.rowErrors.map((e) => ({ erpCode: e.erpCode, reason: e.reason }));

  return c.json({
    matched,
    unmatched: [...fileRowUnmatched, ...unmatched],
    choices,
    duplicates,
    role: { companyId: context.companyId, branchId: context.branchId },
  });
});
