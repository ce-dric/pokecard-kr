import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const defaultDir = join(dirname(fileURLToPath(import.meta.url)), "../data/sets");

export function compactDeckCard(set, card) {
  const item = {
    id: `${set.id}/${card.number}`,
    setId: set.id,
    slug: set.slug,
    setName: set.nameKo || "",
    number: String(card.number),
    nameKo: card.nameKo || "",
    rarity: card.rarity || "",
    setRegulation: set.regulation || "",
    type: card.type ?? null,
    stage: card.stage || "",
    category: card.category || "",
    categoryKo: card.categoryKo || "",
    thumb: card.thumb ? `images/cards/${set.id}/${card.thumb}` : "",
  };
  if (card.halfKo) item.halfKo = card.halfKo;
  if (card && Object.prototype.hasOwnProperty.call(card, "regulation")) {
    item.regulation = card.regulation;
  }
  return item;
}

export function loadDeckCatalog(dir = defaultDir) {
  const cards = [];
  for (const name of readdirSync(dir)) {
    if (!name.endsWith(".json")) continue;
    const set = JSON.parse(readFileSync(join(dir, name), "utf8"));
    for (const card of set.cards || []) cards.push(compactDeckCard(set, card));
  }
  cards.sort(
    (a, b) =>
      a.nameKo.localeCompare(b.nameKo, "ko") ||
      a.setId.localeCompare(b.setId) ||
      a.number.localeCompare(b.number, "en"),
  );
  return cards;
}
