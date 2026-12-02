// Turns the TypeScript sources into plain JS modules for the browser preview (web/lib/).
// Uses Node's built-in type stripping, so there is no bundler or compiler to install.
import { readFileSync, writeFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";

export const MODULES = ["classifier", "router"];

const root = new URL("../", import.meta.url);

export function buildModule(name) {
  const source = readFileSync(new URL(`ts/${name}.ts`, root), "utf8");
  const js = stripTypeScriptTypes(source).replaceAll(/from "\.\/(\w+)\.ts"/g, 'from "./$1.js"');
  return `// Generated from ts/${name}.ts by scripts/build-web.mjs. Do not edit.\n${js}`;
}

if (import.meta.main) {
  for (const name of MODULES) {
    writeFileSync(new URL(`web/lib/${name}.js`, root), buildModule(name));
  }
}
