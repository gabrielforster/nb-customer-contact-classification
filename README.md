# Classificação de contatos de clientes com Naive Bayes

Trabalho individual de Aprendizado de Máquina. O **Naive Bayes Multinomial** lê a mensagem de um cliente
e prevê a intenção do contato (27 intenções, por exemplo `get_invoice`, `track_order` ou
`contact_human_agent`), para encaminhar o atendimento ao setor certo.

A entrega é o notebook [`classificacao_contatos_naive_bayes.ipynb`](classificacao_contatos_naive_bayes.ipynb).
O foco é a implementação: um resumo curto do algoritmo, o Naive Bayes **implementado do zero com NumPy**
e conferido com o scikit-learn (mesmas previsões e probabilidades), o treino, a validação cruzada, a
avaliação no conjunto de teste, as limitações observadas, a exportação do modelo e **10 testes
automáticos** que param a execução se algo der errado (resumo na seção 11).

![Aplicação de demonstração: o cliente cumprimenta, faz um pedido vago e completa na mensagem seguinte; o modelo espera, pede detalhes e encaminha para Billing](docs/images/preview-conversa.png)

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

## Aplicação de demonstração

A pasta [`web/`](web/) tem uma página que simula um atendimento: você escreve como cliente e vê, ao lado,
a decisão (encaminhar, pedir mais detalhes ou repassar), as palavras que pesaram e as intenções mais
prováveis em relação ao limiar de confiança, que pode ser ajustado. Tudo roda no navegador com o mesmo
modelo exportado pelo notebook; não há servidor de modelo.

A imagem do início mostra o fluxo completo: o *"Hi"* não recebe nota, *"I need a copy of my invoice"* fica
abaixo do limiar (31%) e, somada a *"the one from last month"*, a conversa é encaminhada ao time de Billing (faturas) com 97%.
A imagem abaixo (tema escuro) mostra a principal limitação do algoritmo: a frase pede para **rastrear** o
pedido, mas *cancel* pesa mais que *track* e a ordem das palavras não conta, então o modelo encaminha
como cancelamento com 99% de confiança.

![Limitação do Naive Bayes na demonstração: "I don't want to cancel my order, I want to track it" é classificada como cancel_order com 99%](docs/images/preview-ordem-das-palavras.png)

```bash
npm run preview          # ou: python3 -m http.server 8000
# abrir http://localhost:8000/web/
```

Como a página só lê arquivos estáticos, ela também funciona no GitHub Pages publicando a raiz do
repositório (o `index.html` da raiz redireciona para `web/`).

### Saudações ("Hi", "Good morning")

Uma mensagem só de cumprimento **não recebe nota**: o modelo não conhece nenhuma palavra dela e devolveria
só a probabilidade a priori (~1/27), que não é uma decisão. A camada de conversa
([`ts/router.ts`](ts/router.ts)) faz o seguinte:

1. Remove saudações, agradecimentos e confirmações (*hi, hello, good morning, thanks, ok…*) antes de
   pontuar. Se não sobrar nada, responde ao cumprimento e espera o pedido.
2. Acumula as mensagens do cliente e pontua o texto acumulado, porque o pedido muitas vezes vem em partes.
3. Encaminha quando a confiança passa do limiar (0,9 por padrão). Abaixo dele, pede mais detalhes uma vez;
   se continuar inseguro, ou se nenhuma palavra for conhecida, repassa a um LLM ou a um atendente.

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

Os testes conferem que o TypeScript dá a mesma intenção e a mesma probabilidade que o scikit-learn em
1.010 mensagens, cobrem a camada de conversa e verificam se `web/lib/` está atualizado em relação a `ts/`
(requer Node.js 23.6 ou mais recente, que executa TypeScript direto; depois de mudar `ts/`, rode
`npm run build:web`):

```bash
npm test
```

## Estrutura

```
classificacao_contatos_naive_bayes.ipynb   entrega: texto, código e resultados
modelo/intent_nb.json                      modelo exportado (gerado pelo notebook)
modelo/parity_samples.json                 previsões do scikit-learn para o teste de paridade
ts/classifier.ts                           classificador em TypeScript
ts/router.ts                               camada de conversa (saudações, acúmulo, limiar, repasse)
ts/*.test.ts                               testes (paridade com o scikit-learn, conversa, build da web)
web/                                       aplicação de demonstração (web/lib/ é gerado a partir de ts/)
scripts/build-web.mjs                      gera web/lib/ removendo os tipos do TypeScript
```
