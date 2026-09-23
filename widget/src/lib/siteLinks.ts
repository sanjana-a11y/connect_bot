// The site's order-flow page is keyed by requirement id + PO id, e.g.
// /order-management/order-flow?reqId=444992&POId=374731 — not by the printed
// doc number, which is why both ids come back from the detail endpoint.
const ORDER_FLOW_PATH = "/order-management/order-flow";

export function orderFlowUrl(buyerPOId: number, reqId: number | null): string {
  const params = new URLSearchParams();
  if (reqId !== null) params.set("reqId", String(reqId));
  params.set("POId", String(buyerPOId));
  return `${ORDER_FLOW_PATH}?${params}`;
}
