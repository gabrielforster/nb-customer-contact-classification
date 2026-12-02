# Classificação de contatos de clientes com Naive Bayes

Trabalho individual de Aprendizado de Máquina. O **Naive Bayes Multinomial** lê a mensagem de um cliente
e prevê a intenção do contato (27 intenções, por exemplo `get_invoice`, `track_order` ou
`contact_human_agent`), para encaminhar o atendimento ao setor certo.

A entrega é o notebook [`classificacao_contatos_naive_bayes.ipynb`](classificacao_contatos_naive_bayes.ipynb).
Ele reúne a explicação do algoritmo (com um exemplo calculado à mão), o código, os resultados, as
considerações finais e as referências.

## Resultado

| Modelo | Acurácia | F1 macro |
|---|---|---|
| Baseline (sempre a intenção mais frequente) | 4,1% | 0,3% |
| Naive Bayes Multinomial (α = 0,1) | 99,1% | 99,0% |

O dataset é sintético e bem comportado, então o resultado é otimista. O notebook mostra os limites na
prática: a ordem das palavras é ignorada e o modelo fica confiante demais com mensagens fora do escopo.

## Dados

*Bitext Customer Support LLM Chatbot Training Dataset* (Bitext, 2023), licença CDLA-Sharing-1.0:
<https://huggingface.co/datasets/bitext/Bitext-customer-support-llm-chatbot-training-dataset>.
O notebook baixa o CSV para `data/` na primeira execução (a pasta não é versionada).

## Como executar

Requer Python 3.12.

```bash
python3.12 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/jupyter notebook classificacao_contatos_naive_bayes.ipynb
```

Para reexecutar tudo sem abrir o navegador:

```bash
.venv/bin/jupyter nbconvert --to notebook --execute --inplace classificacao_contatos_naive_bayes.ipynb
```

## Uso fora do Python

O notebook exporta o modelo treinado para [`modelo/intent_nb.json`](modelo/intent_nb.json) (66 KB): são
só as contagens de mensagens por intenção e de palavras por intenção. [`ts/classifier.ts`](ts/classifier.ts)
refaz a mesma conta em TypeScript, sem dependências, e devolve `null` quando a confiança fica abaixo de um
limiar, para o contato seguir para um LLM ou um atendente.

```ts
const classifier = new IntentClassifier(model);
classifier.predict("where can I download my bill", 0.9); // { intent: "get_invoice", probability: 0.999 }
classifier.predict("hello", 0.9);                         // null: confiança baixa, repassar
```

O teste confere que o TypeScript dá a mesma intenção e a mesma probabilidade que o scikit-learn em 1.010
mensagens (requer Node.js 23.6 ou mais recente, que executa TypeScript direto):

```bash
npm test
```

## Estrutura

```
classificacao_contatos_naive_bayes.ipynb   entrega: texto, código e resultados
modelo/intent_nb.json                      modelo exportado (gerado pelo notebook)
modelo/parity_samples.json                 previsões do scikit-learn para o teste de paridade
ts/classifier.ts                           classificador em TypeScript
ts/classifier.test.ts                      teste de paridade com o scikit-learn
```
