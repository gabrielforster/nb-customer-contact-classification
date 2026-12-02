// Generated from ts/classifier.ts by scripts/build-web.mjs. Do not edit.
/**
 * Multinomial Naive Bayes scorer for a model exported by the notebook (modelo/intent_nb.json).
 * Reproduces scikit-learn's CountVectorizer (default settings) + MultinomialNB(fit_prior=True).
 */

                                
                
                    
                       
                        
                                                    
                                      
                                                        
                                      
 

                               
               
                                                                                   
                 
 

                             
                 
                      
 

// CountVectorizer's default token_pattern is (?u)\b\w\w+\b: runs of 2+ word characters.
const TOKEN = /[\p{L}\p{N}_]{2,}/gu;

export function tokenize(text        )           {
  return text.toLowerCase().match(TOKEN) ?? [];
}

export class IntentClassifier {
           classes          ;
                   index                     ;
                   logPrior          ;
  /** logProb[c][w] = log P(word w | class c), with Laplace/Lidstone smoothing. */
                   logProb                ;

  constructor(model               ) {
    this.classes = model.classes;
    this.index = new Map(model.vocabulary.map((word, i) => [word, i]));

    const total = model.classCounts.reduce((a, b) => a + b, 0);
    this.logPrior = model.classCounts.map((n) => Math.log(n) - Math.log(total));

    const vocabSize = model.vocabulary.length;
    this.logProb = model.featureCounts.map((pairs) => {
      const counts = new Float64Array(vocabSize).fill(model.alpha);
      for (const [word, count] of pairs) counts[word] += count;
      const logTotal = Math.log(counts.reduce((a, b) => a + b, 0));
      return counts.map((c) => Math.log(c) - logTotal);
    });
  }

  /** Tokens of the text that the model has seen in training (the only ones that count). */
  knownWords(text        )           {
    return tokenize(text).filter((w) => this.index.has(w));
  }

  /** How much each known word pushes the decision toward `intent` instead of `rival`. */
  explain(text        , intent        , rival        )                 {
    const c = this.classes.indexOf(intent);
    const r = this.classes.indexOf(rival);
    return this.knownWords(text).map((word) => {
      const w = this.index.get(word) ;
      return { word, weight: this.logProb[c][w] - this.logProb[r][w] };
    });
  }

  /** All intents with their probability, most likely first. */
  predictProba(text        )               {
    const words = tokenize(text)
      .map((w) => this.index.get(w))
      .filter((i)              => i !== undefined);

    const scores = this.logPrior.map((prior, c) =>
      words.reduce((sum, w) => sum + this.logProb[c][w], prior),
    );
    const max = Math.max(...scores);
    const exp = scores.map((s) => Math.exp(s - max));
    const norm = exp.reduce((a, b) => a + b, 0);

    return this.classes
      .map((intent, c) => ({ intent, probability: exp[c] / norm }))
      .sort((a, b) => b.probability - a.probability);
  }

  /**
   * Most likely intent, or null when the model is not confident enough
   * (hand the message to an LLM or a human instead).
   */
  predict(text        , minConfidence = 0)                    {
    const best = this.predictProba(text)[0];
    return best.probability >= minConfidence ? best : null;
  }
}
