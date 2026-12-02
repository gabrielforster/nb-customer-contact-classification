import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { MODULES, buildModule } from "../scripts/build-web.mjs";

test("web/lib is up to date with ts/ (run npm run build:web)", () => {
  for (const name of MODULES) {
    const built = readFileSync(new URL(`../web/lib/${name}.js`, import.meta.url), "utf8");
    assert.equal(built, buildModule(name), name);
  }
});
