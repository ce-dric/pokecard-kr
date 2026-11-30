import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { isStandardLegal } from "./regulation.mjs";
import { loadDeckCatalog } from "./deck-catalog.mjs";
import {
  ACE_SPEC_LIMIT,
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

const middleDot = "\u00b7";

function card(overrides) {
  return {
    id: "m6/001",
    setId: "m6",
    slug: "storm-emeralda",
    setName: "스톰에메랄다",
    number: "001",
    nameKo: "테스트몬",
    rarity: "C",
    regulation: "J",
    setRegulation: "J",
    type: "grass",
    stage: "basic",
    category: "pokemon",
    categoryKo: "기본 포켓몬",
    thumb: "",
    ...overrides,
  };
}

function grassEnergy(count = 1) {
  return {
    card: card({
      id: "mem/GRA",
      number: "GRA",
      nameKo: "기본 풀 에너지",
      rarity: "",
      regulation: "",
      type: "grass",
      stage: "basic-energy",
      category: "energy",
      categoryKo: "기본 에너지",
    }),
    count,
  };
}

test("basic energy is unlimited and ACE SPEC is the ACE rarity", () => {
  const energy = grassEnergy().card;
  assert.equal(isBasicEnergyCard(energy), true);
  assert.equal(isAceSpecCard(energy), false);
  assert.equal(isBasicEnergyCard(card({ nameKo: "기본 페어리 에너지", type: "fairy", stage: "basic-energy", categoryKo: "기본 에너지", regulation: "" })), false);
  assert.equal(isAceSpecCard(card({ rarity: "ACE", nameKo: "디럭스봄" })), true);
  assert.equal(isBasicEnergyCard(card({ nameKo: "프리즘 에너지", type: "colorless", stage: "special-energy", categoryKo: "특수 에너지", regulation: "G" })), false);
});

test("a printed mark falls through isStandardLegal and a missing mark can use one set letter", () => {
  const legal = card({ regulation: "H" });
  const illegal = card({ nameKo: "용기의부적", regulation: "G", category: "trainer", stage: "item", categoryKo: "아이템" });
  const exception = card({ nameKo: "포켓몬 교체", regulation: "G", category: "trainer", stage: "item", categoryKo: "아이템" });
  const inherited = card({ setRegulation: "J" });
  delete inherited.regulation;
  assert.equal(isStandardLegal(cardForRegulation(legal), setForRegulation(legal)), true);
  assert.equal(isStandardLegal(cardForRegulation(illegal), setForRegulation(illegal)), false);
  assert.equal(isStandardLegal(cardForRegulation(exception), setForRegulation(exception)), true);
  assert.equal(isStandardLegal(cardForRegulation(inherited), setForRegulation(inherited)), true);
  assert.equal(markLabel(inherited), "미확인");
  assert.equal(markLabel(card({ regulation: "" })), "없음");
});

test("same-name copies from two printings use exceedsCopyLimit and basic energy does not", () => {
  const five = checkDeck([
    { card: card({ id: "a/1", nameKo: "피카츄" }), count: 3 },
    { card: card({ id: "b/2", setId: "sv9", nameKo: "피카츄" }), count: 2 },
  ]);
  assert.equal(five.copiesOk, false);
  assert.deepEqual(five.overNames, [{ name: "피카츄", count: 5 }]);

  const four = checkDeck([{ card: card({ nameKo: "피카츄" }), count: 4 }]);
  assert.equal(four.copiesOk, true);
  assert.deepEqual(four.overNames, []);

  const energy = checkDeck([grassEnergy(20)]);
  assert.equal(energy.energy, 20);
  assert.equal(energy.copiesOk, true);
  assert.deepEqual(energy.overNames, []);

  const mixed = checkDeck([grassEnergy(8), { card: card({ nameKo: "피카츄" }), count: 5 }]);
  assert.equal(mixed.copiesOk, false);
  assert.deepEqual(mixed.overNames, [{ name: "피카츄", count: 5 }]);
});

test("prism energy stays inside the 4-copy limit", () => {
  const prism = card({
    nameKo: "프리즘 에너지",
    regulation: "G",
    type: "colorless",
    stage: "special-energy",
    category: "energy",
    categoryKo: "특수 에너지",
  });
  const result = checkDeck([{ card: prism, count: 5 }]);
  assert.equal(isStandardLegal(cardForRegulation(prism), setForRegulation(prism)), true);
  assert.equal(result.standardOk, true);
  assert.equal(result.energy, 0);
  assert.equal(result.copiesOk, false);
});

test("sixty legal cards with one ACE SPEC and extra basic energy pass", () => {
  const pool = [];
  for (let i = 0; i < 11; i += 1) {
    pool.push({
      card: card({ id: `m6/${i}`, number: String(i + 1).padStart(3, "0"), nameKo: `카드${i}` }),
      count: 4,
    });
  }
  const ace = card({ id: "sv7/092", number: "092", nameKo: "디럭스봄", rarity: "ACE", regulation: "H", category: "trainer", stage: "tool", categoryKo: "포켓몬의 도구" });
  const result = checkDeck([...pool, grassEnergy(15), { card: ace, count: 1 }]);
  assert.equal(result.total, DECK_SIZE);
  assert.equal(result.energy, 15);
  assert.equal(result.ace, 1);
  assert.equal(result.sizeOk, true);
  assert.equal(result.aceOk, true);
  assert.equal(result.standardOk, true);
  assert.equal(result.copiesOk, true);
  assert.equal(result.ok, true);
  assert.deepEqual(problemLines(result), []);
  assert.match(readout(result).verdict, /만족합니다/);
});

test("size, a second ACE SPEC, and an older card fail without changing the other checks", () => {
  const short = checkDeck([grassEnergy(59)]);
  assert.equal(short.total, 59);
  assert.equal(short.sizeOk, false);
  assert.equal(short.copiesOk, true);
  assert.equal(short.ok, false);
  assert.deepEqual(problemLines(short), ["60장보다 적습니다."]);

  const long = checkDeck([
    grassEnergy(30),
    { card: card({ id: "m6/002", nameKo: "다른카드" }), count: 31 },
  ]);
  assert.equal(long.total, 61);
  assert.equal(long.sizeOk, false);
  assert.match(problemLines(long).join(" "), /60장보다 많습니다/);

  const twoAce = checkDeck([
    grassEnergy(58),
    { card: card({ id: "sv7/092", nameKo: "디럭스봄", rarity: "ACE" }), count: 1 },
    { card: card({ id: "sv8/100", nameKo: "하이퍼 아로마", rarity: "ACE" }), count: 1 },
  ]);
  assert.equal(twoAce.ace, 2);
  assert.equal(twoAce.aceOk, false);
  assert.equal(twoAce.copiesOk, true);
  assert.equal(twoAce.sizeOk, true);
  assert.ok(problemLines(twoAce).includes("ACE SPEC가 1장을 넘습니다."));

  const old = checkDeck([{ card: card({ nameKo: "용기의부적", regulation: "G", category: "trainer", stage: "item", categoryKo: "아이템" }), count: 1 }]);
  assert.equal(old.standardOk, false);
  assert.equal(old.copiesOk, true);
  assert.match(problemLines(old).join(" "), /스탠다드 제외 용기의부적 1장/);
  assert.equal(ACE_SPEC_LIMIT, 1);
});

test("an empty deck shows the four checks and does not pass", () => {
  const result = checkDeck([]);
  assert.equal(result.ok, false);
  assert.equal(result.total, 0);
  const text = readout(result);
  assert.match(text.size, /0장 \/ 60장/);
  assert.match(text.energy, /기본 에너지/);
  assert.match(text.ace, /0장 \/ 1장/);
  assert.match(text.copies, /4장 이하/);
  assert.match(text.verdict, /60장/);
  assert.match(text.verdict, /ACE SPEC/);
  assert.deepEqual(problemLines(result), []);
});

test("search ranks the exact name first and can match a collector number", () => {
  const cards = [
    card({ id: "a/1", nameKo: "피카츄", number: "025", setName: "다른세트" }),
    card({ id: "b/2", nameKo: "피카츄ex", number: "001", setName: "다른세트" }),
    card({ id: "c/3", nameKo: "라이츄", number: "026", setName: "스톰에메랄다" }),
  ];
  assert.deepEqual(searchDeckCards(cards, "   "), []);
  assert.equal(searchDeckCards(cards, "피카츄")[0].id, "a/1");
  assert.equal(searchDeckCards(cards, "피카츄", 1).length, 1);
  assert.equal(searchDeckCards(cards, "25")[0].number, "025");
  assert.equal(searchDeckCards(cards, "스톰에메랄다")[0].id, "c/3");
});

test("labels and the shipped page stay in Korean without a middle dot or a network call", () => {
  const texts = [
    cardLabel(card({ nameKo: "전설의 산정", halfKo: "좌측" })),
    markLabel(card()),
    ...Object.values(readout(checkDeck([]))),
    ...problemLines(checkDeck([{ card: card({ nameKo: "용기의부적", regulation: "G" }), count: 5 }])),
  ];
  for (const text of texts) assert.equal(text.includes(middleDot), false);
  assert.equal(cardLabel(card({ nameKo: "전설의 산정", halfKo: "좌측" })), "전설의 산정 좌측");

  const page = readFileSync(new URL("../pages/tools/deck.astro", import.meta.url), "utf8");
  const client = readFileSync(new URL("./deck-page.js", import.meta.url), "utf8");
  const logic = readFileSync(new URL("./deck-check.mjs", import.meta.url), "utf8");
  const header = readFileSync(new URL("../components/Header.astro", import.meta.url), "utf8");
  const rules = readFileSync(new URL("../pages/game/rules/index.astro", import.meta.url), "utf8");
  for (const source of [page, client, logic, header, rules]) {
    assert.equal(source.includes(middleDot), false);
  }
  assert.match(page, /스탠다드 덱 검사/);
  assert.match(page, /60장/);
  assert.match(page, /기본 에너지/);
  assert.match(page, /ACE SPEC/);
  assert.match(page, /같은 이름/);
  assert.match(page, /서버로 보내지 않습니다/);
  assert.match(header, /tools\/deck\//);
  assert.match(rules, /tools\/deck\//);
  assert.equal(page.includes("decks.json"), false);
  assert.equal(page.includes("ptcg.wasm"), false);
  assert.equal(client.includes("fetch("), false);
  assert.equal(client.includes("XMLHttpRequest"), false);
  assert.match(page, /data-deck-clear/);
  assert.match(client, /closest\("\[data-deck-clear\]"\)/);
  assert.equal(logic.includes("STANDARD_EXCEPTION_NAMES"), false);
});

test("the catalog lists each printing once and real cards follow the same checks", () => {
  const catalog = loadDeckCatalog();
  const ids = new Set(catalog.map((item) => item.id));
  assert.equal(ids.size, catalog.length);
  assert.ok(catalog.length > 1000);

  const energy = catalog.find((item) => item.nameKo === "기본 풀 에너지" && isBasicEnergyCard(item));
  const ace = catalog.find(
    (item) => isAceSpecCard(item) && isStandardLegal(cardForRegulation(item), setForRegulation(item)),
  );
  assert.ok(energy);
  assert.ok(ace);
  assert.equal(isStandardLegal(cardForRegulation(energy), setForRegulation(energy)), true);

  const seen = new Set([energy.nameKo, ace.nameKo]);
  const pool = [];
  for (const item of catalog) {
    if (pool.length === 11) break;
    if (seen.has(item.nameKo) || isBasicEnergyCard(item) || isAceSpecCard(item)) continue;
    if (!isStandardLegal(cardForRegulation(item), setForRegulation(item))) continue;
    seen.add(item.nameKo);
    pool.push({ card: item, count: 4 });
  }
  assert.equal(pool.length, 11);
  const result = checkDeck([{ card: energy, count: 15 }, { card: ace, count: 1 }, ...pool]);
  assert.equal(result.total, 60);
  assert.equal(result.ok, true);

  for (const item of catalog) {
    assert.equal(`${item.nameKo}${item.setName}${item.halfKo || ""}`.includes(middleDot), false);
  }
});
