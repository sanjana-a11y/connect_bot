import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { transactionsRoute } from "./routes/transactions.js";
import { resolveErpCodesRoute } from "./routes/resolveErpCodes.js";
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

app.route("/me", profileRoute);
app.route("/transactions", transactionsRoute);
app.route("/resolve/erp-codes", resolveErpCodesRoute);

const port = Number(process.env.PORT ?? 8787);

serve({ fetch: app.fetch, port }, (info) => {
  console.log(`backend listening on http://localhost:${info.port}`);
});
