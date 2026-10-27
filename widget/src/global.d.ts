declare module "*.css" {
  const cssText: string;
  export default cssText;
}

// Chrome-only Local Network Access hint, not yet in lib.dom. Chrome treats
// localhost/127.0.0.1 as "loopback" — distinct from "local" (private LAN).
interface RequestInit {
  targetAddressSpace?: "public" | "private" | "local" | "loopback";
}

// The widget's public integration surface — see publicApi.ts.
interface Window {
  ConnectChatbot?: { resetChat: () => void; refreshCart: () => void };
}
