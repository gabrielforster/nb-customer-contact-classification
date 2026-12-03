import { IntentClassifier, tokenize } from "./lib/classifier.js";
import { ContactRouter, SMALL_TALK } from "./lib/router.js";

const EXAMPLES = [
  "Hi",
  "Good morning!",
  "where can I download my bill",
  "I need a copy of my invoice",
  "the one from last month",
  "good morning, I want to talk to a human agent",
  "I don't want to cancel my order, I want to track it",
  "my boleto expired, can you send another one?",
  "do you sell gift cards?",
];

const DEPARTMENTS = {
  ACCOUNT: "Accounts",
  CANCEL: "Cancellations",
  CONTACT: "Customer Support",
  DELIVERY: "Delivery",
  FEEDBACK: "Feedback",
  INVOICE: "Billing",
  ORDER: "Orders",
  PAYMENT: "Payments",
  REFUND: "Refunds",
  SHIPPING: "Shipping",
  SUBSCRIPTION: "Subscriptions",
};

const $ = (id) => document.getElementById(id);
const pct = (p) => `${(p * 100).toFixed(p >= 0.995 || p < 0.01 ? 1 : 0)}%`.replace(".", ",");
// Chat side is in English (like the customer and the model); the analysis panel is in Portuguese.
const pctEn = (p) => `${(p * 100).toFixed(p >= 0.995 || p < 0.01 ? 1 : 0)}%`;
const escape = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

const model = await (await fetch(new URL("../modelo/intent_nb.json", import.meta.url))).json();
const classifier = new IntentClassifier(model);
const router = new ContactRouter(classifier, { threshold: Number($("threshold").value) });
const department = (intent) => DEPARTMENTS[model.categories?.[intent]] ?? model.categories?.[intent] ?? "—";

let finished = false;
let greeted = false;
let lastDecision = null;

function add(kind, html) {
  const li = document.createElement("li");
  li.className = kind;
  li.innerHTML = html;
  $("messages").append(li);
  li.scrollIntoView({ block: "end", behavior: "smooth" });
}

function newConversation(withDivider) {
  router.reset();
  finished = false;
  greeted = false;
  lastDecision = null;
  if (withDivider) add("divider", "new conversation");
  renderAnalysis(null, []);
}

function receive(text) {
  if (finished) newConversation(true);
  add("msg customer", escape(text));

  const decision = router.receive(text);
  lastDecision = decision;
  const top = decision.top?.[0];

  switch (decision.kind) {
    case "small_talk":
      add("msg event", `<span class="tag idle">no score</span> · small talk only, nothing to classify`);
      add("msg bot", router.scoredText
        ? "Got it. Could you tell me a bit more?"
        : greeted ? "How can I help you?" : "Hello! How can I help you today?");
      greeted = true;
      break;
    case "need_more":
      add("msg event", `<span class="tag warn">unsure</span> · ${escape(top.intent)} at ${pctEn(top.probability)}, below the threshold`);
      add("msg bot", "I'm not sure I got that. Could you give me more details about what you need?");
      break;
    case "routed":
      add("msg event", `<span class="tag ok">routed</span> · ${escape(top.intent)} (${pctEn(top.probability)}) → ${escape(department(top.intent))}`);
      add("msg bot", `Sure! I'm forwarding you to our <strong>${escape(department(top.intent))}</strong> team.`);
      finished = true;
      break;
    case "handoff":
      add("msg event", decision.reason === "unknown_words"
        ? `<span class="tag stop">handed off</span> · no word known to the model → LLM or human agent`
        : `<span class="tag stop">handed off</span> · still unsure (${pctEn(top.probability)}) → LLM or human agent`);
      add("msg bot", "I'll bring in someone from our team to help you. Just a moment.");
      finished = true;
      break;
  }
  renderAnalysis(decision, tokenize(text));
}

