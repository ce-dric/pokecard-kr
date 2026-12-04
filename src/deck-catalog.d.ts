declare module "virtual:deck-catalog" {
  const cards: Array<{
    id: string;
    setId: string;
    slug: string;
    setName: string;
    number: string;
    nameKo: string;
    rarity: string;
    setRegulation: string;
    type: string | null;
    stage: string;
    category: string;
    categoryKo: string;
    thumb: string;
    halfKo?: string;
    regulation?: string | null;
  }>;
  export default cards;
}
