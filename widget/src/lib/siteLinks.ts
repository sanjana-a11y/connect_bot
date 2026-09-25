// Confirmed live: the site's own PO tracking page is keyed by `docNo`
// (the raw numeric doc number), not by buyerPOId or the friendly clientPONum —
// e.g. https://connect.procmart.com/order-management/po-tracking?poId=142770073836028
// The query param is named `poId` but the value that belongs there is `docNo`.
const PO_TRACKING_PATH = "/order-management/po-tracking";

export function poTrackingUrl(docNo: number): string {
  return `${PO_TRACKING_PATH}?poId=${docNo}`;
}
