import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { IntentClassifier, type ExportedModel } from "./classifier.ts";

const load = (name: string) =>
  JSON.parse(readFileSync(new URL(`../modelo/${name}`, import.meta.url), "utf8"));

const model: ExportedModel = load("intent_nb.json");
const samples: { text: string; intent: string; probability: number }[] = load("parity_samples.json");
const classifier = new IntentClassifier(model);

test("matches scikit-learn on every exported sample", () => {
  for (const sample of samples) {
    const [best] = classifier.predictProba(sample.text);
    assert.equal(best.intent, sample.intent, sample.text);
    assert.ok(Math.abs(best.probability - sample.probability) < 1e-9, sample.text);
  }
});

test("returns null below the confidence threshold", () => {
  assert.equal(classifier.predict("hello", 0.9), null);
  assert.equal(classifier.predict("I need to talk to a human agent", 0.9)?.intent, "contact_human_agent");
});