function wordChips(lastWords) {
  const decision = lastDecision;
  const scored = decision?.text ?? "";
  const evidence = decision?.top
    ? new Map(classifier.explain(scored, decision.top[0].intent, decision.top[1].intent).map((e) => [e.word, e.weight]))
    : new Map();
  const words = decision?.kind === "small_talk" ? lastWords : [...new Set([...tokenize(scored), ...lastWords])];

  return words.map((w) => {
    if (SMALL_TALK.has(w)) return `<span class="word small-talk" title="saudação: removida antes de pontuar">${escape(w)}</span>`;
    if (!evidence.has(w)) return `<span class="word unknown" title="o modelo nunca viu esta palavra: não conta">${escape(w)}</span>`;
    const weight = evidence.get(w);
    const cls = Math.abs(weight) < 0.05 ? "" : weight > 0 ? "pos" : "neg";
    const shown = Math.abs(weight) < 0.05 ? "0" : (weight > 0 ? "+" : "−") + Math.abs(weight).toFixed(1).replace(".", ",");
    return `<span class="word ${cls}" title="log P(palavra | 1ª) − log P(palavra | 2ª)">${escape(w)}<small>${shown}</small></span>`;
  }).join("");
}

function renderAnalysis(decision, lastWords) {
  const box = $("analysis");
  if (!decision) {
    box.innerHTML = `<p class="empty">Envie uma mensagem para ver o que o modelo enxerga.</p>`;
    return;
  }

  const verdicts = {
    small_talk: ["Sem nota", "A mensagem só tem cumprimento. Pontuar daria só a probabilidade a priori (~1/27), que não é uma decisão, então o atendimento espera o pedido."],
    need_more: ["Abaixo do limiar", "O modelo não tem confiança suficiente. Pede mais detalhes uma vez e soma a próxima mensagem ao texto."],
    routed: ["Encaminhado", `Confiança acima do limiar: setor ${department(decision.top?.[0].intent)}.`],
    handoff: ["Repassado", decision.reason === "unknown_words"
      ? "Nenhuma palavra do texto existe no vocabulário do modelo."
      : "Mesmo com mais detalhes, a confiança ficou abaixo do limiar."],
  };
  const [title, body] = verdicts[decision.kind];

  let html = `<div class="block verdict"><strong>${title}</strong><p>${body}</p></div>`;

  html += `<div class="block"><h3>Palavras</h3><div class="words">${wordChips(lastWords) || "<span class=\"empty\">—</span>"}</div>`;
  if (decision.top) {
    html += `<p class="legend">O número mostra quanto a palavra empurra para <strong>${escape(decision.top[0].intent)}</strong> em vez de ${escape(decision.top[1].intent)}.
      Riscadas: saudações removidas. Tracejadas: palavras que o modelo não conhece.</p>`;
  } else {
    html += `<p class="legend">Riscadas: saudações, removidas antes de pontuar.</p>`;
  }
  html += `</div>`;

  if (decision.top) {
    html += `<div class="block"><h3>Texto pontuado (mensagens acumuladas, sem saudações)</h3><p class="scored">${escape(decision.text)}</p></div>`;
    const cut = router.threshold * 100;
    const bars = decision.top.slice(0, 5).map((p, i) => `
      <div class="bar ${i === 0 ? "top" : ""}">
        <span class="name" title="${escape(p.intent)}">${escape(p.intent)} <small>${escape(department(p.intent))}</small></span>
        <span class="track"><span class="fill" style="width:${(p.probability * 100).toFixed(2)}%; display:block"></span><span class="cut" style="left:${cut}%"></span></span>
        <span class="pct">${pct(p.probability)}</span>
      </div>`).join("");
    html += `<div class="block"><h3>Intenções mais prováveis (linha = limiar)</h3><div class="bars">${bars}</div></div>`;
  }
  box.innerHTML = html;
}

$("composer").addEventListener("submit", (event) => {
  event.preventDefault();
  const text = $("input").value.trim();
  if (!text) return;
  $("input").value = "";
  receive(text);
});

$("reset").addEventListener("click", () => {
  $("messages").innerHTML = "";
  newConversation(false);
});

$("threshold").addEventListener("input", (event) => {
  router.threshold = Number(event.target.value);
  $("threshold-value").textContent = router.threshold.toFixed(2).replace(".", ",");
  if (lastDecision?.top) renderAnalysis(lastDecision, []);
});

for (const text of EXAMPLES) {
  const chip = document.createElement("button");
  chip.type = "button";
  chip.className = "chip";
  chip.textContent = text;
  chip.addEventListener("click", () => receive(text));
  $("examples").append(chip);
}

$("input").focus();
