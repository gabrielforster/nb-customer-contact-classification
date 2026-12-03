// Generated from ts/router.ts by scripts/build-web.mjs. Do not edit.
/**
 * Conversation layer in front of the classifier: decides, message by message, whether to
 * wait (small talk such as "Hi" or "Good morning"), route the contact, ask for more detail,
 * or hand it to an LLM / human agent.
 */

import { IntentClassifier, tokenize,                 } from "./classifier.js";

/**
 * Greetings, thanks and acknowledgements (English, like the model). They carry no intent,
 * so they are removed before scoring; a message made only of them is not scored at all.
 */
export const SMALL_TALK = new Set([
  "hi", "hii", "hello", "hey", "hiya", "howdy", "greetings",
  "good", "morning", "afternoon", "evening", "day",
  "thanks", "thank", "you", "thx", "ty", "cheers",
  "ok", "okay", "yes", "yeah", "yep", "sure", "great", "cool", "please", "pls",
]);

                      
                                                                                   
                          
                                                                                  
                                                          
                                                  
                                                       
                                             
                                                                                                     

                                
                                                   
                     
 

export class ContactRouter {
  threshold        ;
                   classifier                  ;
          content           = [];
          askedForMore = false;

  constructor(classifier                  , options                = {}) {
    this.classifier = classifier;
    this.threshold = options.threshold ?? 0.9;
  }

  /** Start a new conversation. */
  reset()       {
    this.content = [];
    this.askedForMore = false;
  }

  /** The text that is actually scored: every customer message so far, without small talk. */
  get scoredText()         {
    return this.content.join(" ");
  }

  receive(message        )           {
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
