import { build, context } from "esbuild";

const watch = process.argv.includes("--watch");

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
};

if (watch) {
  const ctx = await context(options);
  await ctx.watch();
  console.log("watching for changes...");
} else {
  await build(options);
  console.log("built dist/widget.js");
}
