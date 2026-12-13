import fs from "node:fs";
import { execFileSync } from "node:child_process";

execFileSync(process.execPath, ["--check", "src/core/triage-core.js"], { stdio: "inherit" });
execFileSync(process.execPath, ["--check", "src/main.js"], { stdio: "inherit" });

const coreSrc = fs.readFileSync("src/core/triage-core.js", "utf8");
const mainSrc = fs.readFileSync("src/main.js", "utf8");

const banner = [
  "/* Taxonomy PDF Triage for Obsidian (MIT) — bundled build */",
  "const TriageCore = (() => {",
  "  const module = { exports: {} };",
].join("\n");

const bundled = [
  banner,
  coreSrc,
  "  return module.exports;",
  "})();",
  "",
  mainSrc,
].join("\n");

fs.writeFileSync("main.js", bundled, "utf8");
execFileSync(process.execPath, ["--check", "main.js"], { stdio: "inherit" });
console.log("[build] Built and syntax-checked main.js (" + bundled.length + " bytes)");
