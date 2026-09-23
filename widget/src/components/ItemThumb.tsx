import { useState } from "preact/hooks";

/**
 * Real product image from the rate contract / PO line. Falls back to the ERP
 * code when the item has no image or the URL fails to load, so a broken or
 * relative image URL degrades to a readable tile instead of an empty box.
 */
export function ItemThumb({ image, erpCode }: { image: string[]; erpCode: string }) {
  const [failed, setFailed] = useState(false);
  const src = image?.[0];

  if (!src || failed) {
    return <span class="pm-item-thumb">{erpCode.replace("ERP-", "")}</span>;
  }

  return (
    <img
      class="pm-item-thumb"
      src={src}
      alt=""
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => {
        // TEMP DIAGNOSTIC: distinguishes "backend sent no URL" from "URL was
        // sent but the browser refused it" (CSP, 403, bad host). Remove once
        // product images are confirmed working end to end.
        console.warn("[connect-chatbot] product image failed to load:", src);
        setFailed(true);
      }}
    />
  );
}
