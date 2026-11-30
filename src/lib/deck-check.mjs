import { COPY_LIMIT, exceedsCopyLimit } from "../../scripts/copy-limit.mjs";
import { isStandardLegal } from "./regulation.mjs";

/**
 * Card legality uses isStandardLegal only.
 * Same-name copies use exceedsCopyLimit only. Basic energy is the unlimited id.
 * Deck size and ACE SPEC are the counts the page shows next to those results.
 */

export const DECK_SIZE = 60;
export const ACE_SPEC_LIMIT = 1;

const BASIC_ENERGY_TYPES = new Set([
  "grass",
  "fire",
  "water",
  "electric",
  "psychic",
  "fighting",
  "dark",
  "steel",
]);

export function isBasicEnergyCard(card) {
  if (!card) return false;
  const stage = card.stage || "";
  const categoryKo = card.categoryKo || "";
  const name = card.nameKo || "";
  const basic =
    stage === "basic-energy" || categoryKo === "기본 에너지" || /^기본 .+ 에너지$/.test(name);
  if (!basic) return false;
  return Boolean(card.type && BASIC_ENERGY_TYPES.has(card.type));
}

export function isAceSpecCard(card) {
  return Boolean(card && card.rarity === "ACE");
}

export function copyKey(card) {
  const name = typeof card?.nameKo === "string" ? card.nameKo.trim() : "";
  if (name) return name;
  return `id:${card?.id || ""}`;
}

export function cardLabel(card) {
  const name = card?.nameKo?.trim() || "이름 없음";
  return card?.halfKo ? `${name} ${card.halfKo}` : name;
}

export function markLabel(card) {
  if (!card || !Object.prototype.hasOwnProperty.call(card, "regulation")) return "미확인";
  return card.regulation ? String(card.regulation) : "없음";
}

export function cardForRegulation(card) {
  const shaped = {
    nameKo: card?.nameKo || "",
    type: card?.type ?? null,
    stage: card?.stage || "",
    category: card?.category || "",
    categoryKo: card?.categoryKo || "",
  };
  if (card && Object.prototype.hasOwnProperty.call(card, "regulation")) {
    shaped.regulation = card.regulation;
  }
  return shaped;
}

export function setForRegulation(card) {
  return { regulation: typeof card?.setRegulation === "string" ? card.setRegulation : "" };
}

function normalizeCount(value) {
  const count = Number(value);
  if (!Number.isInteger(count) || count <= 0) return 0;
  return Math.min(count, DECK_SIZE);
}

export function checkDeck(picks) {
  const ids = [];
  const unlimited = new Set();
  const illegal = [];
  let total = 0;
  let energy = 0;
  let ace = 0;

  for (const pick of picks || []) {
    const card = pick?.card;
    if (!card) continue;
    const count = normalizeCount(pick.count);
    if (!count) continue;
    total += count;
    const basic = isBasicEnergyCard(card);
    if (basic) energy += count;
    if (isAceSpecCard(card)) ace += count;
    const key = copyKey(card);
    if (basic) unlimited.add(key);
    for (let i = 0; i < count; i += 1) ids.push(key);
    const legal = isStandardLegal(cardForRegulation(card), setForRegulation(card));
    if (!legal) {
      illegal.push({ id: card.id || "", nameKo: cardLabel(card), count });
    }
  }

  const copiesOk = !exceedsCopyLimit(ids, (id) => unlimited.has(id));
  const nameCounts = new Map();
  for (const id of ids) {
    if (unlimited.has(id)) continue;
    nameCounts.set(id, (nameCounts.get(id) || 0) + 1);
  }
  const overNames = [];
  for (const [name, count] of nameCounts) {
    if (count > COPY_LIMIT) overNames.push({ name, count });
  }
  overNames.sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "ko"));

  const sizeOk = total === DECK_SIZE;
  const aceOk = ace <= ACE_SPEC_LIMIT;
  const standardOk = illegal.length === 0;

  return {
    total,
    sizeOk,
    energy,
    ace,
    aceOk,
    standardOk,
    illegal,
    copiesOk,
    overNames,
    ok: sizeOk && aceOk && standardOk && copiesOk,
  };
}

export function problemLines(result) {
  if (!result || result.total === 0) return [];
  const lines = [];
  if (!result.sizeOk) {
    lines.push(result.total < DECK_SIZE ? "60장보다 적습니다." : "60장보다 많습니다.");
  }
  if (!result.aceOk) lines.push("ACE SPEC가 1장을 넘습니다.");
  for (const item of result.overNames) lines.push(`같은 이름 ${item.name} ${item.count}장`);
  for (const item of result.illegal) lines.push(`스탠다드 제외 ${item.nameKo} ${item.count}장`);
  return lines;
}

export function readout(result) {
  const empty = !result || result.total === 0;
  return {
    size: `${result?.total || 0}장 / ${DECK_SIZE}장`,
    energy: `${result?.energy || 0}장. 기본 에너지는 같은 이름 4장 제한에 포함하지 않습니다.`,
    ace: `${result?.ace || 0}장 / ${ACE_SPEC_LIMIT}장`,
    copies: result?.copiesOk ? "같은 이름은 4장 이하입니다." : "같은 이름이 4장을 넘었습니다.",
    standard: empty
      ? "카드를 넣으면 표시됩니다."
      : result.standardOk
        ? "넣은 카드는 모두 스탠다드에서 쓸 수 있습니다."
        : "스탠다드에서 쓸 수 없는 카드가 있습니다.",
    verdict: empty
      ? "카드를 넣으면 60장, 기본 에너지, ACE SPEC, 같은 이름 4장을 계산합니다."
      : result.ok
        ? "이 60장 구성은 검사한 조건을 만족합니다."
        : "아직 검사 조건에 맞지 않습니다.",
  };
}

function fold(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/\s+/g, "");
}

export function searchDeckCards(cards, query, limit = 12) {
  const needle = fold(String(query || "").trim());
  if (!needle) return [];
  const cap = Number.isInteger(limit) && limit > 0 ? limit : 12;
  const hits = [];
  for (const card of cards || []) {
    const name = fold(card.nameKo);
    const setName = fold(card.setName);
    const number = fold(card.number);
    let score = 0;
    if (name === needle) score = 300;
    else if (name.startsWith(needle)) score = 200;
    else if (name.includes(needle)) score = 120;
    else if (number === needle) score = 100;
    else if (needle.length >= 2 && number.endsWith(needle)) score = 90;
    else if (setName === needle) score = 40;
    else if (needle.length >= 2 && setName.includes(needle)) score = 30;
    else continue;
    hits.push({ card, score });
  }
  hits.sort(
    (a, b) =>
      b.score - a.score ||
      fold(a.card.nameKo).localeCompare(fold(b.card.nameKo), "ko") ||
      String(a.card.number).localeCompare(String(b.card.number), "en") ||
      String(a.card.setId).localeCompare(String(b.card.setId)),
  );
  return hits.slice(0, cap).map((hit) => hit.card);
}
