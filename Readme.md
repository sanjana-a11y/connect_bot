# Connect Chatbot

A chat widget for `connect.procmart.com`. A logged-in buyer can track purchase orders, reorder a past PO with editable quantities, or bulk-add items by ERP code. Everything ends with the right items in the cart. The bot never places an order.

## Project layout

| Folder | What it is |
| --- | --- |
| `widget/` | The chat widget (Preact + TypeScript), built into one script, `widget.js`. |
| `backend/` | The API the widget talks to (Hono + TypeScript). It calls the Procmart backend using the user's own session. |
| `docs/` | Integration notes for the portal team: [host-integration.md](docs/host-integration.md). |

## Requirements

- Node.js 20 or newer
- npm

## Run it locally

Install once in each folder:

```bash
cd backend && npm install
cd ../widget && npm install
```

Start the backend (runs on `http://localhost:8787`):

```bash
cd backend
npm run dev
```

Build the widget in watch mode. This build points at the local backend:

```bash
cd widget
npm run dev
```

The widget is written to `widget/dist/widget.js`.

### Trying it on the real site

The widget needs a real logged-in session, so it is tested on `connect.procmart.com` itself.

1. Log in to `connect.procmart.com`.
2. Run the backend and widget as above.
3. Load `widget/dist/widget.js` on the page, using the browser console or a userscript (Tampermonkey).

## Tests and checks

Run these in each folder (`backend/` and `widget/`):

```bash
npm test            # unit tests
npm run typecheck   # TypeScript check
```

## Build for deployment

```bash
cd widget && npm run build     # minified widget at widget/dist/widget.js
cd ../backend && npm run build && npm start
```

The production widget build points at the deployed backend. The address is set at the top of `widget/esbuild.config.mjs`; change it there if the service moves.

The backend also serves the widget at `/widget.js`, from `backend/public/widget.js`. Copy the built `widget/dist/widget.js` into `backend/public/` before deploying, then embed it with one tag:

```html
<script src="https://<backend-host>/widget.js"></script>
```

### Backend settings (all optional)

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `8787` | Port the backend listens on. |
| `YUKTI_BASE_URL` | `https://ai.procmart.com/api/v1` | The Procmart API the backend calls. |
| `MEDIA_BASE_URL` | `https://ai.procmart.com` | Where product images are loaded from. |

## How it works

- **Sign-in:** the widget gets an access token from the portal session cookie. There is no separate login.
- **Cart:** items are written to the browser's `procmart-cart` storage. The site's cart does not update on its own, so the widget sends the user to the cart page after an add, and also announces each change to the portal (see below).
- **Reorder:** only lines whose rate contract is still active are added. Others are listed as "Not added" with the reason.
- **Chat history:** the last 50 text messages are kept in the browser for 7 days, per user and role.
- **Abuse filter:** abusive messages are masked and never sent anywhere.

## Portal integration

The portal team adds three small things: load the script, call `window.ConnectChatbot.resetChat()` after a role switch, and sync the cart using the `connectchatbot:cart-updated` event and `window.ConnectChatbot.refreshCart()`. Details and code are in [docs/host-integration.md](docs/host-integration.md).
