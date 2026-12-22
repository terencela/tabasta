// Bundles Anthropic's official library into extension/src/vendor/claude.js, the only file here that isn't written by hand.
import { build } from "esbuild";
await build({ entryPoints: ["scripts/claude-entry.mjs"], bundle: true, format: "esm", platform: "browser", target: "chrome116", minify: true, legalComments: "none", outfile: "extension/src/vendor/claude.js" });
