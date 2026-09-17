import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { transactionsRoute } from "./routes/transactions.js";
import { resolveErpCodesRoute } from "./routes/resolveErpCodes.js";

const app = new Hono();

app.use(
  "*",
  cors({
    origin: "https://connect.procmart.com",
    allowHeaders: ["Content-Type", "Authorization"],
    allowMethods: ["GET", "POST"],
    credentials: true,
  }),
);

app.route("/transactions", transactionsRoute);
app.route("/resolve/erp-codes", resolveErpCodesRoute);

const port = Number(process.env.PORT ?? 8787);

serve({ fetch: app.fetch, port }, (info) => {
  console.log(`backend listening on http://localhost:${info.port}`);
});
