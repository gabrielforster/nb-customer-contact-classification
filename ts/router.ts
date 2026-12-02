/**
 * Conversation layer in front of the classifier: decides, message by message, whether to
 * wait (small talk such as "Oi" or "Bom dia"), route the contact, ask for more detail,
 * or hand it to an LLM / human agent.
 */

import { IntentClassifier, tokenize, type Prediction } from "./classifier.ts";

/**
 * Greetings, thanks and acknowledgements in Portuguese and English. They carry no intent,
 * so they are removed before scoring; a message made only of them is not scored at all.
 */
export const SMALL_TALK = new Set([
  // pt
  "oi", "oii", "oie", "ola", "olá", "opa", "eai", "aí", "ai", "alo", "alô",
  "bom", "boa", "dia", "tarde", "noite", "tudo", "bem", "td", "bm", "beleza", "blz",
  "obrigado", "obrigada", "obg", "brigado", "valeu", "vlw", "ok", "okay", "certo",
  "sim", "isso", "tá", "ta", "joia", "jóia", "por", "favor", "pf", "pfv",
  // en
  "hi", "hii", "hello", "hey", "hiya", "good", "morning", "afternoon", "evening",
  "thanks", "thank", "you", "thx", "ty", "yes", "yeah", "yep", "please", "pls",
]);

export type Decision =
  /** Only small talk so far: nothing to score, wait for the customer's request. */
  | { kind: "small_talk" }
  /** Scored, but below the threshold: ask the customer for more detail (once). */
  | { kind: "need_more"; text: string; top: Prediction[] }
  /** Confident: route to the predicted intent. */
  | { kind: "routed"; text: string; top: Prediction[] }
  /** Hand off to an LLM or a human agent. */
  | { kind: "handoff"; reason: "low_confidence" | "unknown_words"; text: string; top: Prediction[] };

export interface RouterOptions {
  /** Minimum probability to route without help. */
  threshold?: number;
}

export class ContactRouter {
  threshold: number;
  private readonly classifier: IntentClassifier;
  private content: string[] = [];
  private askedForMore = false;

  constructor(classifier: IntentClassifier, options: RouterOptions = {}) {
    this.classifier = classifier;
    this.threshold = options.threshold ?? 0.9;
  }

  /** Start a new conversation. */
  reset(): void {
    this.content = [];
    this.askedForMore = false;
  }

  /** The text that is actually scored: every customer message so far, without small talk. */
  get scoredText(): string {
    return this.content.join(" ");
  }

  receive(message: string): Decision {
    const words = tokenize(message).filter((w) => !SMALL_TALK.has(w));
    if (words.length === 0) return { kind: "small_talk" };
    this.content.push(...words);

    const text = this.scoredText;
    const top = this.classifier.predictProba(text);
    if (this.classifier.knownWords(text).length === 0) {
      return { kind: "handoff", reason: "unknown_words", text, top };
    }
    if (top[0].probability >= this.threshold) return { kind: "routed", text, top };
    if (!this.askedForMore) {
      this.askedForMore = true;
      return { kind: "need_more", text, top };
    }
    return { kind: "handoff", reason: "low_confidence", text, top };
  }
}
