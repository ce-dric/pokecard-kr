import { isStandardLegal } from "./regulation.mjs";
import {
  DECK_SIZE,
  cardForRegulation,
  cardLabel,
  checkDeck,
  isAceSpecCard,
  isBasicEnergyCard,
  markLabel,
  problemLines,
  readout,
  searchDeckCards,
  setForRegulation,
} from "./deck-check.mjs";

function basePath() {
  const base = import.meta.env?.BASE_URL || "/";
  return base.endsWith("/") ? base : `${base}/`;
}

function joinBase(path) {
  return `${basePath()}${String(path || "").replace(/^\/+/, "")}`;
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

export function mountDeckTool(root, catalog) {
  if (!root) return;
  const cards = Array.isArray(catalog) ? catalog : [];
  const byId = new Map(cards.map((card) => [card.id, card]));
  const counts = new Map();

  const query = root.querySelector("[data-deck-query]");
  const hint = root.querySelector("[data-deck-hint]");
  const results = root.querySelector("[data-deck-results]");
  const list = root.querySelector("[data-deck-list]");
  const empty = root.querySelector("[data-deck-empty]");
  const clear = root.querySelector("[data-deck-clear]");
  const problems = root.querySelector("[data-deck-problems]");
  const verdict = root.querySelector("[data-deck-verdict]");
  const fields = {
    size: root.querySelector('[data-readout="size"]'),
    energy: root.querySelector('[data-readout="energy"]'),
    ace: root.querySelector('[data-readout="ace"]'),
    copies: root.querySelector('[data-readout="copies"]'),
    standard: root.querySelector('[data-readout="standard"]'),
  };

  function picks() {
    const rows = [];
    for (const [id, count] of counts) {
      const card = byId.get(id);
      if (card && count > 0) rows.push({ card, count });
    }
    return rows;
  }

  function paintSearch() {
    if (!results || !hint || !query) return;
    const found = searchDeckCards(cards, query.value, 12);
    results.replaceChildren();
    const needle = query.value.trim();
    if (!needle) {
      hint.hidden = false;
      results.hidden = true;
      hint.textContent = "이름 또는 번호를 입력하면 수록 카드가 나옵니다.";
      return;
    }
    hint.hidden = false;
    if (!found.length) {
      results.hidden = true;
      hint.textContent = "해당하는 카드가 없습니다.";
      return;
    }
    hint.textContent = `검색 ${found.length}장`;
    results.hidden = false;
    for (const card of found) {
      const item = el("li", "deck-hit");
      if (card.thumb) {
        const image = el("img");
        image.src = joinBase(card.thumb);
        image.alt = "";
        image.width = 36;
        image.height = 50;
        item.append(image);
      }
      const copy = el("span", "deck-copy");
      const title = el("span", "deck-title", cardLabel(card));
      const metaBits = [card.setName, card.number, markLabel(card)];
      if (card.rarity) metaBits.push(card.rarity);
      const meta = el("span", "deck-meta", metaBits.join(" "));
      copy.append(title, meta);
      const button = el("button", "deck-add", "넣기");
      button.type = "button";
      button.dataset.add = card.id;
      button.setAttribute("aria-label", `${cardLabel(card)} 넣기`);
      item.append(copy, button);
      results.append(item);
    }
  }

  function paintDeck() {
    const rows = picks();
    const result = checkDeck(rows);
    const text = readout(result);
    for (const [key, node] of Object.entries(fields)) {
      if (!node) continue;
      node.textContent = text[key];
      const bad =
        (key === "size" && !result.sizeOk && result.total > 0) ||
        (key === "ace" && !result.aceOk) ||
        (key === "copies" && !result.copiesOk) ||
        (key === "standard" && result.total > 0 && !result.standardOk);
      node.dataset.state = bad ? "bad" : result.total > 0 && key !== "energy" ? "ok" : "";
    }
    if (verdict) {
      verdict.textContent = text.verdict;
      verdict.dataset.state = result.total === 0 ? "" : result.ok ? "ok" : "bad";
    }
    if (problems) {
      problems.replaceChildren();
      for (const line of problemLines(result)) problems.append(el("li", "", line));
      problems.hidden = problems.childElementCount === 0;
    }
    if (empty) empty.hidden = rows.length > 0;
    if (list) {
      list.hidden = rows.length === 0;
      list.replaceChildren();
      for (const { card, count } of rows) {
        const item = el("li", "deck-row");
        if (card.thumb) {
          const image = el("img");
          image.src = joinBase(card.thumb);
          image.alt = "";
          image.width = 36;
          image.height = 50;
          item.append(image);
        }
        const copy = el("span", "deck-copy");
        const link = el("a", "deck-title", cardLabel(card));
        link.href = joinBase(`cards/${card.slug}/${card.number}/`);
        const bits = [card.setName, card.number, markLabel(card)];
        if (isBasicEnergyCard(card)) bits.push("기본 에너지");
        if (isAceSpecCard(card)) bits.push("ACE SPEC");
        const legal = isStandardLegal(cardForRegulation(card), setForRegulation(card));
        bits.push(legal ? "사용 가능" : "사용 불가");
        copy.append(link, el("span", "deck-meta", bits.join(" ")));
        const controls = el("span", "deck-count");
        const less = el("button", "", "빼기");
        less.type = "button";
        less.dataset.less = card.id;
        less.setAttribute("aria-label", `${cardLabel(card)} 한 장 줄이기`);
        const amount = el("span", "deck-amount", `${count}장`);
        const more = el("button", "", "더");
        more.type = "button";
        more.dataset.more = card.id;
        more.disabled = count >= DECK_SIZE;
        more.setAttribute("aria-label", `${cardLabel(card)} 한 장 더`);
        controls.append(less, amount, more);
        item.append(copy, controls);
        list.append(item);
      }
    }
    if (clear) clear.disabled = rows.length === 0;
  }

  function add(id) {
    const card = byId.get(id);
    if (!card) return;
    const next = (counts.get(id) || 0) + 1;
    if (next > DECK_SIZE) return;
    counts.set(id, next);
    paintDeck();
  }

  function change(id, delta) {
    const next = (counts.get(id) || 0) + delta;
    if (next <= 0) counts.delete(id);
    else counts.set(id, Math.min(next, DECK_SIZE));
    paintDeck();
  }

  root.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    const addId = target.closest("[data-add]")?.getAttribute("data-add");
    if (addId) {
      add(addId);
      return;
    }
    const moreId = target.closest("[data-more]")?.getAttribute("data-more");
    if (moreId) {
      change(moreId, 1);
      return;
    }
    const lessId = target.closest("[data-less]")?.getAttribute("data-less");
    if (lessId) {
      change(lessId, -1);
      return;
    }
    if (target.closest("[data-deck-clear]")) {
      counts.clear();
      paintDeck();
    }
  });

  if (query) {
    query.addEventListener("input", paintSearch);
    query.addEventListener("keydown", (event) => {
      if (event.isComposing || event.key === "Process") return;
      if (event.key !== "Enter") return;
      event.preventDefault();
      const first = results?.querySelector("[data-add]");
      if (first) first.click();
    });
  }

  paintSearch();
  paintDeck();
  root.dataset.ready = "true";
}
