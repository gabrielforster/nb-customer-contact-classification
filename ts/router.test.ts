import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { IntentClassifier } from "./classifier.ts";
import { ContactRouter } from "./router.ts";

const model = JSON.parse(readFileSync(new URL("../modelo/intent_nb.json", import.meta.url), "utf8"));
const classifier = new IntentClassifier(model);

const talk = (messages: string[]) => {
  const router = new ContactRouter(classifier);
  return messages.map((m) => router.receive(m));
};

test("greetings are not scored; the request that follows is routed", () => {
  const [hi, goodMorning, request] = talk(["Hi", "Good morning!", "where can I download my bill"]);
  assert.equal(hi.kind, "small_talk");
  assert.equal(goodMorning.kind, "small_talk");
  assert.equal(request.kind, "routed");
  assert.equal(request.kind === "routed" && request.top[0].intent, "get_invoice");
});

test("greetings inside a request are ignored", () => {
  const [decision] = talk(["good morning, I want to talk to a human agent"]);
  assert.equal(decision.kind === "routed" && decision.text, "want to talk to human agent");
});

test("asks for more detail once, then scores the accumulated messages", () => {
  const [first, ok, second] = talk(["I need a copy of my invoice", "ok", "the one from last month"]);
  assert.equal(first.kind, "need_more");
  assert.equal(ok.kind, "small_talk");
  assert.equal(second.kind === "routed" && second.top[0].intent, "get_invoice");
});

test("hands off when still unsure after asking for more", () => {
  const decisions = talk(["my boleto expired, can you send another one?", "the bill for this month"]);
  assert.deepEqual(decisions.map((d) => d.kind), ["need_more", "handoff"]);
});

test("hands off when no word is known to the model", () => {
  const [decision] = talk(["xyzzy qwerty"]);
  assert.equal(decision.kind === "handoff" && decision.reason, "unknown_words");
});
