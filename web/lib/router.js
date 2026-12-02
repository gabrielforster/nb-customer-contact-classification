// Generated from ts/router.ts by scripts/build-web.mjs. Do not edit.
/**
 * Conversation layer in front of the classifier: decides, message by message, whether to
 * wait (small talk such as "Oi" or "Bom dia"), route the contact, ask for more detail,
 * or hand it to an LLM / human agent.
 */

import { IntentClassifier, tokenize,                 } from "./classifier.js";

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
