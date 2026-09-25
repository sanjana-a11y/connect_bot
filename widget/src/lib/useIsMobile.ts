import { useEffect, useState } from "preact/hooks";

/** Matches the CSS breakpoint in styles.css that switches the panel to fullscreen. */
export const MOBILE_BREAKPOINT_PX = 520;

/** Drives the header's close-vs-collapse icon off the same breakpoint the fullscreen CSS uses, so the two never disagree. */
export function useIsMobile(): boolean {
  const query = `(max-width: ${MOBILE_BREAKPOINT_PX}px)`;
  const [isMobile, setIsMobile] = useState(() => window.matchMedia(query).matches);

  useEffect(() => {
    const mql = window.matchMedia(query);
    const onChange = () => setIsMobile(mql.matches);
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return isMobile;
}
