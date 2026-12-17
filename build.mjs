import fs from "node:fs";
import { execFileSync } from "node:child_process";

execFileSync(process.execPath, ["--check", "src/core/triage-core.js"], { stdio: "inherit" });
execFileSync(process.execPath, ["--check", "src/core/visual-book-core.js"], { stdio: "inherit" });
execFileSync(process.execPath, ["--check", "src/core/command-center-core.js"], { stdio: "inherit" });
execFileSync(process.execPath, ["--check", "src/command-center-view.js"], { stdio: "inherit" });
execFileSync(process.execPath, ["--check", "src/research-radar-view.js"], { stdio: "inherit" });
execFileSync(process.execPath, ["--check", "src/main.js"], { stdio: "inherit" });

const coreSrc = fs.readFileSync("src/core/triage-core.js", "utf8");
const vbSrc = fs.readFileSync("src/core/visual-book-core.js", "utf8");
const ccSrc = fs.readFileSync("src/core/command-center-core.js", "utf8");
const ccViewSrc = fs.readFileSync("src/command-center-view.js", "utf8");
const radarViewSrc = fs.readFileSync("src/research-radar-view.js", "utf8");
const mainSrc = fs.readFileSync("src/main.js", "utf8");

const bundled = [
  "/* Taxonomy PDF Triage for Obsidian (MIT) — bundled build */",
  "const TriageCore = (() => {",
  "  const module = { exports: {} };",
  coreSrc,
  "  return module.exports;",
  "})();",
  "",
  "const VisualBookCore = (() => {",
  "  const module = { exports: {} };",
  vbSrc,
  "  return module.exports;",
  "})();",
  "",
  "const ResearcherCommandCenterCore = (() => {",
  "  const module = { exports: {} };",
  ccSrc,
  "  return module.exports;",
  "})();",
  "const CommandCenterCore = ResearcherCommandCenterCore;",
  "",
  "const { createCommandCenterViewClass } = (() => {",
  "  const module = { exports: {} };",
  ccViewSrc,
  "  return module.exports;",
  "})();",
  "",
  "const { createResearchRadarViewClass } = (() => {",
  "  const module = { exports: {} };",
  radarViewSrc,
  "  return module.exports;",
  "})();",
  "",
  mainSrc,
].join("\n");

fs.writeFileSync("main.js", bundled, "utf8");
execFileSync(process.execPath, ["--check", "main.js"], { stdio: "inherit" });
console.log("[build] Built and syntax-checked main.js (" + bundled.length + " bytes)");
