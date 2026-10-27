import { render } from "preact";
import { ChatPanel } from "./components/ChatPanel";
import { publicApi } from "./lib/publicApi";
import layoutCss from "./styles.css";
import launcherCss from "./styles-launcher.css";
import messagesCss from "./styles-messages.css";
import cardsCss from "./styles-cards.css";
import itemPreviewCss from "./styles-item-preview.css";
import composerCss from "./styles-composer.css";
import cartPillCss from "./styles-cart-pill.css";
import cartDockCss from "./styles-cart-dock.css";
import animationsCss from "./styles-animations.css";

// Noto Sans is the design system's type family, loaded the same way the
// design file's <helmet> does. `display=swap` keeps the widget readable in
// the host page's fallback font until it arrives.
function loadFont(): void {
  const preconnect = document.createElement("link");
  preconnect.rel = "preconnect";
  preconnect.href = "https://fonts.gstatic.com";
  preconnect.crossOrigin = "anonymous";

  const stylesheet = document.createElement("link");
  stylesheet.rel = "stylesheet";
  stylesheet.href = "https://fonts.googleapis.com/css2?family=Noto+Sans:wght@400;500;600;700&display=swap";

  document.head.append(preconnect, stylesheet);
}

function mount(): void {
  loadFont();

  const style = document.createElement("style");
  style.textContent = [
    layoutCss,
    launcherCss,
    messagesCss,
    cardsCss,
    itemPreviewCss,
    composerCss,
    cartPillCss,
    cartDockCss,
    animationsCss,
  ].join("\n");
  document.head.appendChild(style);

  const root = document.createElement("div");
  root.className = "connect-chatbot-root";
  document.body.appendChild(root);

  render(<ChatPanel />, root);

  // Documented integration point for the host page — see publicApi.ts for
  // why resetting on role switch is the host's call to make, not ours.
  window.ConnectChatbot = publicApi;
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", mount);
} else {
  mount();
}
