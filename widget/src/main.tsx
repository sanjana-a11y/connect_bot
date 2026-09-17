import { render } from "preact";
import { ChatPanel } from "./components/ChatPanel";
import cssText from "./styles.css";

function mount(): void {
  const style = document.createElement("style");
  style.textContent = cssText;
  document.head.appendChild(style);

  const root = document.createElement("div");
  root.className = "connect-chatbot-root";
  document.body.appendChild(root);

  render(<ChatPanel />, root);
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", mount);
} else {
  mount();
}
