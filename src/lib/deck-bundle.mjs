/** A deck set product that sells several 60-card decks at one price. */
export function isDeckBundle(set) {
  return `${set?.productNameKo || ""}`.includes("덱 세트") && set.cardsPerPack > 60 && set.cardsPerPack % 60 === 0;
}
