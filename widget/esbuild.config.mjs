import { build, context } from "esbuild";

const watch = process.argv.includes("--watch");

// `npm run dev` (watch mode) targets the local backend; `npm run build`
// (the deploy build) targets the live Render deploy. See src/lib/api.ts.
const PROD_BACKEND_URL = "https://connect-bot-l5pl.onrender.com";
const DEV_BACKEND_URL = "http://localhost:8787";

const options = {
  entryPoints: ["src/main.tsx"],
  bundle: true,
  minify: !watch,
  sourcemap: watch,
  outfile: "dist/widget.js",
  format: "iife",
  target: ["es2020"],
  jsx: "automatic",
  jsxImportSource: "preact",
  loader: { ".css": "text" },
  define: {
    __BACKEND_BASE_URL__: JSON.stringify(watch ? DEV_BACKEND_URL : PROD_BACKEND_URL),
  },
};

if (watch) {
  const ctx = await context(options);
  await ctx.watch();
  console.log("watching for changes...");
} else {
  await build(options);
  console.log("built dist/widget.js");
}
