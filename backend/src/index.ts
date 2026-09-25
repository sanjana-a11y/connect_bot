import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { transactionsRoute } from "./routes/transactions.js";
import { poTrackRoute } from "./routes/poTrackRoute.js";
import { resolveErpCodesRoute } from "./routes/resolveErpCodes.js";
import { resolveBulkFileRoute } from "./routes/resolveBulkFile.js";
import { bulkTemplateRoute } from "./routes/bulkTemplate.js";
import { profileRoute } from "./routes/profile.js";

const app = new Hono();

// Chrome's Private/Local Network Access preflight: a request from an HTTPS
// page to localhost is only allowed if the server opts in explicitly. Runs
// outermost so the header lands on the CORS middleware's preflight response.
// Only relevant to local testing against the live site.
app.use("*", async (c, next) => {
  await next();
  if (c.req.header("Access-Control-Request-Private-Network")) {
    c.res.headers.set("Access-Control-Allow-Private-Network", "true");
  }
});

app.use(
  "*",
  cors({
    origin: "https://connect.procmart.com",
    allowHeaders: ["Content-Type", "Authorization"],
    allowMethods: ["GET", "POST"],
    credentials: true,
  }),
);

// Serves the built widget bundle from the same origin/deploy as the API, so
// the embed is a single script tag with nothing else to host separately:
// <script src="https://<this-deploy>/widget.js"></script>. Not a CORS
// concern — a <script src> load isn't a CORS-mode request.
app.use("/widget.js", serveStatic({ path: "./public/widget.js" }));

app.route("/me", profileRoute);
app.route("/transactions", transactionsRoute);
app.route("/transactions-track", poTrackRoute);
app.route("/resolve/erp-codes", resolveErpCodesRoute);
app.route("/resolve/bulk-file", resolveBulkFileRoute);
app.route("/bulk-template.xlsx", bulkTemplateRoute);

const port = Number(process.env.PORT ?? 8787);

serve({ fetch: app.fetch, port }, (info) => {
  console.log(`backend listening on http://localhost:${info.port}`);
});
